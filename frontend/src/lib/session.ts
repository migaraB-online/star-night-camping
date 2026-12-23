import { type Session, sessionSchema } from '@star-night/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';

const sessionKey = ['session'];

/** Who is signed in. `data.user` is null for a visitor. */
export const useSession = () =>
  useQuery({
    queryKey: sessionKey,
    queryFn: async (): Promise<Session> => {
      try {
        return await api('/me', sessionSchema);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return { user: null };
        throw error;
      }
    },
  });

/** Call this with the answer after signing in or out. Data of the previous user is dropped. */
export function useSetSession() {
  const client = useQueryClient();
  return async (session: Session) => {
    await client.cancelQueries();
    client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== sessionKey[0] });
    client.setQueryData(sessionKey, session);
  };
}

/** Asks the API again who is signed in, after something about them changed. */
export function useRefetchSession() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: sessionKey });
}

export function useSignOut() {
  const setSession = useSetSession();
  return useMutation({
    mutationFn: () => api('/auth/sign-out', sessionSchema, { method: 'POST' }),
    onSuccess: setSession,
  });
}
