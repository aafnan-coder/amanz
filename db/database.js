// db/database.js
// Structured SQLite database layer for orders.
// Using better-sqlite3: synchronous, no dangling promises/missing-await bugs,
// and it throws immediately (loudly) on failure instead of failing silently.

const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, 'amanz.db');

let db;
try {
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL'); // safer under concurrent writes
} catch (err) {
  // If the DB file can't be opened/created, fail loudly at startup rather
  // than letting every request silently fail later.
  console.error('[DB] Failed to connect to SQLite database:', err);
  throw err;
}

// ---- Schema -----------------------------------------------------------
// One structured table, explicit types, explicit NOT NULL constraints on
// fields the frontend is required to send. This replaces the old "whatever
// shape of JSON happens to get pushed into localStorage" approach.
db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id               TEXT PRIMARY KEY,
    customer_name    TEXT NOT NULL,
    customer_phone   TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    customer_landmark TEXT,
    product_name     TEXT NOT NULL,
    quantity         INTEGER NOT NULL CHECK (quantity > 0),
    subtotal         REAL NOT NULL,
    shipping         REAL NOT NULL DEFAULT 0,
    total            REAL NOT NULL,
    status           TEXT NOT NULL DEFAULT 'Pending'
                        CHECK (status IN ('Pending','Confirmed','Shipped','Delivered','Canceled')),
    source           TEXT DEFAULT 'Website',
    payment_method   TEXT NOT NULL DEFAULT 'COD' CHECK (payment_method IN ('COD','UPI')),
    upi_ref_no       TEXT,
    screenshot       TEXT,
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at);`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);`);

console.log(`[DB] Connected. Using database file: ${DB_PATH}`);

module.exports = db;
import postgres from 'postgres'

const connectionString = process.env.DATABASE_URL
const sql = postgres(connectionString)

export default sql
