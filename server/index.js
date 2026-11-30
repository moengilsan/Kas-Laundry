import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createFileStore, createMemoryStore, createMongoStore } from './store.js';
import { seedAccountsAndServices, seedDemoOrders } from './seedData.js';
import { linkOrdersToCustomers } from './routes/customers.js';
import { buildApp } from './app.js';

// Three storage modes:
//   demo  (npm run demo)  – sample data in memory, cleared on every restart
//   local (npm run local) – records saved to a JSON file, no MongoDB needed
//   mongodb (npm run dev) – records saved in MongoDB (MONGO_URI)
const demoMode = process.env.DEMO_MODE === 'true' || process.argv.includes('--demo');
const localMode = !demoMode && (process.env.LOCAL_MODE === 'true' || process.argv.includes('--local'));
const mode = demoMode ? 'demo' : localMode ? 'local' : 'mongodb';
const secret = process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 24
    ? process.env.JWT_SECRET
    : mode !== 'mongodb' ? randomBytes(32).toString('hex') : process.env.JWT_SECRET;

if (!secret || secret.length < 24) {
    throw new Error('Set JWT_SECRET to at least 24 characters');
}

let store;
if (demoMode) {
    store = createMemoryStore();
    await seedAccountsAndServices(store, 'ChangeMe123!');
    await seedDemoOrders(store);
    console.log('DEMO MODE: temporary data only. Do not expose this server publicly.');
} else if (localMode) {
    const file = process.env.DATA_FILE || fileURLToPath(new URL('./data/kaslaundary.json', import.meta.url));
    store = createFileStore(file);
    await seedAccountsAndServices(store, process.env.SEED_PASSWORD || 'ChangeMe123!');
    if (!process.env.SEED_PASSWORD) console.log('LOCAL MODE: demo password in use. Set SEED_PASSWORD before real use.');
    console.log(`LOCAL MODE: records are saved in ${file}`);
} else {
    store = await createMongoStore(process.env.MONGO_URI || process.env.MONGODB_URI);
    await seedAccountsAndServices(store, process.env.SEED_PASSWORD);
}

const linked = await linkOrdersToCustomers(store);
if (linked) console.log(`Linked ${linked} older order(s) to customer records.`);

// Demo and local mode accept the web app from any address on the shop network (e.g. the shared phone).
const app = buildApp(store, secret, {
    mode,
    corsOrigin: mode === 'mongodb' ? (process.env.CLIENT_ORIGIN || 'http://localhost:5173') : true,
});

const port = Number(process.env.PORT || 8000);
const host = demoMode ? '127.0.0.1' : '0.0.0.0';
app.listen(port, host, () => console.log(`Kaslaundary API ready on port ${port} (${mode} mode)`));
