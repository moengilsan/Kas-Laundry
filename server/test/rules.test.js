import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyPayment, billableQuantity, normalizePhone, orderTotal, validPin } from '../rules.js';
import { createFileStore } from '../store.js';

test('kilo orders below 3 kg are charged as 3 kg; pieces are not affected', () => {
    assert.equal(billableQuantity(2.5, 'kg'), 3);
    assert.equal(billableQuantity(4.2, 'kg'), 4.2);
    assert.equal(billableQuantity(1, 'piece'), 1);
    assert.equal(orderTotal(2.5, 'kg', 7000), 21000);
    assert.equal(orderTotal(4.5, 'kg', 9000), 40500);
});

test('phone numbers must be Indonesian mobile numbers and are stored as 08…', () => {
    assert.equal(normalizePhone('0812-3456-7890'), '081234567890');
    assert.equal(normalizePhone('+62 812 3456 7890'), '081234567890');
    assert.equal(normalizePhone('6281234567890'), '081234567890');
    assert.equal(normalizePhone('12345'), null);
    assert.equal(normalizePhone('0212345678'), null);
    assert.equal(normalizePhone(''), null);
});

test('PINs are 4 to 6 digits', () => {
    assert.ok(validPin('1234'));
    assert.ok(validPin('123456'));
    assert.ok(!validPin('123'));
    assert.ok(!validPin('12ab'));
});

test('deposit then settlement gives one correct balance', () => {
    const order = { total: 21000, paid: 0, payment: 'Pending', payments: [] };
    const first = applyPayment(order, 10000, 'Cash', 'w1');
    assert.equal(first.changes.payment, 'Partial');
    assert.equal(first.changes.paid, 10000);
    const second = applyPayment({ ...order, ...first.changes }, 11000, 'QRIS', 'w1');
    assert.equal(second.changes.payment, 'Paid');
    assert.equal(second.changes.payments.length, 2);
});

test('payments outside the owner rules are rejected', () => {
    const order = { total: 21000, paid: 10000, payment: 'Partial', payments: [] };
    assert.ok(applyPayment(order, 5000, 'DANA').error);
    assert.ok(applyPayment(order, 12000, 'Cash').error);
    assert.ok(applyPayment(order, 0, 'Cash').error);
    assert.ok(applyPayment(order, 1.5, 'Cash').error);
    assert.ok(applyPayment({ total: 5000, payment: 'Paid' }, 1000, 'Cash').error);
});

test('local file store keeps records after a restart', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'kas-'));
    const file = join(folder, 'data.json');
    try {
        const first = createFileStore(file);
        const saved = await first.insert('orders', { code: 'KAS-1', status: 'Received' });
        await first.update('orders', { _id: saved._id }, { status: 'Washing' });
        const second = createFileStore(file);
        assert.equal((await second.find('orders', { code: 'KAS-1' })).status, 'Washing');
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

test('orders are linked to one customer record per phone number', async () => {
    const { createMemoryStore } = await import('../store.js');
    const { linkOrdersToCustomers, findOrCreateCustomer } = await import('../routes/customers.js');
    const store = createMemoryStore();
    await store.insert('orders', { code: 'A', customerName: 'Budi', customerPhone: '081234567890' });
    await store.insert('orders', { code: 'B', customerName: 'Budi', customerPhone: '081234567890' });
    await store.insert('orders', { code: 'C', customerName: 'Siti', customerPhone: '081298765432' });
    assert.equal(await linkOrdersToCustomers(store), 3);
    assert.equal((await store.list('customers')).length, 2);
    assert.equal(await linkOrdersToCustomers(store), 0);
    const again = await findOrCreateCustomer(store, { name: 'Budi S', phone: '081234567890' });
    assert.equal(again.name, 'Budi');
});
