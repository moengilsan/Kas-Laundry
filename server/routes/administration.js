import { allow, asyncRoute, fail } from '../middleware/auth.js';

function nonnegative(value) {
    return value !== null && value !== undefined && String(value).trim() !== ''
        && Number.isFinite(Number(value)) && Number(value) >= 0;
}

export function administrationRoutes(router, store) {
    const admin = allow('admin');
    const staff = allow('admin', 'worker');

    router.get('/services', asyncRoute(async (request, response) => {
        response.json(await store.list('services'));
    }));

    router.post('/services', admin, asyncRoute(async (request, response) => {
        const { name, price, unit } = request.body;
        const serviceName = String(name || '').trim();
        if (!serviceName || !nonnegative(price) || !['kg', 'piece'].includes(unit)) {
            return fail(response, 'Enter a service, price and unit');
        }
        if (await store.find('services', { name: serviceName })) return fail(response, 'Service already exists', 409);
        const service = await store.insert('services', { name: serviceName, price: Number(price), unit });
        response.status(201).json(service);
    }));

    router.patch('/services/:id', admin, asyncRoute(async (request, response) => {
        if (!nonnegative(request.body.price)) return fail(response, 'Enter a valid price');
        const service = await store.update('services', { _id: request.params.id }, { price: Number(request.body.price) });
        if (!service) return fail(response, 'Service not found', 404);
        response.json(service);
    }));

    router.get('/workers', staff, asyncRoute(async (request, response) => {
        const users = await store.list('users');
        response.json(users.filter((user) => user.role !== 'admin').map(({ _id, name, role, email }) => ({
            _id, name, role, email,
        })));
    }));

    router.get('/attendance', allow('admin', 'daily'), asyncRoute(async (request, response) => {
        const filter = request.user.role === 'daily' ? { worker: request.user.id } : {};
        response.json(await store.list('attendance', filter, 'date'));
    }));

    router.post('/attendance', admin, asyncRoute(async (request, response) => {
        const { worker, date, hours, wage } = request.body;
        if (typeof worker !== 'string' || typeof date !== 'string') return fail(response, 'Invalid attendance');
        const employee = await store.find('users', { _id: worker });
        const parsedDate = new Date(date);
        const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(parsedDate.valueOf())
            && parsedDate.toISOString().slice(0, 10) === date;
        if (!employee || employee.role === 'admin' || !validDate || !nonnegative(hours)
            || Number(hours) > 24 || !nonnegative(wage)) {
            return fail(response, 'Invalid attendance');
        }
        const attendance = await store.upsert('attendance', { worker, date }, { hours: Number(hours), wage: Number(wage) });
        response.json(attendance);
    }));

    // Cashiers (workers) record daily expenses too (SRS PB-10); the owner confirmed staff may see them.
    router.get('/expenses', staff, asyncRoute(async (request, response) => {
        response.json(await store.list('expenses'));
    }));

    router.post('/expenses', staff, asyncRoute(async (request, response) => {
        const { description, amount } = request.body;
        if (!String(description || '').trim() || !nonnegative(amount) || Number(amount) === 0) {
            return fail(response, 'Enter a description and an amount above 0');
        }
        response.status(201).json(await store.insert('expenses', {
            description: String(description).trim(), amount: Number(amount), by: request.user.id,
        }));
    }));

    router.get('/supplies', admin, asyncRoute(async (request, response) => {
        response.json(await store.list('supplies'));
    }));

    router.post('/supplies', admin, asyncRoute(async (request, response) => {
        const { name, quantity, unit } = request.body;
        if (!String(name || '').trim() || !String(unit || '').trim() || !nonnegative(quantity)) {
            return fail(response, 'Invalid supply record');
        }
        response.status(201).json(await store.insert('supplies', {
            name: String(name).trim(), quantity: Number(quantity), unit: String(unit).trim(),
        }));
    }));
}
