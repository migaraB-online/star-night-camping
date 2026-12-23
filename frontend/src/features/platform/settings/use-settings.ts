import { type SettingsInput, settingsSchema } from '@star-night/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const settingsKey = ['settings'];

/** The business rules, such as how long a booking is held. Works for visitors too. */
export const useSettings = () =>
  useQuery({ queryKey: settingsKey, queryFn: () => api('/settings', settingsSchema) });

export function useSaveSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SettingsInput) =>
      api('/admin/settings', settingsSchema, { method: 'PUT', body }),
    onSuccess: (saved) => client.setQueryData(settingsKey, saved),
  });
}
