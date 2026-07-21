// controllers/orderController.js
const db = require('../db/database');

// Fields the frontend MUST send. Field names here are the API's contract —
// order.html is updated to send exactly these keys (see order.html changes).
const REQUIRED_FIELDS = [
  'id', 'customerName', 'customerPhone', 'customerAddress',
  'productName', 'quantity', 'subtotal', 'shipping', 'total'
];

function validateOrderPayload(body) {
  const missing = REQUIRED_FIELDS.filter(
    (f) => body[f] === undefined || body[f] === null || body[f] === ''
  );
  if (missing.length) {
    return `Missing required field(s): ${missing.join(', ')}`;
  }
  if (typeof body.quantity !== 'number' || body.quantity <= 0) {
    return 'quantity must be a positive number';
  }
  if (typeof body.total !== 'number' || body.total <= 0) {
    return 'total must be a positive number';
  }
  if (body.paymentMethod && !['COD', 'UPI'].includes(body.paymentMethod)) {
    return 'paymentMethod must be COD or UPI';
  }
  return null;
}

// ---- CREATE -------------------------------------------------------------
exports.createOrder = (req, res) => {
  try {
    const body = req.body;

    // req.body will be undefined/empty if express.json() isn't wired up,
    // or if the client forgot Content-Type: application/json.
    if (!body || Object.keys(body).length === 0) {
      console.warn('[ORDERS] POST /api/orders called with empty body — check that the client is sending JSON with Content-Type: application/json');
      return res.status(400).json({ success: false, error: 'Request body is empty or not valid JSON' });
    }

    const validationError = validateOrderPayload(body);
    if (validationError) {
      console.warn(`[ORDERS] Validation failed for order ${body.id || '(no id)'}: ${validationError}`);
      return res.status(400).json({ success: false, error: validationError });
    }

    const stmt = db.prepare(`
      INSERT INTO orders (
        id, customer_name, customer_phone, customer_address, customer_landmark,
        product_name, quantity, subtotal, shipping, total, status, source,
        payment_method, upi_ref_no, screenshot
      ) VALUES (
        @id, @customerName, @customerPhone, @customerAddress, @customerLandmark,
        @productName, @quantity, @subtotal, @shipping, @total, @status, @source,
        @paymentMethod, @upiRefNo, @screenshot
      )
    `);

    stmt.run({
      id: body.id,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerAddress: body.customerAddress,
      customerLandmark: body.customerLandmark || null,
      productName: body.productName,
      quantity: body.quantity,
      subtotal: body.subtotal,
      shipping: body.shipping,
      total: body.total,
      status: body.status || 'Pending',
      source: body.source || 'Website',
      paymentMethod: body.paymentMethod || 'COD',
      upiRefNo: body.upiRefNo || null,
      screenshot: body.screenshot || null,
    });

    console.log(`[ORDERS] Created order ${body.id} (${body.customerName}, ₹${body.total})`);
    return res.status(201).json({ success: true, orderId: body.id });

  } catch (err) {
    // Most common cause here: duplicate id (PRIMARY KEY collision) or a
    // CHECK constraint failure (e.g. bad status/paymentMethod value).
    if (err.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      console.error(`[ORDERS] Duplicate order id: ${req.body?.id}`);
      return res.status(409).json({ success: false, error: 'An order with this ID already exists' });
    }
    console.error('[ORDERS] Failed to create order:', err);
    return res.status(500).json({ success: false, error: 'Internal server error while saving the order' });
  }
};

// ---- LIST (admin) ---------------------------------------------------------
exports.getAllOrders = (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
    return res.status(200).json({ success: true, orders: rows.map(toApiShape) });
  } catch (err) {
    console.error('[ORDERS] Failed to fetch orders:', err);
    return res.status(500).json({ success: false, error: 'Internal server error while fetching orders' });
  }
};

// ---- GET ONE (order tracking, public) -------------------------------------
exports.getOrderById = (req, res) => {
  try {
    const { id } = req.params;
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id.toUpperCase());
    if (!row) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    return res.status(200).json({ success: true, order: toApiShape(row) });
  } catch (err) {
    console.error(`[ORDERS] Failed to fetch order ${req.params.id}:`, err);
    return res.status(500).json({ success: false, error: 'Internal server error while fetching the order' });
  }
};

// ---- UPDATE (admin) ---------------------------------------------------------
exports.updateOrder = (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const body = req.body || {};
    const merged = {
      customerName: body.customerName ?? existing.customer_name,
      customerPhone: body.customerPhone ?? existing.customer_phone,
      customerAddress: body.customerAddress ?? existing.customer_address,
      customerLandmark: body.customerLandmark ?? existing.customer_landmark,
      productName: body.productName ?? existing.product_name,
      quantity: body.quantity ?? existing.quantity,
      total: body.total ?? existing.total,
      status: body.status ?? existing.status,
      source: body.source ?? existing.source,
      paymentMethod: body.paymentMethod ?? existing.payment_method,
      upiRefNo: body.upiRefNo ?? existing.upi_ref_no,
    };

    db.prepare(`
      UPDATE orders SET
        customer_name = @customerName,
        customer_phone = @customerPhone,
        customer_address = @customerAddress,
        customer_landmark = @customerLandmark,
        product_name = @productName,
        quantity = @quantity,
        total = @total,
        status = @status,
        source = @source,
        payment_method = @paymentMethod,
        upi_ref_no = @upiRefNo,
        updated_at = datetime('now')
      WHERE id = @id
    `).run({ ...merged, id });

    console.log(`[ORDERS] Updated order ${id} (status: ${merged.status})`);
    return res.status(200).json({ success: true });

  } catch (err) {
    console.error(`[ORDERS] Failed to update order ${req.params.id}:`, err);
    return res.status(500).json({ success: false, error: 'Internal server error while updating the order' });
  }
};

// ---- DELETE (admin) ---------------------------------------------------------
exports.deleteOrder = (req, res) => {
  try {
    const { id } = req.params;
    const result = db.prepare('DELETE FROM orders WHERE id = ?').run(id);
    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    console.log(`[ORDERS] Deleted order ${id}`);
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error(`[ORDERS] Failed to delete order ${req.params.id}:`, err);
    return res.status(500).json({ success: false, error: 'Internal server error while deleting the order' });
  }
};

// Convert DB snake_case row -> the camelCase shape the frontend already uses,
// so admin.html/track-order.html need minimal changes.
function toApiShape(row) {
  return {
    id: row.id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerAddress: row.customer_address,
    customerLandmark: row.customer_landmark,
    productName: row.product_name,
    quantity: row.quantity,
    subtotal: row.subtotal,
    shipping: row.shipping,
    total: row.total,
    status: row.status,
    source: row.source,
    paymentMethod: row.payment_method,
    upiRefNo: row.upi_ref_no,
    screenshot: row.screenshot,
    timestamp: row.created_at,
  };
}
