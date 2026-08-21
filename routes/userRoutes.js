import { Router } from 'express';
import validate from '../middleware/validate.js'; // Fixed import
import { protect } from '../middleware/auth.js';
import {
  updateProfileSchema,
  updatePasswordSchema,
} from '../schemas/userSchema.js';
import {
  getProfile,
  updateProfile,
  updatePassword,
  deleteAccount,
} from '../controllers/userController.js';

const router = Router();

// All user routes require authentication
router.use(protect);

// ── Get Profile ─────────────────────────────────────────
router.get('/profile', getProfile);

// ── Update Profile ───────────────────────────────
router.put('/profile', validate(updateProfileSchema), updateProfile);

// ── Update Password ───────────────────────────────
router.put('/password', validate(updatePasswordSchema), updatePassword);

// ── Delete (Deactivate) Account ─────────────────────────
router.delete('/account', deleteAccount);

export default router;