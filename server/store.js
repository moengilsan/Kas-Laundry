import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const COLLECTIONS = ['users', 'services', 'customers', 'orders', 'attendance', 'expenses', 'supplies'];

// Map historical order fields at read time. Existing MongoDB records are not rewritten.
// Older orders stored the phone number as customerId (or studentId).
export function normalizeOrderFields(record) {
    const { student, studentId, room, customerId, ...order } = record;
    return {
        ...order,
        customerName: order.customerName ?? student ?? '',
        customerPhone: order.customerPhone ?? customerId ?? studentId ?? '',
        customerAddress: order.customerAddress ?? room ?? '',
    };
}

// All storage implementations expose the same small set of methods.
// Demo mode is deliberately temporary. Restarting the server clears its data.
export function createMemoryStore(initial = {}, onChange = () => {}) {
    const collections = Object.fromEntries(COLLECTIONS.map((name) => [name, initial[name] || []]));

    function matches(record, filter) {
        return Object.entries(filter).every(([key, value]) => record[key] === value);
    }

    return {
        async list(name, filter = {}, sortKey = 'createdAt') {
            return structuredClone(collections[name].filter((record) => matches(record, filter))
                .sort((a, b) => String(b[sortKey]).localeCompare(String(a[sortKey]))));
        },
        async find(name, filter) {
            return structuredClone(collections[name].find((record) => matches(record, filter)) || null);
        },
        async insert(name, fields) {
            const record = { ...fields, _id: randomUUID(), createdAt: new Date().toISOString() };
            collections[name].push(record);
            onChange(collections);
            return structuredClone(record);
        },
        async update(name, filter, changes) {
            const record = collections[name].find((item) => matches(item, filter));
            if (!record) return null;
            Object.assign(record, changes);
            onChange(collections);
            return structuredClone(record);
        },
        async upsert(name, filter, changes) {
            return await this.update(name, filter, changes) || this.insert(name, { ...filter, ...changes });
        },
        async insertIfMissing(name, filter, fields) {
            return await this.find(name, filter) || this.insert(name, { ...filter, ...fields });
        },
    };
}

// Local mode: the same store as demo mode, but every change is written to a JSON file,
// so records survive a server restart without installing MongoDB.
// Writes are synchronous and atomic (write a temporary file, then rename).
export function createFileStore(file) {
    const initial = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    mkdirSync(dirname(file), { recursive: true });
    function save(collections) {
        const temporary = `${file}.tmp`;
        writeFileSync(temporary, JSON.stringify(collections, null, 1));
        renameSync(temporary, file);
    }
    return createMemoryStore(initial, save);
}

export async function createMongoStore(uri) {
    const mongoose = (await import('mongoose')).default;
    const { User, Service, Customer, Order, Attendance, Expense, Supply } = await import('./models.js');
    await mongoose.connect(uri);
    const models = { users: User, services: Service, customers: Customer, orders: Order, attendance: Attendance, expenses: Expense, supplies: Supply };

    function normalize(document, name) {
        if (!document) return null;
        const record = { ...document, _id: String(document._id) };
        return name === 'orders' ? normalizeOrderFields(record) : record;
    }

    return {
        async list(name, filter = {}, sortKey = 'createdAt') {
            const documents = await models[name].find(filter).sort({ [sortKey]: -1 }).lean();
            return documents.map((document) => normalize(document, name));
        },
        async find(name, filter) {
            return normalize(await models[name].findOne(filter).lean(), name);
        },
        async insert(name, fields) {
            const document = await models[name].create(fields);
            return normalize(document.toObject(), name);
        },
        async update(name, filter, changes) {
            return normalize(await models[name].findOneAndUpdate(filter, { $set: changes }, {
                new: true,
                runValidators: true,
            }).lean(), name);
        },
        async upsert(name, filter, changes) {
            return normalize(await models[name].findOneAndUpdate(filter, { $set: changes }, {
                new: true,
                upsert: true,
                runValidators: true,
            }).lean(), name);
        },
        async insertIfMissing(name, filter, fields) {
            return normalize(await models[name].findOneAndUpdate(filter, { $setOnInsert: fields }, {
                new: true,
                upsert: true,
                runValidators: true,
            }).lean(), name);
        },
        async close() {
            await mongoose.disconnect();
        },
    };
}
