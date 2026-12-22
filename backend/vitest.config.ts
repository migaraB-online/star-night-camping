import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    globalSetup: ['test/database.ts'],
    // The files share one database, so they take turns.
    fileParallelism: false,
  },
});
