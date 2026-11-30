# Kaslaundary — Laundry Management System

A complete, readable MERN-style starter application for a laundry business.
Customers drop off and collect clothes in person. No delivery or pickup service.
All monetary values are in Indonesian Rupiah (IDR / Rp).

## 1. Requirements

- Node.js 20.19+ or 22 LTS (and npm)
- VS Code or another code editor
- MongoDB locally or MongoDB Atlas for persistent mode only

## 2. Quick demo (React + Express; no MongoDB required)

Extract the ZIP and open the **kaslaundary** folder in VS Code.

Terminal 1 (backend):

```bash
cd server
npm install
npm run demo
```

Terminal 2 (frontend, from the project root):

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. On the shared phone, tap your name and enter your PIN,
or use "Sign in with email and password". All demo accounts have
password `ChangeMe123!`. The demo API runs on localhost port 8000, includes
fictional orders and sample wage/expense records, and resets on every restart.
Use tracking code `KAS-DEMO001` to demonstrate customer order tracking.
Do not use actual customer records or expose demo mode publicly.

| Role | Email | Demo PIN |
| --- | --- | --- |
| Admin | admin@kaslaundary.local | 1111 |
| Worker 1 | worker1@kaslaundary.local | 2222 |
| Worker 2 | worker2@kaslaundary.local | 3333 |
| Daily worker | daily@kaslaundary.local | 4444 |

Each person changes their PIN in Settings (needs their password). Five wrong PINs or
passwords lock that account for 5 minutes.

## 2b. Local mode (records saved, no MongoDB needed)

```bash
cd server
npm install
npm run local
```

Records are saved in `server/data/kaslaundary.json` (ignored by git) and survive a
restart. Set `SEED_PASSWORD` (10+ characters) before the first start for real use;
otherwise the demo password above is used. Local mode listens on the whole network,
so the shop phone on the same Wi-Fi can open the app: run the client with
`npx vite --host`, then open `http://<laptop IP>:5173` on the phone.

## 3. Full MERN mode (persistent MongoDB database)

Stop the demo server if running. In the server folder:

```bash
npm install
cp .env.example .env
```

Start your local MongoDB, or set `MONGO_URI` to an Atlas connection string in
`.env`. Set a unique `JWT_SECRET` (at least 24 characters) and your own
`SEED_PASSWORD` (at least 10 characters). Leave `DEMO_MODE=false`.
Do not reuse the example secret/password for a real installation.

```bash
npm run seed
npm run dev
```

In a separate terminal from the project root:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173 and sign in with one of the four emails above and the
password you set in `SEED_PASSWORD`. The seed command does not overwrite existing
account passwords or service prices. Change the passwords individually in Settings.
If the browser still has a demo session, sign in again after switching modes.

## 4. Workflow and features

- Admin: overview, orders, service pricing, employee attendance and wages,
  expenses, supply records and all-time financial reports.
- Workers: register customers' counter orders, assign tasks, advance status,
  record payments, print invoices.
- Daily worker: see assigned tasks and own wage records; advance assigned tasks
  until Ready. Cannot record payments, assign staff or confirm collection.
- Customer: public order tracking by order code; no separate customer login needed.
- Prices: the owner's 9 confirmed kilo rates (Cuci Setrika, Cuci Kering Lipat and
  Setrika Lipat, each Regular / Express / Kilat). Only the admin can change them.
- Billing: weight × stored rate, with a 3 kg minimum for kilo services
  (`MIN_BILLABLE_KG`, still to be confirmed with the owner). Old bills keep the
  original rate after prices change.
- Payment: Cash or QRIS only. A deposit (DP) can be taken at drop-off and the rest
  paid later; the remaining balance is shown, and full payment is required before
  collection.
- Customers: a register with search, edit and order history. Phone numbers must be
  Indonesian mobile numbers (08…, stored as 08…). Returning customers are picked on the
  order form; a new name and phone are registered automatically with the first order.
- Expenses: the admin and cashiers (workers) record expenses.
- Status: Received → Washing → Drying → Finishing → Ready → Collected.
- Payments are manual records, not live payment integrations.

Customer orders now use `customerName`, `customerPhone` and optional
`customerAddress` fields (older `customerId` values are read as the phone) throughout the frontend, API and database schema.
For existing MongoDB orders, the storage layer reads older fields as customer
fields without rewriting any documents. An old room value is displayed as the
legacy address value; review it if needed. New orders use only the new fields.
Customer addresses are for records only; there is no delivery workflow.

## 5. Code organization

```text
kaslaundary/
├── client/
│   ├── src/
│   │   ├── main.jsx                 React entry point
│   │   ├── App.jsx                  Session, navigation, data loading
│   │   ├── api.js                   Fetch helper
│   │   ├── utils.js                 Formatting, constants, form utilities
│   │   ├── style.css                Responsive CSS
│   │   ├── components/
│   │   │   ├── Layout.jsx           Sidebar and dashboard layout
│   │   │   └── Invoice.jsx          Printable receipt
│   │   └── pages/
│   │       ├── Login.jsx            Login and public order tracking
│   │       ├── Overview.jsx         Dashboard statistics
│   │       ├── NewOrder.jsx         Register laundry
│   │       ├── Customers.jsx        Customer register and history
│   │       ├── Orders.jsx           Orders and assigned tasks
│   │       └── Administration.jsx   Pricing, wages, expenses, supplies, reports
│   ├── index.html
│   ├── package.json
│   └── .env.example
├── server/
│   ├── index.js                     Express entry point
│   ├── models.js                    Mongoose schemas
│   ├── store.js                     MongoDB and temporary demo storage
│   ├── seed.js                      Persistent database seed command
│   ├── seedData.js                  Initial accounts, prices and demo orders
│   ├── middleware/auth.js           JWT and role checks
│   ├── routes/
│   │   ├── auth.js                  Login, tracking and password change
│   │   ├── orders.js                Order management and payment rules
│   │   └── administration.js        Pricing, workers and financial records
│   ├── test/store.test.js           Memory-store unit tests
│   ├── package.json
│   └── .env.example
├── .gitignore
└── README.md
```

## 6. Checks and limitations

Run `npm test` in server for the memory-store unit tests.
Check the API status at http://localhost:8000/api/health.
Run `npm run build` in client to build the React frontend after npm install.

JavaScript/JSX syntax checks and five storage and compatibility tests passed in the authoring
environment. Package installation was blocked by unavailable registry access,
so Vite build, real Express HTTP requests, MongoDB integration and browser
interaction have not been tested there. Test locally before use.

This is a functional starter/prototype, not a production-certified system.
It retains an English interface, fixed initial staff accounts, manual payments
and supply records, and basic all-time reporting. It does not implement live
payment processing, automatic stock deduction, QR generation, employee account
creation, or Bahasa Indonesia translation. Before real use, configure HTTPS,
login rate limiting, backups, privacy controls and end-to-end integration tests.
Never commit `.env` or real customer records to GitHub.
