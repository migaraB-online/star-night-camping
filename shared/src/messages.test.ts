import { describe, expect, it } from 'vitest';
import {
  checkGuestCodeSchema,
  forgotPasswordSchema,
  phoneSchema,
  registerSchema,
  sendBookingLinkSchema,
  signInSchema,
  translateMessage,
} from './index.js';

describe('messages', () => {
  it('stay the same in English', () => {
    expect(translateMessage('Add a letter', 'en')).toBe('Add a letter');
  });

  it('are in Sinhala, with the numbers filled in', () => {
    expect(translateMessage('Add a letter', 'si')).toBe('අකුරක් එක් කරන්න');
    expect(translateMessage('Too many attempts. Please try again in 40 seconds.', 'si')).toBe(
      'උත්සාහයන් වැඩියි. තත්පර 40කින් නැවත උත්සාහ කරන්න.',
    );
  });

  it('stay in English when there is no Sinhala yet', () => {
    expect(translateMessage('Only 3 left', 'si')).toBe('Only 3 left');
    expect(translateMessage('constructor', 'si')).toBe('constructor');
  });

  it.each([
    'We already sent a few codes. Please check your spam folder, or try again in 15 minutes.',
    'This code is not correct. Please check the email.',
    'This code does not work any more. Please ask for a new one.',
    'Please confirm your email again with a new code.',
  ])('have Sinhala for the email code: %s', (message) => {
    expect(translateMessage(message, 'si')).toMatch(/[\u0D80-\u0DFF]/);
  });

  it('have Sinhala for everything the customer forms can say', () => {
    const long = 'a'.repeat(200);
    const results = [
      registerSchema.safeParse({ name: '', email: 'x', password: '' }),
      registerSchema.safeParse({ name: long, email: 'a@example.com', password: long }),
      signInSchema.safeParse({ email: '', password: '' }),
      forgotPasswordSchema.safeParse({ email: 'x' }),
      phoneSchema.safeParse('12'),
      checkGuestCodeSchema.safeParse({ email: 'a@example.com', code: '12' }),
      sendBookingLinkSchema.safeParse({ reference: '', email: 'a@example.com' }),
    ];
    const messages = results.flatMap(({ error }) => error?.issues.map((i) => i.message) ?? []);
    expect(messages.length).toBeGreaterThan(10);
    for (const message of messages) {
      expect(translateMessage(message, 'si'), message).toMatch(/[\u0D80-\u0DFF]/);
    }
  });
});
