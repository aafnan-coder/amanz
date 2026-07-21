// middleware/requireAdminKey.js
// Stopgap protection for admin-only routes (list all orders, update, delete).
// This is a shared-secret header, NOT real authentication — it just stops
// the endpoints from being wide open. Replace with proper session/JWT-based
// login before going to production.
module.exports = function requireAdminKey(req, res, next) {
  const key = req.header('x-admin-key');
  if (!key || key !== process.env.ADMIN_API_KEY) {
    console.warn(`[AUTH] Rejected admin request to ${req.method} ${req.originalUrl} — missing/invalid x-admin-key`);
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  next();
};
