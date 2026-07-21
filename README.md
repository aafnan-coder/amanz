# AMANZ Order API

## Root cause of "orders not being captured"

There was no backend and no database in the original project. `order.html`
wrote each order straight into the **customer's own browser** `localStorage`
(`amanz_orders`), and `admin.html` / `track-order.html` read from whichever
device *they* happened to be opened on. `localStorage` never leaves the
browser it was written in, so orders placed by customers were never visible
to the admin. This is why it looked like a backend bug even though no
backend existed.

This project adds the missing piece: a structured Express API backed by a
real SQLite database, plus the frontend changes needed to call it.

## Structure

```
amanz-backend/
├── server.js                  # Express app entrypoint, middleware, error handler
├── db/
│   └── database.js            # SQLite connection + schema (orders table)
├── controllers/
│   └── orderController.js     # Validation, queries, logging for each route
├── routes/
│   └── orders.js               # Route -> controller wiring
├── middleware/
│   └── requireAdminKey.js     # Shared-secret guard on admin-only routes
├── package.json
└── .env.example
```

## Setup

```bash
cd amanz-backend
npm install
cp .env.example .env
# edit .env: set ALLOWED_ORIGIN to wherever your frontend is served from,
# and set ADMIN_API_KEY to a real random string
npm start
```

The server logs `AMANZ order API running on http://localhost:4000` when up.
`GET /health` returns `{ ok: true }` for a quick check.

## API

| Method | Path              | Auth        | Purpose                          |
|--------|-------------------|-------------|-----------------------------------|
| POST   | /api/orders       | none        | Create an order (checkout)        |
| GET    | /api/orders/:id   | none        | Look up one order (tracking page) |
| GET    | /api/orders       | x-admin-key | List all orders (admin dashboard) |
| PATCH  | /api/orders/:id   | x-admin-key | Update an order                   |
| DELETE | /api/orders/:id   | x-admin-key | Delete an order                   |

## Frontend changes made

- `order.html`: checkout now `POST`s to `/api/orders`. A failed save shows an
  alert and does **not** proceed to the "success" modal/WhatsApp step — this
  closes the "payment/WhatsApp flow succeeds while order creation silently
  fails" gap.
- `track-order.html`: now `GET`s `/api/orders/:id` instead of reading
  `localStorage`.
- `admin.html`: order list/status update/delete/manual add-edit now all call
  the API. `ORDERS_API_URL` and `ADMIN_API_KEY` constants near the top of its
  `<script>` must match your backend's URL and `.env` value.

Update `ORDERS_API_URL` in all three files to your real backend URL before
deploying (currently set to `http://localhost:4000/api/orders` for local
testing).

## Known follow-ups (not fixed here, flagged for awareness)

1. **`ADMIN_API_KEY` is visible in `admin.html`'s page source.** It stops the
   API from being wide open, but it is not real authentication. Before
   production, replace it with a proper login endpoint that issues a
   short-lived session token / JWT (the existing `admin-login.html` form
   already collects username/password — it just needs to hit a real
   `/api/login` route instead of checking a hardcoded string client-side).
2. **UPI payment screenshots** are still sent as base64 inside the JSON body
   and stored as a `TEXT` column. This works but bloats the database; moving
   to file uploads (e.g. saved to disk or S3, with only the URL stored) is a
   better long-term fit once order volume grows.
3. **CORS**: `ALLOWED_ORIGIN` should be locked to your actual domain in
   production instead of `*`.
