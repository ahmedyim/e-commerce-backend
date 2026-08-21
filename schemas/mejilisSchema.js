import { z } from 'zod';

// Allowed Ethiopian regions matching Mejilis Mongoose enum
const ETHIOPIAN_REGIONS = [
  'Addis Ababa',
  'Afar',
  'Amhara',
  'Benishangul-Gumuz',
  'Dire Dawa',
  'Gambella',
  'Harari',
  'Oromia',
  'Sidama',
  'Somali',
  'South West Ethiopia',
  'Southern Nations',
  'Tigray',
  'National',
];

// Complaint categories matching Mejilis Mongoose enum
const COMPLAINT_CATEGORIES = [
  'halal_violation',
  'quality_issue',
  'false_advertising',
  'hygiene_concern',
  'pricing_dispute',
  'delivery_issue',
  'customer_service',
  'other',
];

// Evidence object schema
const evidenceSchema = z.object({
  url: z.string().url('Evidence URL must be a valid URL').optional(),
  publicId: z.string().optional(),
  name: z.string().optional(),
});

// Ethiopian Phone Number RegEx (+2519..., +2517..., 09..., 07...)
const ethPhoneRegex = /^(?:\+251|0)([79]\d{8})$/;
const mongoIdRegex = /^[0-9a-fA-F]{24}$/;

// ── Merchant Self-Registration Schema ───────────────────────────────
export const registerMerchantSchema = z.object({
  body: z.object({
    businessName: z
      .string({ required_error: 'Business name is required' })
      .trim()
      .min(1, 'Business name cannot be empty')
      .max(150, 'Business name cannot exceed 150 characters'),

    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(1, 'Description cannot be empty')
      .max(2000, 'Description cannot exceed 2000 characters'),

    businessType: z
      .string({ required_error: 'Business type is required' })
      .trim()
      .min(1, 'Business type cannot be empty'),

    businessPhone: z
      .string({ required_error: 'Business phone is required' })
      .trim()
      .regex(
        ethPhoneRegex,
        'Please provide a valid Ethiopian phone number (format: +251912345678 or 0912345678)'
      ),

    governmentLicense: z
      .object({
        url: z.string().url('Government license image URL must be a valid URL').optional(),
        publicId: z.string().optional(),
      })
      .optional(),

    nationalId: z
      .object({
        url: z.string().url('National ID image URL must be a valid URL').optional(),
        publicId: z.string().optional(),
      })
      .optional(),
  }),
});

// ── File Complaint Schema ────────────────────────────────────────────
export const fileComplaintSchema = z.object({
  body: z.object({
    merchantIdentifier: z
      .string({ required_error: 'Merchant email or business name is required' })
      .trim()
      .min(1, 'Merchant identifier cannot be empty'),

    category: z.enum(COMPLAINT_CATEGORIES, {
      errorMap: () => ({ message: 'Invalid complaint category' }),
    }),

    subject: z
      .string({ required_error: 'Subject is required' })
      .trim()
      .min(1, 'Subject cannot be empty')
      .max(200, 'Subject cannot exceed 200 characters'),

    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(1, 'Description cannot be empty')
      .max(5000, 'Description cannot exceed 5000 characters'),

    evidence: z.array(evidenceSchema).optional(),
  }),
});

// ── Verify Merchant Status Schema ────────────────────────────────────
export const verifyMerchantSchema = z.object({
  params: z.object({
    id: z.string().regex(mongoIdRegex, 'Invalid Merchant ObjectId'),
  }),
  body: z.object({
    verificationStatus: z.enum(
      ['pending', 'under_review', 'approved', 'rejected', 'suspended'],
      { errorMap: () => ({ message: 'Invalid verification status' }) }
    ),
    notes: z.string().trim().max(1000).optional(),
  }),
});

// ── Review Certification Schema ──────────────────────────────────────
export const reviewCertificationSchema = z.object({
  params: z.object({
    id: z.string().regex(mongoIdRegex, 'Invalid Certification ObjectId'),
  }),
  body: z.object({
    status: z.enum(
      ['pending', 'under_review', 'approved', 'rejected', 'revoked', 'suspended'],
      { errorMap: () => ({ message: 'Invalid certification status' }) }
    ),
    notes: z.string().trim().max(1000).optional(),
  }),
});

// ── Update Complaint Status Schema ───────────────────────────────────
export const updateComplaintSchema = z.object({
  params: z.object({
    complaintId: z.string().regex(mongoIdRegex, 'Invalid Complaint ObjectId'),
  }),
  body: z.object({
    status: z
      .enum(['submitted', 'under_review', 'investigating', 'resolved', 'dismissed', 'escalated'])
      .optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    assignedTo: z.string().regex(mongoIdRegex, 'Invalid User ObjectId').optional(),
    resolution: z
      .object({
        action: z.string().trim().max(2000).optional(),
        outcome: z
          .enum([
            'merchant_warned',
            'merchant_suspended',
            'merchant_cleared',
            'refund_issued',
            'no_action',
          ])
          .optional(),
      })
      .optional(),
  }),
});

// ── Create Mejilis Session Schema ────────────────────────────────────
export const createSessionSchema = z.object({
  body: z.object({
    sessionTitle: z
      .string({ required_error: 'Session title is required' })
      .trim()
      .min(1, 'Session title cannot be empty')
      .max(200, 'Session title cannot exceed 200 characters'),

    sessionDate: z.coerce.date({
      required_error: 'Valid session date is required',
      invalid_type_error: 'Invalid ISO date format',
    }),

    agenda: z
      .array(
        z.object({
          topic: z.string().trim().min(1, 'Topic is required'),
          description: z.string().trim().optional(),
          merchant: z.string().regex(mongoIdRegex, 'Invalid Merchant ObjectId').optional(),
          decision: z.enum(['pending', 'approved', 'rejected', 'deferred']).default('pending'),
          notes: z.string().trim().max(2000).optional(),
        })
      )
      .optional(),

    attendees: z
      .array(
        z.object({
          user: z.string().regex(mongoIdRegex, 'Invalid User ObjectId'),
          role: z
            .enum(['chairperson', 'member', 'secretary', 'observer'])
            .default('member'),
        })
      )
      .optional(),
  }),
});