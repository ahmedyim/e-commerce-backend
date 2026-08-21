import { Router } from 'express';
import validate from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import {
  registerMerchantSchema,
  fileComplaintSchema,
  verifyMerchantSchema,
  reviewCertificationSchema,
  updateComplaintSchema,
  createSessionSchema,
} from '../schemas/mejilisSchema.js';

import {
  getMejilis,
  getMejilisDashboard,
  verifyMerchantByMejilis,
  getMejilisMerchants,
  reviewCertification,
  getAllCertifications,
  fileComplaint,
  getComplaints,
  updateComplaint,
  createSession,
  getSessions,
  registerAsMerchant,
  getRegistrationStatus,
} from '../controllers/mejilisController.js';

const router = Router();
//  PUBLIC ROUTES
router.get('/', getMejilis);
//  AUTHENTICATED USER ROUTES

// Merchant Self-Registration
router.post(
  '/register-merchant',
  protect,
  validate(registerMerchantSchema),
  registerAsMerchant
);
// Registration status check
router.get('/registration-status', protect, getRegistrationStatus);

// File a complaint (any authenticated user)
router.post(
  '/complaints',
  protect,
  validate(fileComplaintSchema),
  fileComplaint
);

//  ADMIN / MEJILIS ROUTES
// Dashboard
router.get('/dashboard', protect, authorize('admin'), getMejilisDashboard);

// Merchants Management
router.get('/merchants', protect, authorize('admin'), getMejilisMerchants);
router.put(
  '/merchants/:id/verify',
  protect,
  authorize('admin'),
  validate(verifyMerchantSchema),
  verifyMerchantByMejilis
);

// Certifications
router.get('/certifications', protect, authorize('admin'), getAllCertifications);
router.put(
  '/certifications/:id/review',
  protect,
  authorize('admin'),
  validate(reviewCertificationSchema),
  reviewCertification
);

// Complaints
router.get('/complaints', protect, authorize('admin'), getComplaints);
router.put(
  '/complaints/:complaintId',
  protect,
  authorize('admin'),
  validate(updateComplaintSchema),
  updateComplaint
);

// Sessions
router.get('/sessions', protect, authorize('admin'), getSessions);
router.post(
  '/sessions',
  protect,
  authorize('admin'),
  validate(createSessionSchema),
  createSession
);

export default router;