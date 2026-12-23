'use client';

import type { Customer } from '@star-night/shared';
import { ConfirmButton } from '@/components/admin/confirm-button';
import { useSetCustomerActive } from './use-customers';

/** Turns an account off or on again, after asking. */
export function CustomerStatus({ customer }: { customer: Customer }) {
  const { name, isActive } = customer;
  return (
    <ConfirmButton
      label={isActive ? 'Disable' : 'Enable'}
      name={name}
      description={
        isActive
          ? 'They are signed out at once and cannot sign in again. Their bookings stay, and you can enable the account later.'
          : 'They can sign in again with the same password.'
      }
      destructive={isActive}
      mutation={useSetCustomerActive(customer)}
      value={{ isActive: !isActive }}
    />
  );
}
