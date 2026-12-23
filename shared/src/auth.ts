import { z } from 'zod';
import { emailSchema } from './email.js';
import { roleSchema } from './permissions.js';

const PASSWORD_MAX = 128;

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`)
  .regex(/\p{L}/u, 'Add a letter')
  .regex(/\p{N}/u, 'Add a number')
  .regex(/[^\p{L}\p{N}\s]/u, 'Add a symbol, such as ! or ?');

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a name')
  .max(100, 'Use at most 100 characters');

/** There is no role here on purpose. A new account is always a customer. */
export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(PASSWORD_MAX),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const currentUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  emailVerified: z.boolean(),
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

/** Every auth route and `/me` answer with this. `user` is null when nobody is signed in. */
export const sessionSchema = z.object({ user: currentUserSchema.nullable() });
export type Session = z.infer<typeof sessionSchema>;

/** The secret part of an email link. */
const linkTokenSchema = z.string().min(1, 'The link is not complete').max(100);

export const verifyEmailSchema = z.object({ token: linkTokenSchema });
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({ token: linkTokenSchema, password: passwordSchema });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
