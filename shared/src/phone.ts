import { z } from 'zod';

/** Use this for every phone field. Saves one format, so 077 123 4567 becomes +94771234567. */
export const phoneSchema = z
  .string()
  .transform((value) =>
    value
      .replace(/[\s().-]/g, '')
      .replace(/^00/, '+')
      .replace(/^0(?=\d{9}$)/, '+94'),
  )
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'Enter a valid phone number, such as 077 123 4567'));
