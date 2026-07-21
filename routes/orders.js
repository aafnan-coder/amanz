// routes/orders.js
const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const requireAdminKey = require('../middleware/requireAdminKey');

// Public: customer checkout creates an order
router.post('/', orderController.createOrder);

// Public: order tracking page looks up a single order by id
router.get('/:id', orderController.getOrderById);

// Admin-only: dashboard needs the full list + write access
router.get('/', requireAdminKey, orderController.getAllOrders);
router.patch('/:id', requireAdminKey, orderController.updateOrder);
router.delete('/:id', requireAdminKey, orderController.deleteOrder);

module.exports = router;
