import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Migrations need a direct connection. On Neon, DIRECT_URL is the one without "-pooler".
  // An empty value is fine for `prisma generate`, which never connects.
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL || '' },
});
