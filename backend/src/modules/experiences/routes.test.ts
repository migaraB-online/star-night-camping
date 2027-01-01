import { safariListSchema } from '@star-night/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../test/app.js';

const clear = async () => {
  await db.safariSlot.deleteMany();
  await db.safariRoute.deleteMany();
};
beforeEach(clear);
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

describe('GET /api/v1/safaris', () => {
  it('shows safaris to a visitor who is not signed in', async () => {
    await db.safariRoute.create({
      data: {
        name: 'Test route',
        details: 'Lagoon',
        pickupPoints: ['Beach'],
        slots: {
          create: {
            startsAt: new Date('2099-01-01T03:00:00Z'),
            endsAt: new Date('2099-01-01T05:00:00Z'),
            seats: 12,
            price: 4000,
          },
        },
      },
    });

    const res = await request(buildApp()).get('/api/v1/safaris').expect(200);

    const { routes } = safariListSchema.parse(res.body);
    expect(routes[0]?.slots[0]).toMatchObject({ price: 4000, seatsLeft: 12 });
  });
});
