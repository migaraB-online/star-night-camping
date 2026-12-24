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

  it('drops a trailing slash or path from an allowed origin', () => {
    const env = loadEnv({
      ...valid,
      WEB_ORIGINS: 'http://localhost:23000/,https://Example.com/shop',
    });
    expect(env.WEB_ORIGINS).toEqual(['http://localhost:23000', 'https://example.com']);
  });

  it('names the missing variable', () => {
    expect(() => loadEnv({ WEB_ORIGINS: valid.WEB_ORIGINS })).toThrow(/DATABASE_URL/);
  });

  it('needs a sender only when real emails are sent', () => {
    expect(loadEnv({ ...valid, RESEND_API_KEY: '' }).RESEND_API_KEY).toBeUndefined();
    const withKey = { ...valid, RESEND_API_KEY: 'key' };
    expect(() => loadEnv(withKey)).toThrow(/EMAIL_FROM/);
    expect(loadEnv({ ...withKey, EMAIL_FROM: 'Camp <hi@example.com>' }).RESEND_API_KEY).toBe('key');
  });

  it.each(['@', 'Camp', 'hi@', 'Camp <@>', 'Camp <hi@example.com', 'Camp hi@example.com'])(
    'refuses a sender that can never work: %s',
    (EMAIL_FROM) => {
      expect(() => loadEnv({ ...valid, RESEND_API_KEY: 'key', EMAIL_FROM })).toThrow(/EMAIL_FROM/);
    },
  );

  it.each(['hi@example.com', '<hi@example.com>', 'Star Night Camping <onboarding@resend.dev>'])(
    'accepts a sender with or without a name: %s',
    (EMAIL_FROM) => {
      expect(loadEnv({ ...valid, RESEND_API_KEY: 'key', EMAIL_FROM }).EMAIL_FROM).toBe(EMAIL_FROM);
    },
  );

  it('checks the Cloudinary address and never repeats it in the error', () => {
    expect(loadEnv({ ...valid, CLOUDINARY_URL: '' }).CLOUDINARY_URL).toBeUndefined();
    const CLOUDINARY_URL = 'cloudinary://123:abc_D-e@camp';
    expect(loadEnv({ ...valid, CLOUDINARY_URL }).CLOUDINARY_URL).toBe(CLOUDINARY_URL);
    const wrong = () => loadEnv({ ...valid, CLOUDINARY_URL: '123:my-secret' });
    expect(wrong).toThrow(/CLOUDINARY_URL/);
    expect(wrong).not.toThrow(/my-secret/);
  });
});
