import { randomUUID } from 'node:crypto';
import { API_PREFIX, type Permission, type Role } from '@star-night/shared';
import type { RequestHandler } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp, db } from '../../../test/app.js';
import { backgroundDone } from '../../lib/background.js';

// Notes on the answer that the access table was asked, so a forgotten check is found below.
vi.mock('./access.js', async (original) => {
  const access = await original<typeof import('./access.js')>();
  const allow = (permission: Permission): RequestHandler => {
    const check = access.allow(permission);
    return (req, res, next) => {
      res.setHeader('X-Checked', permission);
      return check(req, res, next);
    };
  };
  return { ...access, allow };
});

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
interface Layer {
  route?: { path: string; stack: { method: Method }[] };
  handle?: { stack?: Layer[] };
}

/** Every route of the app, also those that are added later. */
const routesIn = (layers: Layer[] = []): { method: Method; path: string }[] =>
  layers.flatMap(({ route, handle }) =>
    route
      ? [...new Set(route.stack.map(({ method }) => method))].map((method) => ({
          method,
          path: route.path,
        }))
      : routesIn(handle?.stack),
  );

const app = buildApp();
const routes = routesIn((app.router as unknown as { stack: Layer[] }).stack);
const adminRoutes = routes.filter(({ path }) => path.startsWith('/admin'));
const ownRoutes = routes.filter(({ path }) => path.startsWith('/me/'));

const register = async (role: Role) => {
  const browser = request.agent(app);
  const email = `${randomUUID()}@example.com`;
  const { body } = await browser
    .post(`${API_PREFIX}/auth/register`)
    .send({ name: role, email, password: 'Night-sky-42' })
    .expect(201);
  await db.user.update({ where: { id: body.user.id }, data: { role } });
  return browser;
};
const call = (browser: Pick<request.Agent, Method>, { method, path }: (typeof routes)[number]) =>
  browser[method](API_PREFIX + path.replace(/:\w+/g, () => randomUUID()));

let customer: request.Agent;
let staff: request.Agent;
beforeAll(async () => {
  customer = await register('CUSTOMER');
  staff = await register('STAFF');
});
afterAll(async () => {
  // Signing up sends an email in the background.
  await backgroundDone();
  await db.$disconnect();
});

it('finds the routes', () => {
  expect(adminRoutes).toContainEqual({ method: 'get', path: '/admin/customers' });
  expect(ownRoutes).toContainEqual({ method: 'post', path: '/me/verify-email' });
});

describe.each(adminRoutes)('$method $path', (route) => {
  it('is closed to visitors and customers', async () => {
    await call(request(app), route).expect(401);
    await call(customer, route).expect(403);
  });

  it('asks the access table', async () => {
    const res = await call(staff, route);
    expect(res.headers['x-checked'], 'Add allow(...) to this route').toBeTruthy();
  });
});

it.each(ownRoutes)('$method $path needs an account', async (route) => {
  await call(request(app), route).expect(401);
});
