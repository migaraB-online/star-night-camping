import { type Texts, toLanguage, translator } from '@star-night/shared';
import { cookies } from 'next/headers';
import { languageCookie } from '@/lib/language-cookie';

/** The language this visitor chose, or English. */
export const getLanguage = async () => toLanguage((await cookies()).get(languageCookie)?.value);

/** For server components: `const t = await getText(layoutTexts)`, then `t('signIn')`. */
export const getText = async <Key extends string>(texts: Texts<Key>) =>
  translator(texts, await getLanguage());
