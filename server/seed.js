import 'dotenv/config';
import { createMongoStore } from './store.js';
import { seedAccountsAndServices } from './seedData.js';

const store = await createMongoStore(process.env.MONGO_URI);

try {
    await seedAccountsAndServices(store, process.env.SEED_PASSWORD);
    console.log('Seed complete. Existing passwords and prices were not overwritten.');
} finally {
    await store.close();
}
