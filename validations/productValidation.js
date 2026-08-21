import { z } from 'zod';

// Allowed categories from Mongoose enum
const CATEGORIES = [
  'meat', 'poultry', 'seafood', 'dairy', 'bakery', 'grains',
  'spices', 'beverages', 'snacks', 'frozen', 'canned', 'oils',
  'honey', 'clothing', 'cosmetics', 'perfume', 'books', 'home_decor', 'other'
] as const;

// Helper to coerce stringified form-data inputs (JSON or numbers) into target types
const coerceJsonOrArray = (val) => {
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return val.split(',').map((item) => item.trim());
    }
  }
  return val;
};

// ── Image Object Schema ──────────────────────────────────────
const imageSchema = z.object({
  url: z.string().url('Invalid image URL'),
  publicId: z.string().optional(),
  alt: z.string().trim().optional(),
  isDefault: z.boolean().default(false),
});

// ── Base Product Schema ──────────────────────────────────────
export const createProductSchema = z
  .object({
    body: z
      .object({
        name: z
          .string({ required_error: 'Product name is required' })
          .trim()
          .min(1, 'Product name cannot be empty')
          .max(150, 'Product name cannot exceed 150 characters'),

        nameAmharic: z
          .string()
          .trim()
          .max(150, 'Amharic product name cannot exceed 150 characters')
          .optional(),

        description: z
          .string({ required_error: 'Product description is required' })
          .trim()
          .min(1, 'Description cannot be empty')
          .max(3000, 'Description cannot exceed 3000 characters'),

        sku: z.string().trim().toUpperCase().optional(),

        price: z.coerce
          .number({ required_error: 'Product price is required' })
          .min(0.01, 'Price must be greater than 0')
          .max(9999999, 'Price cannot exceed 9,999,999'),

        discountPrice: z.coerce
          .number()
          .min(0, 'Discount price cannot be negative')
          .optional(),

        currency: z.enum(['ETB', 'USD']).default('ETB'),

        category: z.enum(CATEGORIES, {
          errorMap: () => ({ message: 'Invalid product category' }),
        }),

        subCategory: z.string().trim().optional(),

        tags: z
          .preprocess(coerceJsonOrArray, z.array(z.string().trim().toLowerCase()))
          .optional(),

        images: z
          .preprocess(coerceJsonOrArray, z.array(imageSchema))
          .min(1, 'At least one product image is required')
          .optional(), // Optional on body if uploaded via Multer file stream

        stock: z.coerce
          .number({ required_error: 'Stock quantity is required' })
          .int('Stock must be an integer')
          .min(0, 'Stock cannot be negative')
          .default(0),

        lowStockThreshold: z.coerce.number().int().default(5),

        weight: z
          .preprocess(
            coerceJsonOrArray,
            z.object({
              value: z.coerce.number().optional(),
              unit: z.enum(['g', 'kg', 'ml', 'l', 'pcs', 'pack']).default('kg'),
            })
          )
          .optional(),

        ingredients: z
          .preprocess(coerceJsonOrArray, z.array(z.string().trim()))
          .optional(),

        originCountry: z.string().trim().default('Ethiopia'),

        halalCertified: z.coerce.boolean().default(false),
        halalNotes: z.string().trim().max(500, 'Halal notes cannot exceed 500 characters').optional(),

        isActive: z.coerce.boolean().default(true),
        isFeatured: z.coerce.boolean().default(false),

        metaTitle: z.string().trim().optional(),
        metaDescription: z.string().trim().optional(),
      })
      .refine(
        (data) => {
          if (data.discountPrice !== undefined && data.price !== undefined) {
            return data.discountPrice < data.price;
          }
          return true;
        },
        {
          message: 'Discount price must be less than regular price',
          path: ['discountPrice'],
        }
      )
      .refine(
        (data) => {
          if (data.discountPrice !== undefined && data.price !== undefined) {
            const discountPercent = ((data.price - data.discountPrice) / data.price) * 100;
            return discountPercent <= 80;
          }
          return true;
        },
        {
          message: 'Discount cannot exceed 80% off',
          path: ['discountPrice'],
        }
      ),
  });

// ── Partial Update Schema ────────────────────────────────────
export const updateProductSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId'),
  }),
  body: createProductSchema.shape.body.partial(),
});

// ── Search & Query Params Schema ─────────────────────────────
export const searchProductSchema = z.object({
  query: z.object({
    q: z.string().optional(),
    category: z.enum(CATEGORIES).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    sort: z.enum(['price', '-price', 'createdAt', '-createdAt', 'ratingsAverage']).optional(),
  }),
});

// ── Params ID Validation Schema ──────────────────────────────
export const productIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId'),
  }),
});