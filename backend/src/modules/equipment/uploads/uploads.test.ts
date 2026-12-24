import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { MAX_UPLOAD_BYTES, SLIP_TYPES } from '@star-night/shared';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db } from '../../../../test/app.js';
import { errorHandler } from '../../../middleware/error-handler.js';
import { createFileStorage } from './file-storage.js';
import { receivedFile, receiveFile } from './receive-file.js';

const jpg = Buffer.from('ffd8ffe000104a464946', 'hex');
const png = Buffer.from('89504e470d0a1a0a0000', 'hex');
const webp = Buffer.from('RIFF0000WEBPVP8 ');
const pdf = Buffer.from('%PDF-1.7 slip');

// Stands in for Cloudinary, so the tests never send anything out.
let answer: { status: number; body: object } = { status: 200, body: {} };
let received: { path?: string; form: FormData }[] = [];
const cloudinary = createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = { 'content-type': req.headers['content-type'] ?? '' };
  const form = await new Response(Buffer.concat(chunks), { headers }).formData();
  received.push({ path: req.url, form });
  res.writeHead(answer.status).end(JSON.stringify(answer.body));
});
let url = '';
const storage = () => createFileStorage({ CLOUDINARY_URL: 'cloudinary://key1:secret1@camp' }, url);

const person = { name: 'Test', email: 'upload@example.com', password: 'Night-sky-42' };
const clear = () => db.user.deleteMany({ where: { email: person.email } });

beforeAll(async () => {
  await new Promise<void>((resolve) => cloudinary.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(cloudinary.address() as AddressInfo).port}`;
});
beforeEach(async () => {
  received = [];
  answer = { status: 200, body: { format: 'jpg' } };
  await clear();
});
afterAll(async () => {
  cloudinary.close();
  await clear();
  await db.$disconnect();
});

/** What Cloudinary works out on its side to check that a request is ours. */
const expectedSignature = (params: Record<string, string>) => {
  const text = Object.entries(params)
    .filter(([name]) => name !== 'signature' && name !== 'api_key')
    .map(([name, value]) => `${name}=${value}`)
    .sort()
    .join('&');
  return createHash('sha1').update(`${text}secret1`).digest('hex');
};

const fieldsOf = (form?: FormData) =>
  Object.fromEntries(
    [...(form ?? [])].filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );

describe('uploading a photo', () => {
  const path = '/api/v1/admin/uploads/photos';
  const signIn = async (role: 'CUSTOMER' | 'STAFF' | 'OWNER', files = storage()) => {
    const browser = request.agent(buildApp({ files }));
    await browser.post('/api/v1/auth/register').send(person).expect(201);
    await db.user.update({ where: { email: person.email }, data: { role } });
    return browser;
  };

  it('is closed to visitors and customers', async () => {
    await request(buildApp({ files: storage() }))
      .post(path)
      .type('image/jpeg')
      .send(jpg)
      .expect(401);
    const browser = await signIn('CUSTOMER');
    await browser.post(path).type('image/jpeg').send(jpg).expect(403);
    expect(received).toHaveLength(0);
  });

  it.each([
    ['STAFF', 'JPG', jpg],
    ['STAFF', 'PNG', png],
    ['OWNER', 'WebP', webp],
  ] as const)('lets %s upload a %s', async (role, _name, data) => {
    const browser = await signIn(role);
    const { body } = await browser.post(path).type('image/jpeg').send(data).expect(201);
    expect(body.fileId).toMatch(/^photos\/[\w-]{36}$/);
    expect(body.url).toContain(`https://res.cloudinary.com/camp/image/upload/`);
    expect(body.url).toContain(body.fileId);

    expect(received[0]?.path).toBe('/v1_1/camp/image/upload');
    const fields = fieldsOf(received[0]?.form);
    expect(fields).toMatchObject({ public_id: body.fileId, type: 'upload', api_key: 'key1' });
    expect(fields.signature).toBe(expectedSignature(fields));
    const sent = received[0]?.form.get('file') as File;
    expect(Buffer.from(await sent.arrayBuffer())).toEqual(data);
  });

  it.each([
    ['a PDF', pdf],
    ['a renamed file', Buffer.from('MZ this is a program')],
    ['an SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['an empty file', Buffer.alloc(0)],
  ])('refuses %s, even when it says it is a JPG', async (_name, data) => {
    const browser = await signIn('STAFF');
    const { body } = await browser.post(path).type('image/jpeg').send(data).expect(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(received).toHaveLength(0);
  });

  it('accepts exactly 5 MB and nothing more', async () => {
    const browser = await signIn('STAFF');
    const file = (size: number) => Buffer.concat([jpg, Buffer.alloc(size - jpg.length)]);
    await browser.post(path).type('image/jpeg').send(file(MAX_UPLOAD_BYTES)).expect(201);
    const { body } = await browser
      .post(path)
      .type('image/jpeg')
      .send(file(MAX_UPLOAD_BYTES + 1))
      .expect(400);
    expect(body.error.message).toBe('The file can be up to 5 MB');
    expect(received).toHaveLength(1);
  });

  it('asks for another file when Cloudinary cannot open it', async () => {
    answer = { status: 400, body: { error: { message: 'Invalid image file' } } };
    const browser = await signIn('STAFF');
    const { body } = await browser.post(path).type('image/jpeg').send(jpg).expect(400);
    expect(body.error.message).toContain('could not be opened');
  });

  it.each([
    ['Cloudinary refuses our key', () => storage()],
    ['there is no key', () => createFileStorage({})],
  ])('hides the reason when %s', async (_name, files) => {
    answer = { status: 401, body: { error: { message: 'Invalid key1' } } };
    const browser = await signIn('STAFF', files());
    const { body } = await browser.post(path).type('image/jpeg').send(jpg).expect(500);
    expect(JSON.stringify(body)).not.toMatch(/key1|cloudinary/i);
  });
});

describe('payment slips', () => {
  it('are stored privately', async () => {
    answer = { status: 200, body: { format: 'pdf' } };
    expect(await storage().saveSlip(pdf)).toMatch(/^slips\/[\w-]{36}\.pdf$/);
    const fields = fieldsOf(received[0]?.form);
    expect(fields.type).toBe('authenticated');
    expect(fields.signature).toBe(expectedSignature(fields));
  });

  it('open with a signed link that ends after 5 minutes', () => {
    const link = new URL(storage().slipLink('slips/abc-1.pdf'));
    expect(link.pathname).toBe('/v1_1/camp/image/download');
    const query = Object.fromEntries(link.searchParams);
    expect(query).toMatchObject({ public_id: 'slips/abc-1', format: 'pdf', type: 'authenticated' });
    expect(Number(query.expires_at) - Number(query.timestamp)).toBe(300);
    expect(query.signature).toBe(expectedSignature(query));
    expect(link.href).not.toContain('secret1');
  });

  it('never makes a slip link for another file', () => {
    expect(() => storage().slipLink('photos/abc.jpg')).toThrow();
    expect(() => storage().slipLink('slips/../photos/abc.jpg')).toThrow();
  });

  it('can be a JPG, PNG or PDF, but not a WebP', async () => {
    const app = express();
    app.post('/', receiveFile, (req, res) => {
      res.json({ size: receivedFile(req, SLIP_TYPES).length });
    });
    app.use(errorHandler);
    const send = (data: Buffer) =>
      request(app).post('/').type('application/octet-stream').send(data);
    for (const data of [jpg, png, pdf]) await send(data).expect(200, { size: data.length });
    const { body } = await send(webp).expect(400);
    expect(body.error.message).toContain('JPG, PNG, PDF');
  });
});
