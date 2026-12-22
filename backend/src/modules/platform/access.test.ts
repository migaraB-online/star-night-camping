import { ACCESS_MATRIX, type Permission, type Role } from '@star-night/shared';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../test/app.js';
import { errorHandler } from '../../middleware/error-handler.js';
import { allow, ownOnly } from './access.js';

afterAll(() => db.$disconnect());

const appFor = (permission: Permission, role?: Role) => {
  const app = express();
  app.use((req, _res, next) => {
    if (role)
      req.user = { id: 'me', name: 'Me', email: 'me@example.com', role, emailVerified: true };
    next();
  });
  app.get('/allow', allow(permission), (_req, res) => {
    res.json({});
  });
  app.get('/own', (req, res) => {
    res.json(ownOnly(req, permission));
  });
  app.use(errorHandler);
  return app;
};

describe('access table', () => {
  const permissions = Object.keys(ACCESS_MATRIX) as Permission[];

  it.each(permissions)('%s is enforced for every role', async (permission) => {
    await request(appFor(permission)).get('/allow').expect(401);
    await request(appFor(permission)).get('/own').expect(401);

    for (const role of ['CUSTOMER', 'STAFF', 'OWNER'] as const) {
      const scope = ACCESS_MATRIX[permission][role];
      const app = appFor(permission, role);
      const status = scope === 'none' ? 403 : 200;
      await request(app).get('/allow').expect(status);
      const own = await request(app).get('/own').expect(status);
      if (scope !== 'none') expect(own.body).toEqual(scope === 'own' ? { userId: 'me' } : {});
    }
  });
});

describe('/admin', () => {
  const app = buildApp();
  const person = { name: 'Test', email: 'role@example.com', password: 'Night-sky-42' };
  beforeEach(() => db.user.deleteMany({ where: { email: person.email } }));

  it('is closed to visitors and customers, and a role change works at once', async () => {
    await request(app).get('/api/v1/admin/anything').expect(401);

    const browser = request.agent(app);
    await browser.post('/api/v1/auth/register').send(person).expect(201);
    await browser.get('/api/v1/admin/anything').expect(403);

    // Past the guard there is no such page yet, so it answers 404.
    await db.user.update({ where: { email: person.email }, data: { role: 'STAFF' } });
    await browser.get('/api/v1/admin/anything').expect(404);
  });
});
