import { loadEnv } from '../../config/env.js';
import { createPrisma } from '../../lib/prisma.js';

// Made-up trips so the team has something to work with. Safe to run more than once.
// From the backend folder: npx tsx src/modules/experiences/sample-data.ts
const env = loadEnv();
const { hostname, port } = new URL(env.DATABASE_URL);
const isLocal = ['localhost', '127.0.0.1'].includes(hostname) && port === '25432';
if (process.env.NODE_ENV !== 'development' || !isLocal) {
  console.error('Sample data only runs on a local database in development');
  process.exit(1);
}
const db = createPrisma(env.DATABASE_URL);

const route = await db.safariRoute.upsert({
  where: { name: 'Sample village safari' },
  update: {},
  create: {
    name: 'Sample village safari',
    details: 'Three hours through villages and paddy fields.',
    pickupPoints: ['Town bus stand', 'Camp site gate'],
  },
});

// 00:30 UTC is 6:00 in the morning in Sri Lanka.
const today = new Date();
for (let day = 1; day <= 14; day++) {
  const startsAt = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + day, 0, 30),
  );
  const endsAt = new Date(startsAt.getTime() + 3 * 60 * 60 * 1000);
  await db.safariSlot.upsert({
    where: { routeId_startsAt: { routeId: route.id, startsAt } },
    update: {},
    create: { routeId: route.id, startsAt, endsAt, seats: 12, price: 3500 },
  });
}

for (const number of [1, 2, 3, 4]) {
  const name = `Tuk tuk ${number}`;
  await db.tukTuk.upsert({ where: { name }, update: {}, create: { name } });
}

await db.driver.upsert({
  where: { phone: '0700000000' },
  update: {},
  create: { name: 'Sample driver', phone: '0700000000' },
});

await db.campingPackage.upsert({
  where: { name: 'Sample star night' },
  update: {},
  create: {
    name: 'Sample star night',
    location: 'Sample camp site',
    included: ['Tent', 'Dinner', 'Bonfire', 'Breakfast'],
    pricePerPerson: 7500,
    minGuests: 2,
  },
});

await db.extraService.upsert({
  where: { name: 'Sample BBQ dinner' },
  update: {},
  create: { name: 'Sample BBQ dinner', price: 2500 },
});

await db.$disconnect();
console.log('Sample trips are ready');
