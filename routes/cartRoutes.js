import { Router } from 'express';
import validate from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import {
  addToCartSchema,
  updateCartItemSchema,
  removeCartItemSchema,
} from '../schemas/cartSchema.js';

import {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
} from '../controllers/cartController.js';

const router = Router();

// All cart routes require authentication
router.use(protect);


// ── Get Cart ────────────────────────────────────────────
router.get('/', getCart);

// ── Add to Cart ─────────────────────────────────────────
router.post(
  '/',
  validate(addToCartSchema),
  addToCart
);

// ── Update Cart Item ────────────────────────────────────
router.put(
  '/:itemId',
  validate(updateCartItemSchema),
  updateCartItem
);

// ── Remove Item from Cart ───────────────────────────────
router.delete(
  '/:itemId',
  validate(removeCartItemSchema),
  removeFromCart
);

// ── Clear Cart ──────────────────────────────────────────
router.delete('/', clearCart);

export default router;