import { type Settings, type SettingsChange, settingsSchema } from '@star-night/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const settingsKey = ['settings'];

/** The business rules, such as how long a booking is held. Works for visitors too. */
export const useSettings = () =>
  useQuery({ queryKey: settingsKey, queryFn: () => api('/settings', settingsSchema) });

export function useSaveSettings(onSaved: (saved: Settings) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SettingsChange) =>
      api('/admin/settings', settingsSchema, { method: 'PUT', body }),
    onSuccess: (saved) => {
      onSaved(saved);
      client.setQueryData(settingsKey, saved);
    },
    // Maybe there are newer settings. The form then shows that.
    onError: () => client.invalidateQueries({ queryKey: settingsKey }),
  });
}
