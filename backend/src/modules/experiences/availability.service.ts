import type { Availability } from '@star-night/shared';

export function seatAvailability(capacity: number, reserved: number, qty: number): Availability {
  const remaining = Math.max(capacity - reserved, 0);
  return { available: qty <= remaining, remaining };
}
