/** Finds text anywhere in a field, in capital or small letters. "_" and "%" are normal letters here. */
export const contains = (text: string) => ({
  contains: text.replace(/[\\%_]/g, '\\$&'),
  mode: 'insensitive' as const,
});
