import { z } from 'zod';

export const languageSchema = z.enum(['en', 'si']);
export type Language = z.infer<typeof languageSchema>;

/** English for anything we do not know, such as an old cookie. */
export const toLanguage = (value: unknown): Language => languageSchema.catch('en').parse(value);

export interface Texts<Key extends string = string> {
  en: Record<Key, string>;
  si: Partial<Record<Key, string>>;
}

/**
 * The texts of one part of the website. English comes first and must be complete. Sinhala may miss
 * some, and then people see the English one.
 */
export const defineTexts = <Key extends string>(
  en: Record<Key, string>,
  si: Partial<Record<NoInfer<Key>, string>>,
): Texts<Key> => ({ en, si });

export type Values = Record<string, string | number>;
export type Translate<Key extends string> = (key: Key, values?: Values) => string;

/** Returns a function that gives a text in this language and fills in parts such as `{name}`. */
export const translator =
  <Key extends string>(texts: Texts<Key>, language: Language): Translate<Key> =>
  (key, values = {}) =>
    (texts[language][key] || texts.en[key]).replace(/\{(\w+)\}/g, (part, name: string) =>
      String(values[name] ?? part),
    );
