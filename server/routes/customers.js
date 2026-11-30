import { allow, asyncRoute, fail } from '../middleware/auth.js';
import { normalizePhone } from '../rules.js';

// Customer register (SRS PB-02 / UC-03): reusable records with search and order history.
// Daily workers have no access to customer details.

export function customerFields(body) {
    const name = String(body.name || '').trim();
    const phone = normalizePhone(body.phone);
    if (!name) return { error: 'Enter the customer name' };
    if (!phone) return { error: 'Enter a valid mobile number starting with 08 (e.g. 081234567890)' };
    return { fields: { name, phone, address: String(body.address || '').trim(), notes: String(body.notes || '').trim() } };
}

// Finds the customer with this phone number, or registers a new one (used when an order is created).
export async function findOrCreateCustomer(store, { name, phone, address }) {
    const existing = await store.find('customers', { phone });
    if (existing) return existing;
    return store.insert('customers', { name, phone, address: address || '', notes: '' });
}

// Older orders were saved before the register existed: give each one a customer record
// (one per phone number) so it appears in the customer's history. Safe to run on every start.
export async function linkOrdersToCustomers(store) {
    const orders = await store.list('orders');
    let linked = 0;
    for (const order of orders) {
        if (order.customerRef) continue;
        const phone = normalizePhone(order.customerPhone);
        if (!phone || !order.customerName) continue;
        const customer = await findOrCreateCustomer(store, { name: order.customerName, phone, address: order.customerAddress });
        await store.update('orders', { _id: order._id }, { customerRef: customer._id });
        linked += 1;
    }
    return linked;
}

async function ordersFor(store, customer) {
    const orders = await store.list('orders');
    return orders.filter((order) => order.customerRef === customer._id || order.customerPhone === customer.phone);
}

export function customerRoutes(router, store) {
    const staff = allow('admin', 'worker');

    router.get('/customers', staff, asyncRoute(async (request, response) => {
        const [customers, orders] = await Promise.all([store.list('customers'), store.list('orders')]);
        response.json(customers.map((customer) => {
            const own = orders.filter((order) => order.customerRef === customer._id || order.customerPhone === customer.phone);
            return { ...customer, orderCount: own.length, lastOrder: own[0]?.createdAt || null };
        }).sort((a, b) => a.name.localeCompare(b.name)));
    }));

    router.get('/customers/:id/orders', staff, asyncRoute(async (request, response) => {
        const customer = await store.find('customers', { _id: request.params.id });
        if (!customer) return fail(response, 'Customer not found', 404);
        response.json(await ordersFor(store, customer));
    }));

    router.post('/customers', staff, asyncRoute(async (request, response) => {
        const { error, fields } = customerFields(request.body);
        if (error) return fail(response, error);
        if (await store.find('customers', { phone: fields.phone })) {
            return fail(response, 'This phone number already exists', 409);
        }
        response.status(201).json(await store.insert('customers', fields));
    }));

    router.patch('/customers/:id', staff, asyncRoute(async (request, response) => {
        const customer = await store.find('customers', { _id: request.params.id });
        if (!customer) return fail(response, 'Customer not found', 404);
        const { error, fields } = customerFields(request.body);
        if (error) return fail(response, error);
        const other = await store.find('customers', { phone: fields.phone });
        if (other && other._id !== customer._id) return fail(response, 'This phone number already exists', 409);
        response.json(await store.update('customers', { _id: customer._id }, fields));
    }));
}
