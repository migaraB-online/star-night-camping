import {
  addedStaffSchema,
  type AddStaffInput,
  customerFoundSchema,
  okSchema,
  staffListSchema,
  type StaffMember,
  staffMemberSchema,
  type StaffQuery,
  type TeamRole,
} from '@star-night/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';

const staffKey = 'staff';

export const useStaff = ({ search, page, limit }: StaffQuery) =>
  useQuery({
    queryKey: [staffKey, search, page, limit],
    queryFn: () => {
      const query = new URLSearchParams({ search, page: String(page), limit: String(limit) });
      return api(`/admin/staff?${query}`, staffListSchema);
    },
    placeholderData: keepPreviousData,
  });

/** Loads the list again after a change. */
function useStaffChange<Input, Output>(change: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: () => client.invalidateQueries({ queryKey: [staffKey] }),
  });
}

export const useAddStaff = () =>
  useStaffChange((body: AddStaffInput) =>
    api('/admin/staff', addedStaffSchema, { method: 'POST', body }),
  );

/** The customer who already uses this email, when the API asks to confirm first. */
export const customerFound = (error: Error | null) =>
  error instanceof ApiError ? customerFoundSchema.safeParse(error.details).data : undefined;

export const useSetStaffRole = ({ id }: StaffMember) =>
  useStaffChange((body: { role: TeamRole }) =>
    api(`/admin/staff/${id}/role`, staffMemberSchema, { method: 'PUT', body }),
  );

export const useSetStaffActive = ({ id }: StaffMember) =>
  useStaffChange((body: { isActive: boolean }) =>
    api(`/admin/staff/${id}/status`, staffMemberSchema, { method: 'PUT', body }),
  );

export const useSendStaffLink = ({ id }: StaffMember) =>
  useStaffChange(() => api(`/admin/staff/${id}/link`, okSchema, { method: 'POST' }));
