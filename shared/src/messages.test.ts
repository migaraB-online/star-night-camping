import { describe, expect, it } from 'vitest';
import {
  forgotPasswordSchema,
  phoneSchema,
  registerSchema,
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

  it('have Sinhala for everything the customer forms can say', () => {
    const long = 'a'.repeat(200);
    const results = [
      registerSchema.safeParse({ name: '', email: 'x', password: '' }),
      registerSchema.safeParse({ name: long, email: 'a@example.com', password: long }),
      signInSchema.safeParse({ email: '', password: '' }),
      forgotPasswordSchema.safeParse({ email: 'x' }),
      phoneSchema.safeParse('12'),
    ];
    const messages = results.flatMap(({ error }) => error?.issues.map((i) => i.message) ?? []);
    expect(messages.length).toBeGreaterThan(10);
    for (const message of messages) {
      expect(translateMessage(message, 'si'), message).toMatch(/[\u0D80-\u0DFF]/);
    }
  });
});
