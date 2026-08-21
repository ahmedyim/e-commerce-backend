import { z } from 'zod';
import { Types } from 'mongoose';

const objectIdSchema = z.string().refine((val) => Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format',
});

// Ethiopian phone regex matching (+2519..., 09..., +2517..., 07...)
const ethPhoneRegex = /^(?:\+251|0)([79]\d{8})$/;

export const PaymentMethodEnum = z.enum([
  'telebirr',
  'cbe_birr',
  'cash_on_delivery',
  'bank_transfer',
  'amole',
]);

export const OrderStatusEnum = z.enum([
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'refunded',
  'return_requested',
  'returned',
]);

// Map payment synonyms to canonical enum values
const paymentMethodTransform = z.string().transform((val, ctx) => {
  const pm = val.toLowerCase();
  const map = {
    cod: 'cash_on_delivery',
    cash: 'cash_on_delivery',
    'cash-on-delivery': 'cash_on_delivery',
    cbe: 'cbe_birr',
    'cbe-birr': 'cbe_birr',
    telebirr: 'telebirr',
    amole: 'amole',
    bank: 'bank_transfer',
    'bank-transfer': 'bank_transfer',
  };

  const normalized = map[pm] || pm;
  const result = PaymentMethodEnum.safeParse(normalized);

  if (!result.success) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Invalid payment method',
    });
    return z.NEVER;
  }

  return result.data;
});

const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required'),
  phone: z
    .string()
    .transform((val) => String(val || '').replace(/[\s-()]/g, ''))
    .refine((val) => ethPhoneRegex.test(val), {
      message: 'Please provide a valid Ethiopian phone number',
    }),
  street: z.string().trim().optional(),
  city: z.string().trim().min(1, 'City is required'),
  region: z.string().trim().min(1, 'Region is required'),
  postalCode: z.string().trim().optional(),
});

// Handles both nested `shippingAddress` and flat body fields
export const createOrderSchema = z
  .preprocess((rawBody) => {
    if (!rawBody || typeof rawBody !== 'object') return rawBody;

    if (!rawBody.shippingAddress) {
      const { fullName, phone, street, city, region, postalCode } = rawBody;
      if (fullName || phone || street || city || region || postalCode) {
        return {
          ...rawBody,
          shippingAddress: {
            fullName: fullName || '',
            phone: phone || '',
            street: street || '',
            city: city || '',
            region: region || '',
            postalCode: postalCode || '',
          },
        };
      }
    }
    return rawBody;
  }, z.object({
    shippingAddress: shippingAddressSchema,
    paymentMethod: paymentMethodTransform,
    deliveryFee: z.number().min(0).max(10000, 'Delivery fee must be between 0 and 10000').optional(),
    discount: z.number().min(0, 'Discount must be a positive number').optional(),
  }));

export const updateOrderStatusSchema = z.object({
  status: OrderStatusEnum,
});

export const orderIdParamSchema = z.object({
  id: objectIdSchema,
});

// ── Inferred Types via JSDoc (JS-Compatible) ──────────────────────────

/**
 * @typedef {z.infer<typeof createOrderSchema>} CreateOrderInput
 * @typedef {z.infer<typeof updateOrderStatusSchema>} UpdateOrderStatusInput
 */