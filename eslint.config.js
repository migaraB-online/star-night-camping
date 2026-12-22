import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// The frontend has its own config with the Next.js rules.
export default tseslint.config(
  { ignores: ['**/dist/**', '**/generated/**', 'frontend/**', 'docs/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
);
