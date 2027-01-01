import { describe, expect, it } from 'vitest';
import { defineTexts, toLanguage, translator } from './index.js';

const texts = defineTexts(
  {
    hello: 'Hello {name}',
    nights: '{count} nights, {count} mornings',
    later: 'Later',
    empty: 'Yes',
  },
  { hello: 'ආයුබෝවන් {name}', empty: '' },
);

describe('language', () => {
  it.each([
    ['si', 'si'],
    ['en', 'en'],
    ['ta', 'en'],
    [undefined, 'en'],
  ])('reads %s as %s', (value, language) => {
    expect(toLanguage(value)).toBe(language);
  });

  it('gives the text in the chosen language', () => {
    expect(translator(texts, 'en')('hello', { name: 'Nimal' })).toBe('Hello Nimal');
    expect(translator(texts, 'si')('hello', { name: 'Nimal' })).toBe('ආයුබෝවන් Nimal');
  });

  it('falls back to English when Sinhala is missing or empty', () => {
    const t = translator(texts, 'si');
    expect(t('later')).toBe('Later');
    expect(t('empty')).toBe('Yes');
  });

  it('fills in every part, also with 0, and leaves unknown ones', () => {
    const t = translator(texts, 'en');
    expect(t('nights', { count: 0 })).toBe('0 nights, 0 mornings');
    expect(t('hello')).toBe('Hello {name}');
    // "$&" means something in a replacement, but not in a name.
    expect(t('hello', { name: '$&' })).toBe('Hello $&');
  });
});
