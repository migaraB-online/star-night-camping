import type {
  Availability,
  BookableRef,
  BookableRequest,
  Quote,
  UploadedPhoto,
} from '@star-night/shared';
import type { Transaction } from '../lib/prisma.js';

/**
 * Implemented by the equipment and experiences modules.
 * The booking module only uses this interface and never reads their tables.
 *
 * Run every query through `db`. While a booking is being made it is the open
 * transaction, so the check and the save happen under the same lock.
 */
export interface BookableProvider {
  checkAvailability(db: Transaction, request: BookableRequest): Promise<Availability>;
  getQuote(db: Transaction, request: BookableRequest): Promise<Quote>;
}

type WithoutQty<T> = T extends unknown ? Omit<T, 'qty'> : never;

/**
 * Implemented by the booking module. Returns the largest quantity that active
 * bookings hold at one moment inside the given dates. Bookings that follow each
 * other can use the same item, so they are not added. The end is not included.
 * A sale has no dates, so all active sales are added.
 * It counts one type at a time, so for gear add the rentals and the sales.
 * Overdue gear counts for every later date, until staff complete the booking.
 */
export type GetReservedQuantity = (
  db: Transaction,
  request: WithoutQty<BookableRequest>,
) => Promise<number>;

/**
 * Implemented by the equipment module. Lowers the stock count when gear is sold
 * for good. The booking module calls it in the transaction that marks the sale
 * as completed, and holds the `stockKey` lock so nobody counts the stock halfway.
 */
export type RemoveSoldStock = (db: Transaction, item: { id: string; qty: number }) => Promise<void>;

/**
 * Implemented by the equipment module. Routes get it as `files` from createApp. Check the file with
 * `receivedFile` before saving it.
 */
export interface FileStorage {
  /** Product photos. Anyone can open them. */
  savePhoto(data: Buffer): Promise<UploadedPhoto>;
  /** The address of a photo, never wider than `width`. */
  photoUrl(fileId: string, width?: number): string;
  /** Payment slips are private. Returns the id to save with the payment. */
  saveSlip(data: Buffer): Promise<string>;
  /** Opens a slip for 5 minutes. Check who is asking first: anyone with the link can use it. */
  slipLink(fileId: string): string;
}

/**
 * What to lock before checking stock. Renting and buying use the same shelf,
 * so both must take the same lock. Sort the keys before locking.
 */
export const stockKey = ({ type, id }: BookableRef) =>
  `${type === 'EQUIPMENT_RENTAL' || type === 'EQUIPMENT_SALE' ? 'EQUIPMENT' : type}:${id}`;

/**
 * Waits for these items and holds them until the transaction ends. Call it before you check or
 * change stock, once, with every item. It sorts them, so two checkouts cannot block each other.
 */
export async function lockStock(tx: Transaction, items: BookableRef[]): Promise<void> {
  for (const key of [...new Set(items.map(stockKey))].sort()) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }
}
