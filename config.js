// config.js
// Single source of truth for the backend API URL, used by order.html,
// admin.html, and track-order.html. Change this ONE line after you deploy
// the backend (see amanz-backend/README.md) — do not edit the URL inside
// the individual HTML files anymore.
//
// Local testing (backend running on your own machine):
//   const ORDERS_API_URL = 'http://localhost:4000/api/orders';
//
// Production (after deploying amanz-backend to Render/Railway/Fly.io etc.):
//   const ORDERS_API_URL = 'https://your-backend-url.onrender.com/api/orders';

const ORDERS_API_URL = 'https://amanz-backend.onrender.com/api/orders';
