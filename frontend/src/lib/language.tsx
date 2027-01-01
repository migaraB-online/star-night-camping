'use client';

import { type Language, type Texts, translator } from '@star-night/shared';
import { createContext, useContext } from 'react';

const LanguageContext = createContext<Language>('en');

export const LanguageProvider = LanguageContext.Provider;
export const useLanguage = () => useContext(LanguageContext);

/** For client components: `const t = useText(layoutTexts)`, then `t('signIn')`. */
export const useText = <Key extends string>(texts: Texts<Key>) => translator(texts, useLanguage());
