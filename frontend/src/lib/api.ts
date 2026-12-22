import { API_PREFIX, apiErrorSchema, type ErrorCode } from '@star-night/shared';
import type { z } from 'zod';

const baseUrl = process.env.NEXT_PUBLIC_API_URL;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type ApiOptions = Omit<RequestInit, 'body' | 'headers'> & { body?: unknown };

/** Calls the API, checks the response against a shared schema and throws ApiError on failure. */
export async function api<T extends z.ZodType>(
  path: `/${string}`,
  schema: T,
  { body, ...init }: ApiOptions = {},
): Promise<z.output<T>> {
  if (!baseUrl) throw new Error('NEXT_PUBLIC_API_URL is not set. See frontend/.env.example.');

  const response = await fetch(`${baseUrl}${API_PREFIX}${path}`, {
    ...init,
    credentials: 'include',
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });

  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(await response.json().catch(() => null));
    if (parsed.success) {
      const { code, message, details } = parsed.data.error;
      throw new ApiError(response.status, code, message, details);
    }
    throw new ApiError(
      response.status,
      'INTERNAL_ERROR',
      'Something went wrong. Please try again.',
    );
  }

  return schema.parse(await response.json());
}
