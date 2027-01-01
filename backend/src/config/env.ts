import 'dotenv/config';
import { z } from 'zod';

/** `NAME=` in the .env file means that it is not set. */
const optional = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();

/** `hi@example.com` or `Camp <hi@example.com>`. Anything else makes Resend refuse every email. */
const isSender = (value = '') =>
  z.email().safeParse(/^[^<>]*<([^<>]+)>$/.exec(value)?.[1] ?? value).success;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(24000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    // Browsers send an origin without a path, so "https://example.com/" must become "https://example.com".
    WEB_ORIGINS: z
      .string()
      .transform((value) => value.split(',').map((origin) => origin.trim()))
      .pipe(
        z
          .array(z.url({ protocol: /^https?$/ }).transform((origin) => new URL(origin).origin))
          .min(1),
      ),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    RESEND_API_KEY: optional,
    EMAIL_FROM: optional,
    ALERT_EMAIL: optional.pipe(z.email().optional()),
    CLOUDINARY_URL: optional.refine(
      (value) => !value || /^cloudinary:\/\/\w+:[\w-]+@[\w-]+$/.test(value),
      'Must look like cloudinary://key:secret@cloud-name',
    ),
  })
  .refine((env) => !env.RESEND_API_KEY || isSender(env.EMAIL_FROM), {
    path: ['EMAIL_FROM'],
    message: 'Needs an address when RESEND_API_KEY is set, such as Camp <hi@example.com>',
  });

export type Env = z.infer<typeof envSchema>;

/** Stops the server at startup with a readable message if a variable is missing or wrong. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
