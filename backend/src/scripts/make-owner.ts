import { emailSchema } from '@star-night/shared';
import { loadEnv } from '../config/env.js';
import { createPrisma } from '../lib/prisma.js';

// Gives an existing account the owner role. The email must be confirmed first, so nobody can
// register someone else's address and wait to be made an owner.
// npm run make-owner -- someone@example.com
const email = emailSchema.safeParse(process.argv[2]);
if (!email.success) {
  console.error('Give the email of an existing account: npm run make-owner -- someone@example.com');
  process.exit(1);
}

const db = createPrisma(loadEnv().DATABASE_URL);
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
