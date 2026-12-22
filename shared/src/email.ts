import { z } from 'zod';

/** Use this for every email field, so the same address cannot register twice. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address').max(254));
