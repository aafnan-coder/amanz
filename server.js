// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');

const ordersRouter = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 4000;

// ---- Core middleware ----------------------------------------------------

// This is the #1 cause of "req.body is empty" bugs — without this,
// req.body is undefined for any JSON POST/PATCH request.
// limit is raised because UPI payment screenshots are sent as base64.
app.use(express.json({ limit: '5mb' }));

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || '*',
}));

// Request logging — every request in, every response out, with timing.
// Makes "did the API even receive the request" trivial to answer by
// checking the server logs.
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`[HTTP] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// ---- Routes ---------------------------------------------------------------

app.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

app.use('/api/orders', ordersRouter);

// 404 for anything unmatched
app.use((req, res) => {
  console.warn(`[HTTP] 404 - no route for ${req.method} ${req.originalUrl}`);
  res.status(404).json({ success: false, error: 'Not found' });
});

// Centralized error handler — catches anything thrown/passed to next(err)
// that individual route handlers didn't already handle, so nothing fails
// silently.
app.use((err, req, res, next) => {
  console.error('[UNHANDLED ERROR]', err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`[SERVER] AMANZ order API running on http://localhost:${PORT}`);
});
