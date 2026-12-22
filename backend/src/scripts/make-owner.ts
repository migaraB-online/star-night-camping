import { parseArgs } from 'node:util';
import { emailSchema } from '@star-night/shared';
import { loadEnv } from '../config/env.js';
import { createPrisma } from '../lib/prisma.js';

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
  await db.user.updateMany({
    where: { email: email.data, emailVerifiedAt: null },
    data: { emailVerifiedAt: new Date() },
  });
}
const { count } = await db.user.updateMany({
  where: { email: email.data, emailVerifiedAt: { not: null } },
  data: { role: 'OWNER' },
});
await db.$disconnect();
console.log(
  count
    ? `${email.data} is now an owner`
    : `There is no account with a confirmed email for ${email.data}`,
);
process.exitCode = count ? 0 : 1;
