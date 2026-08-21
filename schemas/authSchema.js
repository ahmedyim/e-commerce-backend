import { z } from 'zod';

// Ethiopian phone regex matching (+2519..., 09..., +2517..., 07...)
const ethPhoneRegex = /^(?:\+251|0)([79]\d{8})$/;

export const registerSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: z.string().trim().min(1, 'Last name is required'),
    email: z.string().trim().email('Please provide a valid email'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    phone: z
      .string()
      .transform((val) => String(val || '').replace(/[\s-()]/g, ''))
      .refine((val) => ethPhoneRegex.test(val), {
        message: 'Please provide a valid Ethiopian phone number (format: +251912345678 or 0912345678)',
      })
      .optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Please provide a valid email'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Please provide a valid email'),
  }),
});

export const resetPasswordSchema = z.object({
  params: z.object({
    token: z.string().min(1, 'Token is required'),
  }),
  body: z.object({
    password: z.string().min(8, 'Password must be at least 8 characters'),
  }),
});

export const verifyEmailSchema = z.object({
  params: z.object({
    token: z.string().min(1, 'Token is required'),
  }),
});

// ── Inferred Types via JSDoc (JS-Compatible) ──────────────────────────

/**
 * @typedef {z.infer<typeof registerSchema>['body']} RegisterInput
 * @typedef {z.infer<typeof loginSchema>['body']} LoginInput
 * @typedef {z.infer<typeof forgotPasswordSchema>['body']} ForgotPasswordInput
 * @typedef {z.infer<typeof resetPasswordSchema>['body']} ResetPasswordInput
 */