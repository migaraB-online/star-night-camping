import { loadEnv } from '../../config/env.js';
import { createPrisma } from '../../lib/prisma.js';

// Made-up gear so the team has something to work with. Safe to run more than once.
// From the backend folder: npx tsx src/modules/equipment/sample-data.ts
const env = loadEnv();
const { hostname } = new URL(env.DATABASE_URL);
if (process.env.NODE_ENV !== 'development' || !['localhost', '127.0.0.1'].includes(hostname)) {
  console.error('Sample gear can only be added to a local database in development');
  process.exit(1);
}
const db = createPrisma(env.DATABASE_URL);

// The ids are fixed, so a second run finds the same gear again.
const gear = [
  {
    id: '00000000-0000-7000-8000-000000000001',
    category: 'Tents',
    name: 'Sample 2 person tent',
    description: 'A light tent for two people.',
    condition: 'Good',
    rentPricePerDay: 1500,
    salePrice: 18000,
    stockQty: 6,
  },
  {
    id: '00000000-0000-7000-8000-000000000002',
    category: 'Tents',
    name: 'Sample 4 person tent',
    description: 'A family tent. Only for rent.',
    condition: 'Good',
    rentPricePerDay: 2500,
    stockQty: 3,
    damagedQty: 1,
  },
  {
    id: '00000000-0000-7000-8000-000000000003',
    category: 'Sleeping',
    name: 'Sample sleeping bag',
    description: 'A warm bag for cold nights.',
    condition: 'Like new',
    rentPricePerDay: 500,
    salePrice: 6500,
    stockQty: 12,
  },
  {
    id: '00000000-0000-7000-8000-000000000004',
    category: 'Cooking',
    name: 'Sample gas stove',
    description: 'A small stove. Only for sale.',
    condition: 'New',
    salePrice: 4500,
    stockQty: 1,
  },
];

for (const { category: name, ...item } of gear) {
  const category = await db.category.upsert({ where: { name }, update: {}, create: { name } });
  await db.equipmentItem.upsert({
    where: { id: item.id },
    update: {},
    create: { ...item, categoryId: category.id },
  });
}

await db.$disconnect();
console.log('Sample gear is ready');
