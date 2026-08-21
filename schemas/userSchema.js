import { z } from 'zod';
import { Types } from 'mongoose';

// Custom helper to validate MongoDB ObjectIds
const objectIdSchema = z.string().refine((val) => Types.ObjectId.isValid(val), {
  message: 'Invalid MongoDB ObjectId',
});

// Regex for Ethiopian phone numbers (+2519..., 09..., +2517..., 07...)
const ethPhoneRegex = /^(?:\+251|0)([79]\d{8})$/;

// Regex for email validation matching the Mongoose model
const emailRegex = /^[a-zA-Z0-9._%-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// ── Enums ───────────────────────────────────────────
export const RoleEnum = z.enum(['consumer', 'merchant', 'admin']);
export const LanguageEnum = z.enum(['en', 'am', 'om', 'so']);
export const RegionEnum = z.enum([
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
]);
export const PendingUpdateStatusEnum = z.enum(['pending', 'approved', 'rejected']);

// ── Sub-Schemas ────────────────────────────────────────────────────────────
export const addressSchema = z.object({
  street: z.string().trim().optional(),
  subcity: z.string().trim().optional(),
  city: z.string().trim().default('Addis Ababa'),
  region: RegionEnum.optional(),
  postalCode: z.string().trim().optional(),
  country: z.string().trim().default('Ethiopia'),
});

export const avatarSchema = z.object({
  url: z.string().url().default(''),
  publicId: z.string().default(''),
});

export const pendingProfileUpdateSchema = z.object({
  firstName: z.string().trim().max(50, 'First name cannot exceed 50 characters').optional(),
  lastName: z.string().trim().max(50, 'Last name cannot exceed 50 characters').optional(),
  email: z.string().trim().toLowerCase().regex(emailRegex, 'Please provide a valid email address').optional(),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s-()]/g, ''))
    .refine((val) => ethPhoneRegex.test(val), {
      message: 'Please provide a valid Ethiopian phone number',
    })
    .optional(),
  requestedAt: z.coerce.date().optional(),
  status: PendingUpdateStatusEnum.default('pending'),
  reviewedAt: z.coerce.date().optional(),
  reviewedBy: objectIdSchema.optional(),
  reviewNotes: z.string().trim().optional(),
});

// ── Route-Specific Request Schemas ─────────────────────────────────────────

// Update Profile Input (All fields optional for partial updates)
export const updateProfileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .max(50, 'First name cannot exceed 50 characters')
    .optional(),
  lastName: z
    .string()
    .trim()
    .max(50, 'Last name cannot exceed 50 characters')
    .optional(),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(emailRegex, 'Please provide a valid email address')
    .optional(),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s-()]/g, ''))
    .refine((val) => ethPhoneRegex.test(val), {
      message: 'Please provide a valid Ethiopian phone number',
    })
    .optional(),
  preferredLanguage: LanguageEnum.optional(),
  address: addressSchema.partial().optional(),
  avatar: avatarSchema.partial().optional(),
});

// Update Password Input
export const updatePasswordSchema = z.object({
  currentPassword: z.string({ required_error: 'Current password is required' }).min(1),
  newPassword: z
    .string({ required_error: 'New password is required' })
    .min(8, 'New password must be at least 8 characters'),
});

// Complete User Model Creation Schema (For registration/admin creation)
export const createUserSchema = z.object({
  firstName: z
    .string({ required_error: 'First name is required' })
    .trim()
    .min(1, 'First name is required')
    .max(50, 'First name cannot exceed 50 characters'),
  lastName: z
    .string({ required_error: 'Last name is required' })
    .trim()
    .min(1, 'Last name is required')
    .max(50, 'Last name cannot exceed 50 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .regex(emailRegex, 'Please provide a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters'),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s-()]/g, ''))
    .refine((val) => ethPhoneRegex.test(val), {
      message: 'Please provide a valid Ethiopian phone number',
    })
    .optional(),
  role: RoleEnum.default('consumer'),
  avatar: avatarSchema.optional(),
  address: addressSchema.optional(),
  preferredLanguage: LanguageEnum.default('en'),
});

// ── Inferred Types via JSDoc (Pure JS-compatible) ───────────────────────────

/**
 * @typedef {z.infer<typeof updateProfileSchema>} UpdateProfileInput
 * @typedef {z.infer<typeof updatePasswordSchema>} UpdatePasswordInput
 * @typedef {z.infer<typeof createUserSchema>} CreateUserInput
 */