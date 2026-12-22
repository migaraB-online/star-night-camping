import type { Customer, CustomerDetails, CustomerList, CustomerQuery } from '@star-night/shared';
import { Prisma, type User } from '../../../generated/prisma/client.js';
import { AppError } from '../../../lib/app-error.js';
import { contains } from '../../../lib/contains.js';
import type { Database, Transaction } from '../../../lib/prisma.js';
import { recordAudit } from '../audit/record-audit.js';
import { disableAccount } from '../auth/sessions.js';

const toCustomer = (user: User): Customer => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  emailVerified: user.emailVerifiedAt !== null,
  isActive: user.isActive,
  createdAt: user.createdAt.toISOString(),
});

/** Numbers are saved as +94771234567, so 077 123 also has to find that one. */
const phoneDigits = (search: string) =>
  /^[\d\s()+.-]+$/.test(search) ? search.replace(/\D/g, '').replace(/^0+/, '') : '';

function matching(search: string): Prisma.UserWhereInput {
  if (!search) return { role: 'CUSTOMER' };
  const digits = phoneDigits(search);
  return {
    role: 'CUSTOMER',
    OR: [
      { name: contains(search) },
      { email: contains(search) },
      ...(digits ? [{ phone: { contains: digits } }] : []),
    ],
  };
}

export async function listCustomers(
  db: Database,
  { search, page, limit }: CustomerQuery,
): Promise<CustomerList> {
  const where = matching(search);
  const [users, total] = await db.$transaction([
    db.user.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.user.count({ where }),
  ]);
  return { items: users.map(toCustomer), page, limit, total };
}

/** Holds the customer until the transaction ends. Staff and owners are not found here. */
async function lockCustomer(tx: Transaction, id: string): Promise<User> {
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${id}::uuid FOR UPDATE`;
  const user = await tx.user.findFirst({ where: { id, role: 'CUSTOMER' } });
  if (!user) throw new AppError('NOT_FOUND', 'This customer does not exist');
  return user;
}

export async function updateCustomer(
  db: Database,
  id: string,
  details: CustomerDetails,
  ownerId: string,
): Promise<{ customer: Customer; emailChanged: boolean }> {
  try {
    return await db.$transaction(async (tx) => {
      const before = await lockCustomer(tx, id);
      const emailChanged = before.email !== details.email;
      if (emailChanged) {
        // Links sent to the old address must not open the account or confirm the new address.
        await tx.emailToken.updateMany({
          where: { userId: id, usedAt: null },
          data: { usedAt: new Date() },
        });
      }
      const user = await tx.user.update({
        where: { id },
        data: { ...details, ...(emailChanged && { emailVerifiedAt: null }) },
      });
      await recordAudit(tx, {
        userId: ownerId,
        action: 'customer.update',
        entity: { type: 'Customer', id, name: user.name },
        before: { name: before.name, email: before.email, phone: before.phone },
        after: { name: user.name, email: user.email, phone: user.phone },
      });
      return { customer: toCustomer(user), emailChanged };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('CONFLICT', 'Another account already uses this email');
    }
    throw error;
  }
}

export async function setCustomerActive(
  db: Database,
  id: string,
  isActive: boolean,
  ownerId: string,
): Promise<Customer> {
  return db.$transaction(async (tx) => {
    const before = await lockCustomer(tx, id);
    if (isActive) await tx.user.update({ where: { id }, data: { isActive } });
    else await disableAccount(tx, id);
    await recordAudit(tx, {
      userId: ownerId,
      action: isActive ? 'customer.enable' : 'customer.disable',
      entity: { type: 'Customer', id, name: before.name },
      before: { active: before.isActive },
      after: { active: isActive },
    });
    return toCustomer(await tx.user.findUniqueOrThrow({ where: { id } }));
  });
}
