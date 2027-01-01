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

/**
 * Requests that change the session cookies run one at a time, in all tabs. Otherwise a slow refresh
 * of the old session could replace the cookies of someone who just signed in.
 */
const withSessionLock = <T>(run: () => Promise<T>): Promise<T> =>
  navigator.locks ? navigator.locks.request('session-cookies', run) : run();

let refreshing: Promise<boolean> | undefined;

/** Swaps the refresh cookie for new ones. */
function refreshSession(): Promise<boolean> {
  const refresh = async () => {
    const response = await fetch(`${baseUrl}${API_PREFIX}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    return response.ok;
  };
  refreshing ??= withSessionLock(refresh).finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

/** Calls the API and throws ApiError on failure. */
async function request(path: `/${string}`, { body, ...init }: ApiOptions = {}): Promise<Response> {
  if (!baseUrl) throw new Error('NEXT_PUBLIC_API_URL is not set. See frontend/.env.example.');

  const send = () =>
    fetch(`${baseUrl}${API_PREFIX}${path}`, {
      ...init,
      credentials: 'include',
      ...(body !== undefined && {
        // A file is sent as it is. Everything else is JSON.
        ...(body instanceof Blob
          ? { body }
          : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      }),
    });

  const isAuth = path.startsWith('/auth/');
  let response = await (isAuth ? withSessionLock(send) : send());
  // The short token ran out. Get a new one and try once more.
  if (response.status === 401 && !isAuth && (await refreshSession())) {
    response = await send();
  }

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

  return response;
}

/** Calls the API, checks the response against a shared schema and throws ApiError on failure. */
export async function api<T extends z.ZodType>(
  path: `/${string}`,
  schema: T,
  options?: ApiOptions,
): Promise<z.output<T>> {
  return schema.parse(await (await request(path, options)).json());
}

/** Gets a file from the API and saves it on the visitor's device. */
export async function downloadFile(path: `/${string}`, name: string): Promise<void> {
  const url = URL.createObjectURL(await (await request(path)).blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers start reading the file a little later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
