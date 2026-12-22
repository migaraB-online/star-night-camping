import { z } from 'zod';

export const CURRENCY = 'LKR';

/** Whole rupees. Never use decimals for money. */
export const moneySchema = z.number().int().nonnegative();

const formatter = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 0 });

export const formatMoney = (amount: number) => `Rs. ${formatter.format(amount)}`;
