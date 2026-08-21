import { Router } from 'express';
import validate from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import {
  createMerchantSchema,
  updateMerchantSchema,
  applyForCertificationSchema,
  getMerchantParamsSchema,
} from '../schemas/merchantSchema.js';

import {
  createMerchant,
  getMerchant,
  updateMerchant,
  getMerchantProducts,
  applyForCertification,
  getMyMerchantProfile,
  getAllMerchants,
  getFeaturedMerchants,
} from '../controllers/merchantController.js';

const router = Router();

// ── Public Routes (Specific paths first) ──────────────────────────────
router.get('/featured', getFeaturedMerchants);

// ── Protected Routes (Specific paths) ─────────────────────────────────
router.get('/me/profile', protect, authorize('merchant'), getMyMerchantProfile);

// ── Public Routes (General) ───────────────────────────────────────────
router.get('/', getAllMerchants);

// ── Public Routes (Wildcard) ───────────────────────────────────────────
router.get('/:id/products', validate(getMerchantParamsSchema), getMerchantProducts);
router.get('/:id', validate(getMerchantParamsSchema), getMerchant);

// ── Protected Merchant Actions ────────────────────────────────────────
router.post(
  '/',
  protect,
  validate(createMerchantSchema),
  createMerchant
);

router.put(
  '/:id',
  protect,
  authorize('merchant', 'admin'),
  validate(updateMerchantSchema),
  updateMerchant
);

// ── Certification Application ─────────────────────────────────────────
router.post(
  '/:id/certifications',
  protect,
  authorize('merchant'),
  validate(applyForCertificationSchema),
  applyForCertification
);

export default router;