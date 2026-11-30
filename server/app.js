import express from 'express';
import cors from 'cors';
import { authenticate, fail } from './middleware/auth.js';
import { publicRoutes, accountRoutes } from './routes/auth.js';
import { orderRoutes } from './routes/orders.js';
import { administrationRoutes } from './routes/administration.js';
import { customerRoutes } from './routes/customers.js';
import { PAYMENT_METHODS, minimumKg } from './rules.js';

// Builds the Express app around a store. Used by the local server (index.js)
// and by the Vercel serverless function (api/index.js).
export function buildApp(store, secret, { mode, corsOrigin }) {
    const app = express();
    app.disable('x-powered-by');
    app.use(cors({ origin: corsOrigin }));
    app.use(express.json({ limit: '100kb' }));

    const router = express.Router();
    router.get('/health', (request, response) => response.json({ ok: true, mode }));
    publicRoutes(router, store, secret);
    router.use(authenticate(store, secret));
    router.get('/config', (request, response) => response.json({ minimumKg: minimumKg(), paymentMethods: PAYMENT_METHODS }));
    accountRoutes(router, store);
    orderRoutes(router, store);
    customerRoutes(router, store);
    administrationRoutes(router, store);
    router.use((request, response) => fail(response, 'Route not found', 404));
    app.use('/api', router);

    app.use((error, request, response, next) => {
        console.error(error.message);
        const status = error.code === 11000 ? 409 : ['ValidationError', 'CastError', 'SyntaxError'].includes(error.name) ? 400 : 500;
        fail(response, status === 409 ? 'Record already exists' : 'Request could not be processed', status);
    });
    return app;
}
