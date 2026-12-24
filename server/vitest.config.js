import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './tests/globalSetup.js', // downloads MongoDB on the first run
    hookTimeout: 180_000,
    testTimeout: 20_000,
  },
});
