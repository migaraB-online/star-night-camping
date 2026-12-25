import { hash } from '@node-rs/argon2';
import {
  type AddStaffInput,
  type CustomerFound,
  type StaffList,
  type StaffMember,
  type StaffQuery,
  type TeamRole,
  teamRoleSchema,
} from '@star-night/shared';
import { Prisma, type User } from '../../../generated/prisma/client.js';
import { AppError } from '../../../lib/app-error.js';
import { contains } from '../../../lib/contains.js';
import type { Database, Transaction } from '../../../lib/prisma.js';
import { recordAudit } from '../audit/record-audit.js';
import { disableAccount, endAllSessions, newSecret } from '../auth/sessions.js';

const TEAM: TeamRole[] = ['STAFF', 'OWNER'];

const toMember = (user: User): StaffMember => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: teamRoleSchema.parse(user.role),
  invited: user.emailVerifiedAt === null,
  isActive: user.isActive,
  createdAt: user.createdAt.toISOString(),
});

export async function listStaff(
  db: Database,
  { search, page, limit }: StaffQuery,
): Promise<StaffList> {
  const where: Prisma.UserWhereInput = {
    role: { in: TEAM },
    ...(search && { OR: [{ name: contains(search) }, { email: contains(search) }] }),
  };
  const [users, total] = await db.$transaction([
    db.user.findMany({
      where,
      // Owners first
      orderBy: [{ role: 'desc' }, { name: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.user.count({ where }),
  ]);
  return { items: users.map(toMember), page, limit, total };
}

/**
 * Holds the person and every active owner until the transaction ends, and returns the person.
 * Nobody can change themselves, and the one asking must still be an owner here. So there is always
 * an active owner left, even when two owners remove each other at the same moment.
 */
async function lockTeam(
  tx: Transaction,
  ownerId: string,
  who: { id: string } | { email: string },
): Promise<User | null> {
  const match =
    'id' in who ? Prisma.sql`"id" = ${who.id}::uuid` : Prisma.sql`"email" = ${who.email}`;
  // Always in the same order, so two requests cannot block each other.
  await tx.$queryRaw`
    SELECT 1 FROM "User" WHERE ${match} OR ("role" = 'OWNER' AND "isActive")
    ORDER BY "id" FOR UPDATE`;
  const owner = await tx.user.findFirst({ where: { id: ownerId, role: 'OWNER', isActive: true } });
  if (!owner) throw new AppError('FORBIDDEN', 'You do not have access to this');
  return tx.user.findUnique({ where: who });
}

async function lockMember(tx: Transaction, ownerId: string, id: string): Promise<User> {
  const user = await lockTeam(tx, ownerId, { id });
  if (!user || user.role === 'CUSTOMER') {
    throw new AppError('NOT_FOUND', 'This person is not on the team');
  }
  // Not the id from the request, which also works in capital letters.
  if (user.id === ownerId) {
    throw new AppError('CONFLICT', 'You cannot change your own account. Ask another owner.');
  }
  return user;
}

/**
 * Adds a new account, or turns a customer account into one for staff. Either way nobody can sign in
 * until they choose a password from the link: a customer account with this email may have been made
 * by someone else, who would know its password. This cannot be undone and the email may have a typing
 * mistake, so a customer account only changes after the owner agreed.
 */
export async function addStaff(
  db: Database,
  { name, email, confirmCustomer }: AddStaffInput,
  ownerId: string,
): Promise<StaffMember> {
  const passwordHash = await hash(newSecret());
  const staff = { name, passwordHash, role: 'STAFF', emailVerifiedAt: null } as const;
  try {
    return await db.$transaction(async (tx) => {
      const before = await lockTeam(tx, ownerId, { email });
      if (before && before.role !== 'CUSTOMER') {
        throw new AppError('CONFLICT', 'This person is already on the team');
      }
      if (before && !before.isActive) {
        throw new AppError('CONFLICT', 'This customer is disabled. Enable the account first.');
      }
      if (before && !confirmCustomer) {
        throw new AppError('CONFLICT', 'This email belongs to a customer. Please confirm first.', {
          reason: 'IS_CUSTOMER',
          customerName: before.name,
        } satisfies CustomerFound);
      }
      if (before) {
        await endAllSessions(tx, before.id);
        await tx.emailToken.updateMany({
          where: { userId: before.id, usedAt: null },
          data: { usedAt: new Date() },
        });
      }
      const user = before
        ? await tx.user.update({ where: { id: before.id }, data: staff })
        : await tx.user.create({ data: { ...staff, email } });
      await recordAudit(tx, {
        userId: ownerId,
        action: 'staff.add',
        entity: { type: 'Staff', id: user.id, name },
        before: before ? { name: before.name, email, role: before.role } : {},
        after: { name, email, role: user.role },
      });
      return toMember(user);
    });
  } catch (error) {
    // Someone registered with this email at the same moment.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('CONFLICT', 'This email was just used. Please try again.');
    }
    throw error;
  }
}

export async function setStaffRole(
  db: Database,
  id: string,
  role: TeamRole,
  ownerId: string,
): Promise<StaffMember> {
  return db.$transaction(async (tx) => {
    const before = await lockMember(tx, ownerId, id);
    // The email may have a typing mistake, so wait until the right person used the link.
    if (role === 'OWNER' && !before.emailVerifiedAt) {
      throw new AppError('CONFLICT', 'They have to choose a password first');
    }
    const user = await tx.user.update({ where: { id }, data: { role } });
    await recordAudit(tx, {
      userId: ownerId,
      action: 'staff.role',
      entity: { type: 'Staff', id, name: user.name },
      before: { role: before.role },
      after: { role },
    });
    return toMember(user);
  });
}

export async function setStaffActive(
  db: Database,
  id: string,
  isActive: boolean,
  ownerId: string,
): Promise<StaffMember> {
  return db.$transaction(async (tx) => {
    const before = await lockMember(tx, ownerId, id);
    if (isActive) await tx.user.update({ where: { id }, data: { isActive } });
    else await disableAccount(tx, id);
    await recordAudit(tx, {
      userId: ownerId,
      action: isActive ? 'staff.enable' : 'staff.disable',
      entity: { type: 'Staff', id, name: before.name },
      before: { active: before.isActive },
      after: { active: isActive },
    });
    return toMember(await tx.user.findUniqueOrThrow({ where: { id } }));
  });
}

/** Someone who still has to choose a password. */
export async function findInvited(db: Database, id: string): Promise<StaffMember> {
  const user = await db.user.findFirst({ where: { id, role: { in: TEAM } } });
  if (!user) throw new AppError('NOT_FOUND', 'This person is not on the team');
  if (!user.isActive) throw new AppError('CONFLICT', 'This account is disabled');
  if (user.emailVerifiedAt) throw new AppError('CONFLICT', 'They already chose a password');
  return toMember(user);
}
