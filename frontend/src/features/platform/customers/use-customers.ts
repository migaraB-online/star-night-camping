import {
  customerListSchema,
  type Customer,
  type CustomerDetails,
  type CustomerQuery,
  customerSchema,
} from '@star-night/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const customersKey = 'customers';

export const useCustomers = ({ search, page, limit }: CustomerQuery) =>
  useQuery({
    queryKey: [customersKey, search, page, limit],
    queryFn: () => {
      const query = new URLSearchParams({ search, page: String(page), limit: String(limit) });
      return api(`/admin/customers?${query}`, customerListSchema);
    },
    placeholderData: keepPreviousData,
  });

/** Loads the list again after a change, and then calls `onDone`. */
function useCustomerChange<T>(
  path: (id: string) => `/${string}`,
  { id }: Customer,
  onDone: () => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: T) => api(path(id), customerSchema, { method: 'PUT', body }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: [customersKey] });
      onDone();
    },
  });
}

export const useSaveCustomer = (customer: Customer, onDone: () => void) =>
  useCustomerChange<CustomerDetails>((id) => `/admin/customers/${id}`, customer, onDone);

export const useSetCustomerActive = (customer: Customer, onDone: () => void) =>
  useCustomerChange<{ isActive: boolean }>(
    (id) => `/admin/customers/${id}/status`,
    customer,
    onDone,
  );
