'use client';

import { type Language, type Texts, translateMessage, translator } from '@star-night/shared';
import { createContext, useContext } from 'react';

const LanguageContext = createContext<Language>('en');

interface LanguageProviderProps {
  value: Language;
  children: React.ReactNode;
}

export function LanguageProvider({ value, children }: LanguageProviderProps) {
  return <LanguageContext value={value}>{children}</LanguageContext>;
}
export const useLanguage = () => useContext(LanguageContext);

/** For client components: `const t = useText(layoutTexts)`, then `t('signIn')`. */
export const useText = <Key extends string>(texts: Texts<Key>) => translator(texts, useLanguage());

/** For messages from a form check or the API: `const message = useMessage()`, then `message(error.message)`. */
export function useMessage() {
  const language = useLanguage();
  return (message: string) => translateMessage(message, language);
}
