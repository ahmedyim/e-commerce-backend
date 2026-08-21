import { z } from 'zod';

// Regex Helpers
const mongoIdRegex = /^[0-9a-fA-F]{24}$/;
const ethPhoneRegex = /^(?:\+251|0)([79]\d{8})$/;

// Enums
const BUSINESS_TYPES = [
  'restaurant',
  'grocery',
  'butcher',
  'bakery',
  'wholesale',
  'cosmetics',
  'clothing',
  'spice_shop',
  'supermarket',
  'other',
];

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
];

const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const ETHIOPIAN_BANKS = [
  'Commercial Bank of Ethiopia',
  'Awash Bank',
  'Dashen Bank',
  'Bank of Abyssinia',
  'Wegagen Bank',
  'United Bank',
  'Nib International Bank',
  'Cooperative Bank of Oromia',
  'Abay Bank',
  'Berhan Bank',
  'Other',
];

const CERTIFICATE_TYPES = [
  'halal_product',
  'halal_establishment',
  'halal_slaughter',
  'halal_import',
];

// Reusable Sub-schemas
const mediaAssetSchema = z.object({
  url: z.string().url('Invalid asset URL').optional().or(z.literal('')),
  publicId: z.string().optional().or(z.literal('')),
});

const operatingHourSchema = z.object({
  day: z.enum(DAYS_OF_WEEK, { required_error: 'Day is required' }),
  open: z.string({ required_error: 'Opening time is required' }),
  close: z.string({ required_error: 'Closing time is required' }),
  isClosed: z.boolean().default(false),
});

const businessAddressSchema = z.object({
  street: z.string().trim().optional(),
  subcity: z.string().trim().optional(),
  woreda: z.string().trim().optional(),
  city: z.string().trim().default('Addis Ababa'),
  region: z.enum(ETHIOPIAN_REGIONS).optional(),
  coordinates: z
    .object({
      latitude: z
        .number()
        .min(-90, 'Latitude must be between -90 and 90')
        .max(90, 'Latitude must be between -90 and 90')
        .nullable()
        .optional(),
      longitude: z
        .number()
        .min(-180, 'Longitude must be between -180 and 180')
        .max(180, 'Longitude must be between -180 and 180')
        .nullable()
        .optional(),
    })
    .optional(),
});

const paymentInfoSchema = z.object({
  bankName: z.enum(ETHIOPIAN_BANKS).optional(),
  accountNumber: z.string().trim().optional(),
  accountHolderName: z.string().trim().optional(),
  telebirrNumber: z.string().trim().regex(ethPhoneRegex, 'Invalid Telebirr phone number').optional(),
  cbeBirrNumber: z.string().trim().regex(ethPhoneRegex, 'Invalid CBE Birr phone number').optional(),
});

const socialMediaSchema = z.object({
  telegram: z.string().trim().optional(),
  facebook: z.string().trim().optional(),
  instagram: z.string().trim().optional(),
  tiktok: z.string().trim().optional(),
});

// ── Create Merchant Schema ───────────────────────────────────────────
export const createMerchantSchema = z.object({
  body: z.object({
    businessName: z
      .string({ required_error: 'Business name is required' })
      .trim()
      .min(1, 'Business name cannot be empty')
      .max(100, 'Business name cannot exceed 100 characters'),

    businessNameAmharic: z
      .string()
      .trim()
      .max(100, 'Amharic business name cannot exceed 100 characters')
      .optional(),

    description: z
      .string({ required_error: 'Business description is required' })
      .trim()
      .min(1, 'Description cannot be empty')
      .max(2000, 'Description cannot exceed 2000 characters'),

    businessType: z.enum(BUSINESS_TYPES, {
      required_error: 'Business type is required',
      invalid_type_error: 'Invalid business type selection',
    }),

    businessPhone: z
      .string({ required_error: 'Business phone is required' })
      .trim()
      .regex(
        ethPhoneRegex,
        'Please provide a valid Ethiopian phone number (format: +251912345678 or 0912345678)'
      ),

    businessEmail: z.string().trim().email('Invalid email address').lowercase().optional(),
    website: z.string().trim().url('Invalid website URL').optional(),

    logo: mediaAssetSchema.optional(),
    banner: mediaAssetSchema.optional(),
    governmentLicense: mediaAssetSchema.optional(),
    nationalId: mediaAssetSchema.optional(),

    businessAddress: businessAddressSchema.optional(),
    operatingHours: z.array(operatingHourSchema).optional(),
    paymentInfo: paymentInfoSchema.optional(),
    socialMedia: socialMediaSchema.optional(),
  }),
});

// ── Update Merchant Schema ───────────────────────────────────────────
export const updateMerchantSchema = z.object({
  params: z.object({
    id: z.string().regex(mongoIdRegex, 'Invalid Merchant ObjectId'),
  }),
  body: createMerchantSchema.shape.body.partial(),
});

// ── Apply For Certification Schema ──────────────────────────────────
export const applyForCertificationSchema = z.object({
  params: z.object({
    id: z.string().regex(mongoIdRegex, 'Invalid Merchant ObjectId'),
  }),
  body: z.object({
    certificateType: z.enum(CERTIFICATE_TYPES, {
      required_error: 'Certificate type is required',
      invalid_type_error: 'Invalid certificate type',
    }),
    documents: z.array(mediaAssetSchema).optional(),
    notes: z.string().trim().max(1000).optional(),
  }),
});

// ── Get Merchant By ID Params Schema ────────────────────────────────
export const getMerchantParamsSchema = z.object({
  params: z.object({
    id: z.string().regex(mongoIdRegex, 'Invalid Merchant ObjectId'),
  }),
});