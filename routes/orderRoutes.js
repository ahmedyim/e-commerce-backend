import { Router } from 'express';
import validate  from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  orderIdParamSchema,
} from '../schemas/orderSchema.js';
import {
  createOrder,
  getMyOrders,
  getOrder,
  updateOrderStatus,
  cancelOrder,
  getMerchantOrders,
} from '../controllers/orderController.js';

const router = Router();

// All order routes require authentication
router.use(protect);

// ── Consumer Routes ─────────────────────────────────────
router.post(
  '/',
  validate(createOrderSchema, 'body'),
  createOrder
);

router.get('/my-orders', getMyOrders);

router.get(
  '/:id',
  validate(orderIdParamSchema, 'params'),
  getOrder
);

router.put(
  '/:id/cancel',
  validate(orderIdParamSchema, 'params'),
  cancelOrder
);

// ── Merchant Routes ─────────────────────────────────────
router.get(
  '/merchant/orders',
  authorize('merchant', 'admin'),
  getMerchantOrders
);

// ── Admin / Merchant Status Update ──────────────────────
router.put(
  '/:id/status',
  authorize('merchant', 'admin'),
  validate(orderIdParamSchema, 'params'),
  validate(updateOrderStatusSchema, 'body'),
  updateOrderStatus
);

export default router;