// Vercel serverless entry: every /api/* request is handled by the Express app.
// The MongoDB connection and seed run once per warm instance and are reused.
import { createMongoStore } from '../server/store.js';
import { seedAccountsAndServices } from '../server/seedData.js';
import { linkOrdersToCustomers } from '../server/routes/customers.js';
import { buildApp } from '../server/app.js';

let ready;

async function init() {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    const secret = process.env.JWT_SECRET;
    if (!uri) throw new Error('MONGODB_URI is not set');
    if (!secret || secret.length < 24) throw new Error('Set JWT_SECRET to at least 24 characters');
    const store = await createMongoStore(uri);
    await seedAccountsAndServices(store, process.env.SEED_PASSWORD);
    await linkOrdersToCustomers(store);
    return buildApp(store, secret, { mode: 'mongodb', corsOrigin: false });
}

export default async function handler(request, response) {
    try {
        ready = ready || init();
        const app = await ready;
        return app(request, response);
    } catch (error) {
        ready = undefined;
        console.error(error.message);
        response.status(500).json({ error: 'Server is not configured yet' });
    }
}
