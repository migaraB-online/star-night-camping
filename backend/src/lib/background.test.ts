import { setTimeout as wait } from 'node:timers/promises';
import request from 'supertest';
import { afterAll, beforeEach, expect, it, vi } from 'vitest';
import { buildApp, db } from '../../test/app.js';
import { backgroundDone, inBackground } from './background.js';

const person = {
  name: 'Test Person',
  email: 'background@example.com',
  password: 'Night-sky-42',
};
const deletePerson = () => db.user.deleteMany({ where: { email: person.email } });

beforeEach(deletePerson);
afterAll(async () => {
  await deletePerson();
  await db.$disconnect();
});

it('waits for all work, also when some fails or starts later', async () => {
  const done: string[] = [];
  const onError = vi.fn();
  const error = new Error('offline');
  inBackground(
    wait(20).then(() => {
      done.push('first');
      inBackground(
        wait(20).then(() => done.push('second')),
        onError,
      );
    }),
    onError,
  );
  inBackground(Promise.reject(error), onError);
  await backgroundDone();
  expect(done).toEqual(['first', 'second']);
  expect(onError.mock.calls).toEqual([[error]]);
});

it('has nothing to wait for when all work is done', async () => {
  await expect(backgroundDone()).resolves.toBeUndefined();
});

it('waits for the emails with a link that are sent after the answer', async () => {
  const sent: string[] = [];
  const app = buildApp({
    sendEmail: async ({ subject }) => {
      await wait(100);
      sent.push(subject);
    },
  });
  await request(app).post('/api/v1/auth/register').send(person).expect(201);
  await backgroundDone();
  expect(sent).toEqual(['Confirm your email']);

  await request(app).post('/api/v1/auth/forgot-password').send({ email: person.email }).expect(200);
  await backgroundDone();
  expect(sent).toEqual(['Confirm your email', 'Reset your password']);
});
