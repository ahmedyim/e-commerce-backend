import { z } from 'zod';

const mongoIdRegex = /^[0-9a-fA-F]{24}$/;

// ── Add Item To Cart Schema ──────────────────────────────────────────
export const addToCartSchema = z.object({
  body: z.object({
    productId: z
      .string({ required_error: 'Product ID is required' })
      .trim()
      .regex(mongoIdRegex, 'Invalid product ID'),

    quantity: z
      .number({ invalid_type_error: 'Quantity must be a number' })
      .int('Quantity must be an integer')
      .min(1, 'Quantity must be at least 1')
      .max(999, 'Quantity cannot exceed 999')
      .optional()
      .default(1),
  }),
});

// ── Update Cart Item Schema ──────────────────────────────────────────
export const updateCartItemSchema = z.object({
  params: z.object({
    itemId: z
      .string({ required_error: 'Item ID is required' })
      .regex(mongoIdRegex, 'Invalid item ObjectId'),
  }),
  body: z.object({
    quantity: z
      .number({ required_error: 'Quantity is required' })
      .int('Quantity must be an integer')
      .min(1, 'Quantity must be at least 1')
      .max(999, 'Quantity cannot exceed 999'),
  }),
});

// ── Remove Cart Item Params Schema ──────────────────────────────────
export const removeCartItemSchema = z.object({
  params: z.object({
    itemId: z
      .string({ required_error: 'Item ID is required' })
      .regex(mongoIdRegex, 'Invalid item ObjectId'),
  }),
});