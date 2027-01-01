import {
  type GearChange,
  managedGearListSchema,
  type ManagedGearQuery,
  managedGearSchema,
  type NewGear,
  type Ok,
  okSchema,
} from '@star-night/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { gearKey } from './use-gear';

const path = '/admin/equipment';

export const useManagedGearList = ({ search, page, limit }: ManagedGearQuery) =>
  useQuery({
    queryKey: [gearKey, 'managed', search, page, limit],
    queryFn: () => {
      const query = new URLSearchParams({ search, page: String(page), limit: String(limit) });
      return api(`${path}?${query}`, managedGearListSchema);
    },
    placeholderData: keepPreviousData,
  });

export const useManagedGear = (id: string) =>
  useQuery({
    queryKey: [gearKey, 'managed', id],
    queryFn: () => api(`${path}/${encodeURIComponent(id)}`, managedGearSchema),
    // The form starts from this, so never open it with an old copy.
    gcTime: 0,
  });

/** Loads all gear again after a change, also on the pages for customers. */
export function useGearMutation<Input, Output>(change: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: () => client.invalidateQueries({ queryKey: [gearKey] }),
  });
}

export const useAddGear = () =>
  useGearMutation((body: NewGear) => api(path, managedGearSchema, { method: 'POST', body }));

export const useChangeGear = (id: string) =>
  useGearMutation((body: GearChange) =>
    api(`${path}/${id}`, managedGearSchema, { method: 'PUT', body }),
  );

export const useDeleteGear = (id: string) =>
  useGearMutation<undefined, Ok>(() => api(`${path}/${id}`, okSchema, { method: 'DELETE' }));
