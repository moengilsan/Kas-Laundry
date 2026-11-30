import bcrypt from 'bcryptjs';
import { orderTotal } from './rules.js';

// Demo PINs for the shared shop phone. Each person should change theirs in Settings.
const ACCOUNTS = [
    ['Administrator', 'admin@kaslaundary.local', 'admin', '1111'],
    ['Worker 1', 'worker1@kaslaundary.local', 'worker', '2222'],
    ['Worker 2', 'worker2@kaslaundary.local', 'worker', '3333'],
    ['Daily Worker', 'daily@kaslaundary.local', 'daily', '4444'],
];

// The owner's 9 confirmed kilo rates: 3 services x Regular / Express / Kilat (Fieldwork 2, Q6).
const RATES = [
    ['Cuci Setrika', [7000, 9000, 12000]],
    ['Cuci Kering Lipat', [4000, 6000, 9000]],
    ['Setrika Lipat', [5000, 7000, 10000]],
];
const TIERS = ['Regular', 'Express', 'Kilat'];
const SERVICES = RATES.flatMap(([service, prices]) =>
    prices.map((price, index) => [`${service} – ${TIERS[index]}`, price, 'kg']));

export async function seedAccountsAndServices(store, password) {
    if (!password || password.length < 10) {
        throw new Error('Set SEED_PASSWORD to at least 10 characters');
    }

    // Online deployments set SEED_PINS (admin,worker1,worker2,daily) so the public demo PINs are not used.
    const pins = (process.env.SEED_PINS || '').split(',').map((pin) => pin.trim());
    for (const [index, [name, email, role, demoPin]] of ACCOUNTS.entries()) {
        const pin = /^\d{4,6}$/.test(pins[index] || '') ? pins[index] : demoPin;
        if (!(await store.find('users', { email }))) {
            const hashedPassword = await bcrypt.hash(password, 12);
            const hashedPin = await bcrypt.hash(pin, 10);
            await store.insertIfMissing('users', { email }, { name, email, role, password: hashedPassword, pin: hashedPin });
        }
    }

    for (const [name, price, unit] of SERVICES) {
        await store.insertIfMissing('services', { name }, { name, price, unit });
    }
}

export async function seedDemoOrders(store) {
    const dailyWorker = await store.find('users', { role: 'daily' });
    const worker = await store.find('users', { role: 'worker' });
    const examples = [
        ['KAS-DEMO001', 'Demo Customer A', '081200000001', 'Cuci Kering Lipat – Regular', 4, 'Washing', 10000, dailyWorker._id],
        ['KAS-DEMO002', 'Demo Customer B', '081200000002', 'Cuci Setrika – Express', 5, 'Ready', 45000, worker._id],
        ['KAS-DEMO003', 'Demo Customer C', '081200000003', 'Setrika Lipat – Kilat', 3, 'Collected', 30000, worker._id],
    ];

    for (const [code, customerName, customerPhone, serviceName, quantity, status, paid, assigned] of examples) {
        const service = await store.find('services', { name: serviceName });
        const total = orderTotal(quantity, service.unit, service.price);
        await store.insert('orders', {
            code, customerName, customerPhone, customerAddress: 'Example address', service: serviceName,
            unit: service.unit, quantity, rate: service.price, total,
            status, paid, payment: paid >= total ? 'Paid' : paid > 0 ? 'Partial' : 'Pending', method: 'Cash',
            payments: [{ amount: paid, method: 'Cash', by: worker._id, at: new Date().toISOString() }],
            assigned, notes: '',
        });
    }

    await store.insert('attendance', {
        worker: dailyWorker._id, date: new Date().toISOString().slice(0, 10), hours: 4, wage: 60000,
    });
    await store.insert('expenses', { description: 'Demo detergent purchase', amount: 15000, by: worker._id });
    await store.insert('supplies', { name: 'Detergent', quantity: 5, unit: 'kg' });
}
