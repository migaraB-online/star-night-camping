import {
  gearCategoriesSchema,
  gearDetailsSchema,
  gearListSchema,
  type GearQuery,
} from '@star-night/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const gearKey = 'gear';

export const useGearList = ({ category, offer, page, limit }: GearQuery) =>
  useQuery({
    queryKey: [gearKey, 'list', category, offer, page, limit],
    queryFn: () => {
      const query = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (category) query.set('category', category);
      if (offer) query.set('offer', offer);
      return api(`/equipment?${query}`, gearListSchema);
    },
    placeholderData: keepPreviousData,
  });

export const useGearCategories = () =>
  useQuery({
    queryKey: [gearKey, 'categories'],
    queryFn: () => api('/equipment/categories', gearCategoriesSchema),
  });

export const useGear = (id: string) =>
  useQuery({
    queryKey: [gearKey, 'item', id],
    queryFn: () => api(`/equipment/${encodeURIComponent(id)}`, gearDetailsSchema),
  });
