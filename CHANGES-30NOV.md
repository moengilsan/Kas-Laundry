# Changes on 30 Nov 2026 (not pushed)

Fixes for the findings from the QA check on 30 Nov 2026, so the app follows the
owner's confirmed rules (Fieldwork 2, SRS v0.4). Run `npm test` in `server` (12 tests).

| # | Finding | Fix | Files |
|---|---|---|---|
| 1 | Generic price list | Seeded the owner's 9 kilo rates (3 services × Regular/Express/Kilat), sorted by service and tier | `server/seedData.js`, `client/src/App.jsx` |
| 2 | Data lost on restart without MongoDB | New local mode: `npm run local` saves to `server/data/kaslaundary.json` | `server/store.js`, `server/index.js`, `server/package.json` |
| 3 | DANA/GoPay/OVO/transfer accepted | Cash and QRIS only, checked on the server | `server/rules.js`, `client/src/utils.js` |
| 4 | No deposit (DP) | DP at drop-off, later part payments, remaining balance, payment history on the invoice | `server/rules.js`, `server/routes/orders.js`, `client/src/pages/NewOrder.jsx`, `Orders.jsx`, `Invoice.jsx` |
| 5 | Page too wide on a phone | Layout fits 375 px; orders shown as cards on phones | `client/src/style.css`, `Orders.jsx` |
| 6 | No 3 kg minimum | Kilo orders under 3 kg charged as 3 kg (`MIN_BILLABLE_KG`); shown on the order form and invoice | `server/rules.js`, `NewOrder.jsx` |
| 7 | Phone not checked | "Phone number" field, Indonesian mobile format, stored as 08… | `server/rules.js`, `server/routes/orders.js` |
| 8 | Only admin records expenses | Workers (cashiers) can record and see expenses | `server/routes/administration.js`, `Layout.jsx`, `App.jsx` |
| 9 | Email + password to switch user | Tap your name + PIN; "Switch user" button; PIN change in Settings; 5 wrong tries lock for 5 minutes | `server/routes/auth.js`, `client/src/pages/Login.jsx`, `Administration.jsx` |
| 10 | No customer register (UC-03 / PB-02) | Customers page: add, search, edit, order history; pick a returning customer on the order form; orders linked to one customer per phone (older orders linked automatically at start-up) | `server/routes/customers.js`, `server/routes/orders.js`, `client/src/pages/Customers.jsx`, `NewOrder.jsx` |
| 11 | Orders table clipped at 750–1,100 px | Orders shown as cards up to 1,100 px wide | `client/src/style.css` |
| 12 | Phone menu cut off ("New orde…") | Menu buttons wrap onto extra lines instead of scrolling sideways | `client/src/style.css` |

Also: the client finds the API on the same host it was opened from, so the shop phone
on the same Wi-Fi works; the database schema has the new fields (`customerPhone`,
`paid`, `payments`, `pin`, `customerRef`, plus a `customers` collection).

Still open: hosting online; the 3 kg minimum and rounding rule must be confirmed with
the owner (SRS CONF-03); MongoDB mode not run in this test (MongoDB not installed).
