import { z } from 'zod';

export const readinessSchema = z.object({
  status: z.enum(['ok', 'unavailable']),
  database: z.enum(['up', 'down']),
});
export type Readiness = z.infer<typeof readinessSchema>;
