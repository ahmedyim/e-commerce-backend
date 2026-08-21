import { Router } from 'express';
import  validate  from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import { uploadSingle } from '../middleware/upload.js';
import {
  createProductSchema,
  updateProductSchema,
  productIdParamSchema,
  searchProductSchema,
} from '../schemas/productSchema.js';
import {
  createProduct,
  getAllProducts,
  getProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
  approveProduct,
} from '../controllers/productController.js';

const router = Router();

// ── Public Routes ───────────────────────────────────────
router.get('/search', validate(searchProductSchema), searchProducts);
router.get('/', getAllProducts);
router.get('/:id', validate(productIdParamSchema), getProduct);

// ── Merchant Routes ─────────────────────────────────────
router.post(
  '/',
  protect,
  authorize('merchant', 'admin'),
  uploadSingle('image', 'halal-ecommerce/products'),
  validate(createProductSchema),
  createProduct
);

router.put(
  '/:id',
  protect,
  authorize('merchant', 'admin'),
  uploadSingle('image', 'halal-ecommerce/products'),
  validate(updateProductSchema),
  updateProduct
);

router.delete(
  '/:id',
  protect,
  authorize('merchant', 'admin'),
  validate(productIdParamSchema),
  deleteProduct
);

// ── Admin Routes ────────────────────────────────────────
router.put(
  '/:id/approve',
  protect,
  authorize('admin'),
  validate(productIdParamSchema),
  approveProduct
);

export default router;