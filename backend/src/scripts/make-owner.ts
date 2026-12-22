import { emailSchema } from '@star-night/shared';
import { loadEnv } from '../config/env.js';
import { createPrisma } from '../lib/prisma.js';

// Gives an existing account the owner role: npm run make-owner -- someone@example.com
const email = emailSchema.safeParse(process.argv[2]);
if (!email.success) {
  console.error('Give the email of an existing account: npm run make-owner -- someone@example.com');
  process.exit(1);
}

const db = createPrisma(loadEnv().DATABASE_URL);
const { count } = await db.user.updateMany({
  where: { email: email.data },
  data: { role: 'OWNER' },
});
await db.$disconnect();
console.log(count ? `${email.data} is now an owner` : `There is no account for ${email.data}`);
process.exitCode = count ? 0 : 1;
