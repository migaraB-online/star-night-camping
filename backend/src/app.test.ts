import express from 'express';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import { paginationQuerySchema } from '@star-night/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp, logger, origin } from '../test/app.js';
import { parseRequest } from './lib/parse-request.js';
import { errorHandler } from './middleware/error-handler.js';

describe('health', () => {
  it('reports that the process is running', async () => {
    const res = await request(buildApp()).get('/api/v1/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('reports ready when the database answers', async () => {
    const res = await request(buildApp()).get('/api/v1/health/ready').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('returns 503 without leaking the reason when the database is down', async () => {
    const app = buildApp({
      checkDatabase: async () => {
        throw new Error('secret connection string');
      },
    });
    const res = await request(app).get('/api/v1/health/ready').expect(503);
    expect(res.body).toEqual({ status: 'unavailable', database: 'down' });
  });
});

describe('errors', () => {
  it('uses the shared error format for unknown routes', async () => {
    const res = await request(buildApp()).get('/api/v1/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects broken JSON as a client error', async () => {
    const res = await request(buildApp())
      .post('/api/v1/nope')
      .type('application/json')
      .send('{broken')
      .expect(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('hides internal errors and lists validation problems', async () => {
    const app = express();
    app.use(pinoHttp({ logger }));
    app.get('/crash', () => {
      throw new Error('secret detail');
    });
    app.get('/list', (req, res) => {
      res.json(parseRequest(paginationQuerySchema, req.query));
    });
    app.use(errorHandler);

    const crash = await request(app).get('/crash').expect(500);
    expect(crash.body.error.code).toBe('INTERNAL_ERROR');
    expect(crash.text).not.toContain('secret detail');

    const invalid = await request(app).get('/list?limit=999').expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    expect(invalid.body.error.details[0].path).toBe('limit');
  });
});

describe('request log', () => {
  it('leaves out query strings and cookies', async () => {
    const lines: string[] = [];
    const app = buildApp({
      logger: pino({ level: 'info' }, { write: (line: string) => lines.push(line) }),
    });
    await request(app)
      .get('/api/v1/nope?token=secret-token')
      .set('Cookie', 'snc_access=secret-cookie');

    const log = lines.join('');
    expect(log).toContain('/api/v1/nope');
    expect(log).not.toContain('secret');
  });
});

describe('request limit', () => {
  it('stops one address, but not the health check', async () => {
    const app = buildApp({ requestLimit: 2 });
    await request(app).get('/api/v1/nope').expect(404);
    await request(app).get('/api/v1/me').expect(200);
    const res = await request(app).get('/api/v1/me').expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    await request(app).get('/api/v1/health/ready').expect(429);
    await request(app).get('/api/v1/health').expect(200);
  });

  it('counts every visitor behind the proxy on their own', async () => {
    const env = { NODE_ENV: 'production' as const, WEB_ORIGINS: [origin] };
    const app = buildApp({ env, requestLimit: 1 });
    const ask = (ip: string) => request(app).get('/api/v1/me').set('X-Forwarded-For', ip);
    await ask('203.0.113.1').expect(200);
    await ask('203.0.113.1').expect(429);
    await ask('203.0.113.2').expect(200);
  });
});

it('does not let anyone keep a copy of an answer', async () => {
  const session = await request(buildApp()).get('/api/v1/me').expect(200);
  expect(session.headers['cache-control']).toBe('no-store');
  const missing = await request(buildApp()).get('/api/v1/nope').expect(404);
  expect(missing.headers['cache-control']).toBe('no-store');
  const broken = await request(buildApp())
    .post('/api/v1/me')
    .type('application/json')
    .send('{broken')
    .expect(400);
  expect(broken.headers['cache-control']).toBe('no-store');
});

describe('cors', () => {
  it('only allows the configured websites', async () => {
    const allowed = await request(buildApp()).get('/api/v1/health').set('Origin', origin);
    expect(allowed.headers['access-control-allow-origin']).toBe(origin);

    const blocked = await request(buildApp())
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});
