import { parseArgs } from 'node:util';
import { emailSchema } from '@star-night/shared';
import { loadEnv } from '../config/env.js';
import { createPrisma } from '../lib/prisma.js';
import { recordAudit } from '../modules/platform/audit/record-audit.js';

// Gives an existing account the owner role: npm run make-owner -- someone@example.com
// The email must be confirmed first, so nobody can register someone else's address and wait to be
// made an owner. Where no emails are sent yet, --confirm-email confirms it by hand.
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'confirm-email': { type: 'boolean', default: false } },
});
const confirmEmail = values['confirm-email'];
const email = emailSchema.safeParse(positionals[0]);
if (!email.success) {
  console.error('Give the email of an existing account: npm run make-owner -- someone@example.com');
  process.exit(1);
}

const db = createPrisma(loadEnv().DATABASE_URL);
if (confirmEmail) {
  console.warn(
    'Confirming the email by hand. Only do this for an account you registered yourself.',
  );
}
const done = await db.$transaction(async (tx) => {
  const user = await tx.user.findUnique({ where: { email: email.data } });
  if (!user || !(user.emailVerifiedAt || confirmEmail)) return false;
  await tx.user.update({
    // With the email too, in case it was changed a moment ago.
    where: { id: user.id, email: user.email },
    data: { role: 'OWNER', emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
  });
  await recordAudit(tx, {
    userId: null,
    action: 'account.make-owner',
    entity: { type: 'Account', id: user.id, name: user.name },
    before: { role: user.role, emailConfirmed: user.emailVerifiedAt !== null },
    after: { role: 'OWNER', emailConfirmed: true },
  });
  return true;
});
await db.$disconnect();
console.log(
  done
    ? `${email.data} is now an owner`
    : `There is no account with a confirmed email for ${email.data}`,
);
process.exitCode = done ? 0 : 1;
