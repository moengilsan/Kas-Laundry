import jwt from 'jsonwebtoken';

export function asyncRoute(handler) {
    return (request, response, next) => {
        Promise.resolve(handler(request, response, next)).catch(next);
    };
}

export function fail(response, message, status = 400) {
    return response.status(status).json({ error: message });
}

export function authenticate(store, secret) {
    return asyncRoute(async (request, response, next) => {
        const authorization = request.headers.authorization || '';
        if (!authorization.startsWith('Bearer ')) return fail(response, 'Please sign in', 401);
        let payload;
        try {
            payload = jwt.verify(authorization.slice(7), secret);
        } catch {
            return fail(response, 'Please sign in', 401);
        }
        const user = await store.find('users', { _id: payload.id });
        if (!user) return fail(response, 'Please sign in', 401);
        request.user = { id: user._id, name: user.name, role: user.role, email: user.email };
        next();
    });
}

export function allow(...roles) {
    return (request, response, next) => {
        if (!roles.includes(request.user.role)) return fail(response, 'Forbidden', 403);
        next();
    };
}
