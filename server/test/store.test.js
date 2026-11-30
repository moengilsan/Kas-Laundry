import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore, normalizeOrderFields } from '../store.js';

test('memory store creates, reads, filters and updates records', async () => {
    const store = createMemoryStore();
    const order = await store.insert('orders', { assigned: 'daily-1', status: 'Received' });
    await store.insert('orders', { assigned: 'worker-1', status: 'Ready' });
    assert.equal((await store.list('orders', { assigned: 'daily-1' })).length, 1);
    assert.equal((await store.find('orders', { _id: order._id })).status, 'Received');
    assert.equal((await store.update('orders', { _id: order._id, status: 'Received' }, { status: 'Washing' })).status, 'Washing');
    assert.equal(await store.update('orders', { _id: order._id, status: 'Received' }, { status: 'Ready' }), null);
});

test('seed records are not overwritten', async () => {
    const store = createMemoryStore();
    await store.insertIfMissing('services', { name: 'Wash' }, { price: 5000 });
    await store.insertIfMissing('services', { name: 'Wash' }, { price: 9000 });
    assert.equal((await store.find('services', { name: 'Wash' })).price, 5000);
    assert.equal((await store.list('services')).length, 1);
});

test('attendance upsert replaces the same worker/date record', async () => {
    const store = createMemoryStore();
    const key = { worker: 'daily-1', date: '2026-11-30' };
    await store.upsert('attendance', key, { hours: 4, wage: 60000 });
    await store.upsert('attendance', key, { hours: 5, wage: 75000 });
    assert.equal((await store.list('attendance')).length, 1);
    assert.equal((await store.find('attendance', key)).wage, 75000);
});


test('historical orders map to customer fields without changing the original', () => {
    const original = { code: 'KAS-OLD', student: 'Sample Customer', studentId: 'C001', room: 'Original address' };
    assert.deepEqual(normalizeOrderFields(original), {
        code: 'KAS-OLD', customerName: 'Sample Customer', customerPhone: 'C001', customerAddress: 'Original address',
    });
    assert.equal(original.student, 'Sample Customer');
});

test('new order fields take precedence over historical fields', () => {
    const order = normalizeOrderFields({
        student: 'Old', studentId: 'OLD', room: 'Old location',
        customerName: 'New', customerId: 'NEW', customerAddress: '',
    });
    assert.deepEqual(order, { customerName: 'New', customerPhone: 'NEW', customerAddress: '' });
});
