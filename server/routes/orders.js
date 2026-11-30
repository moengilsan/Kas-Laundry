import { randomUUID } from 'node:crypto';
import { allow, asyncRoute, fail } from '../middleware/auth.js';
import { applyPayment, normalizePhone, orderTotal } from '../rules.js';
import { findOrCreateCustomer } from './customers.js';

export const ORDER_STATES = ['Received', 'Washing', 'Drying', 'Finishing', 'Ready', 'Collected'];

async function validWorker(store, id) {
    if (id === '' || id === undefined || id === null) return true;
    if (typeof id !== 'string') return false;
    const worker = await store.find('users', { _id: id });
    return Boolean(worker && worker.role !== 'admin');
}

export function orderRoutes(router, store) {
    const staff = allow('admin', 'worker');

    router.get('/orders', asyncRoute(async (request, response) => {
        const isDaily = request.user.role === 'daily';
        const filter = isDaily ? { assigned: request.user.id } : {};
        const orders = await store.list('orders', filter);
        if (!isDaily) return response.json(orders);
        // Daily workers receive only task details, not customer/payment information.
        response.json(orders.map(({ _id, code, service, quantity, unit, status, notes }) => ({
            _id, code, service, quantity, unit, status, notes,
        })));
    }));

    router.post('/orders', staff, asyncRoute(async (request, response) => {
        const body = request.body;
        if (typeof body.serviceId !== 'string') return fail(response, 'Choose a service');
        const service = await store.find('services', { _id: body.serviceId });
        const quantity = Number(body.quantity);
        let customerName = String(body.customerName || '').trim();
        let customerPhone = normalizePhone(body.customerPhone);
        let customerAddress = String(body.customerAddress || '');
        const assigned = String(body.assigned || '');

        // An existing customer can be picked from the register; otherwise the customer is
        // found by phone number or registered automatically.
        let customer = null;
        if (typeof body.customerRef === 'string' && body.customerRef) {
            customer = await store.find('customers', { _id: body.customerRef });
            if (!customer) return fail(response, 'Customer not found', 404);
            ({ name: customerName, phone: customerPhone } = customer);
            customerAddress = customerAddress || customer.address || '';
        }
        if (!customerPhone) return fail(response, 'Enter a valid mobile number starting with 08 (e.g. 081234567890)');
        if (!service || !customerName || !Number.isFinite(quantity) || quantity < 0.01 || quantity > 1000) {
            return fail(response, 'Check customer details and quantity');
        }
        if (service.unit === 'piece' && !Number.isInteger(quantity)) {
            return fail(response, 'Piece-based services require a whole number');
        }
        if (!(await validWorker(store, assigned))) return fail(response, 'Invalid worker');

        // Always calculate the actual total on the server using the stored service rate.
        const draft = {
            code: `KAS-${randomUUID().slice(0, 12).toUpperCase()}`,
            customerName,
            customerPhone,
            customerAddress,
            service: service.name,
            unit: service.unit,
            quantity,
            rate: service.price,
            total: orderTotal(quantity, service.unit, service.price),
            status: 'Received',
            paid: 0,
            payment: 'Pending',
            method: '',
            payments: [],
            assigned,
            notes: String(body.notes || ''),
        };

        // Optional deposit (DP) taken at drop-off.
        const deposit = String(body.deposit ?? '').trim();
        if (deposit !== '' && Number(deposit) !== 0) {
            const result = applyPayment(draft, deposit, body.depositMethod, request.user.id);
            if (result.error) return fail(response, result.error);
            Object.assign(draft, result.changes);
        }

        // Register the customer only once the whole order is valid.
        customer = customer || await findOrCreateCustomer(store, { name: customerName, phone: customerPhone, address: customerAddress });
        draft.customerRef = customer._id;
        const order = await store.insert('orders', draft);
        response.status(201).json(order);
    }));

    router.patch('/orders/:id', asyncRoute(async (request, response) => {
        const order = await store.find('orders', { _id: request.params.id });
        if (!order) return fail(response, 'Order not found', 404);
        const body = request.body;
        const isDaily = request.user.role === 'daily';
        const changes = {};

        if (isDaily && (order.assigned !== request.user.id || 'amount' in body || 'assigned' in body || 'method' in body)) {
            return fail(response, 'Forbidden', 403);
        }
        if ('status' in body) {
            const nextStatus = ORDER_STATES[ORDER_STATES.indexOf(order.status) + 1];
            if (!nextStatus || body.status !== nextStatus || (isDaily && body.status === 'Collected')) {
                return fail(response, 'Select the next permitted status');
            }
            changes.status = body.status;
        }
        if (!isDaily && 'amount' in body) {
            const result = applyPayment(order, body.amount, body.method, request.user.id);
            if (result.error) return fail(response, result.error);
            Object.assign(changes, result.changes);
        }
        if (changes.status === 'Collected' && (changes.payment || order.payment) !== 'Paid') {
            return fail(response, 'Record the full payment before collection');
        }
        if (!isDaily && 'assigned' in body) {
            if (!(await validWorker(store, body.assigned))) return fail(response, 'Invalid worker');
            changes.assigned = String(body.assigned || '');
        }
        if (!Object.keys(changes).length) return fail(response, 'No valid changes supplied');

        // Match the state read above to avoid overwriting a concurrent status/payment change.
        const current = { _id: order._id, status: order.status, payment: order.payment, assigned: order.assigned };
        if (order.paid !== undefined) current.paid = order.paid; // older records have no paid field
        const updated = await store.update('orders', current, changes);
        if (!updated) return fail(response, 'Order changed. Refresh and try again.', 409);
        response.json({ ok: true });
    }));
}
