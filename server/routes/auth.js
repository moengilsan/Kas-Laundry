import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { asyncRoute, fail } from '../middleware/auth.js';
import { validPin } from '../rules.js';

// Simple sign-in throttle: 5 wrong attempts lock that account (or email) for 5 minutes.
const MAX_ATTEMPTS = 5;
const LOCK_MS = 5 * 60 * 1000;
const attempts = new Map();

function lockedFor(key) {
    const entry = attempts.get(key);
    if (!entry || entry.count < MAX_ATTEMPTS) return 0;
    const remaining = entry.lockedUntil - Date.now();
    if (remaining > 0) return remaining;
    attempts.delete(key);
    return 0;
}

function recordFailure(key) {
    const entry = attempts.get(key) || { count: 0, lockedUntil: 0 };
    entry.count += 1;
    if (entry.count >= MAX_ATTEMPTS) entry.lockedUntil = Date.now() + LOCK_MS;
    attempts.set(key, entry);
}

function lockedMessage(ms) {
    return `Too many wrong attempts. Try again in ${Math.ceil(ms / 60000)} minute(s).`;
}

function session(user, secret) {
    const token = jwt.sign({ id: user._id }, secret, { expiresIn: '8h' });
    return { token, user: { id: user._id, name: user.name, role: user.role } };
}

export function publicRoutes(router, store, secret) {
    router.post('/login', asyncRoute(async (request, response) => {
        const email = String(request.body.email || '').trim().toLowerCase();
        const password = String(request.body.password || '');
        const key = `email:${email}`;
        const wait = lockedFor(key);
        if (wait) return fail(response, lockedMessage(wait), 429);
        const user = await store.find('users', { email });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            recordFailure(key);
            return fail(response, 'Invalid credentials', 401);
        }
        attempts.delete(key);
        response.json(session(user, secret));
    }));

    // Shared shop phone: pick your name, then enter your PIN.
    router.get('/staff', asyncRoute(async (request, response) => {
        const users = await store.list('users', {}, 'name');
        response.json(users.filter((user) => user.pin)
            .map(({ _id, name, role }) => ({ _id, name, role }))
            .sort((a, b) => a.name.localeCompare(b.name)));
    }));

    router.post('/login/pin', asyncRoute(async (request, response) => {
        const userId = typeof request.body.userId === 'string' ? request.body.userId : '';
        const pin = String(request.body.pin || '');
        const key = `pin:${userId}`;
        const wait = lockedFor(key);
        if (wait) return fail(response, lockedMessage(wait), 429);
        const user = userId && await store.find('users', { _id: userId });
        if (!user || !user.pin || !validPin(pin) || !(await bcrypt.compare(pin, user.pin))) {
            recordFailure(key);
            const left = MAX_ATTEMPTS - (attempts.get(key)?.count || 0);
            return fail(response, left > 0 ? `Wrong PIN. ${left} attempt(s) left.` : lockedMessage(LOCK_MS), 401);
        }
        attempts.delete(key);
        response.json(session(user, secret));
    }));

    router.get('/track/:code', asyncRoute(async (request, response) => {
        const order = await store.find('orders', { code: request.params.code });
        if (!order) return fail(response, 'Order not found', 404);
        const { code, status, service, createdAt } = order;
        response.json({ code, status, service, createdAt });
    }));
}

export function accountRoutes(router, store) {
    router.get('/me', (request, response) => response.json(request.user));

    router.post('/password', asyncRoute(async (request, response) => {
        const user = await store.find('users', { _id: request.user.id });
        const oldPassword = String(request.body.old || '');
        const newPassword = String(request.body.password || '');
        if (!(await bcrypt.compare(oldPassword, user.password)) || newPassword.length < 10) {
            return fail(response, 'Check old password; new password needs 10 characters');
        }
        const password = await bcrypt.hash(newPassword, 12);
        await store.update('users', { _id: user._id }, { password });
        response.json({ ok: true });
    }));

    // Change your own PIN. Needs your password, so a PIN seen over someone's shoulder cannot be changed.
    router.post('/pin', asyncRoute(async (request, response) => {
        const user = await store.find('users', { _id: request.user.id });
        const password = String(request.body.password || '');
        const pin = String(request.body.pin || '');
        if (!validPin(pin)) return fail(response, 'The PIN must be 4 to 6 digits');
        if (!(await bcrypt.compare(password, user.password))) return fail(response, 'Password is incorrect');
        await store.update('users', { _id: user._id }, { pin: await bcrypt.hash(pin, 10) });
        response.json({ ok: true });
    }));
}
