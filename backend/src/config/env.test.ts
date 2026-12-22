import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  WEB_ORIGINS: 'http://localhost:23000, https://www.example.com',
};

describe('loadEnv', () => {
  it('applies defaults and splits the allowed origins', () => {
    expect(loadEnv(valid)).toMatchObject({
      PORT: 24000,
      WEB_ORIGINS: ['http://localhost:23000', 'https://www.example.com'],
    });
  });

  it('names the missing variable', () => {
    expect(() => loadEnv({ WEB_ORIGINS: valid.WEB_ORIGINS })).toThrow(/DATABASE_URL/);
  });
});
