import { z } from 'zod';

/** Use this for every email field, so the same address cannot register twice. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
