import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { hookTimeout: 180_000, testTimeout: 20_000 }, // the first run downloads MongoDB
});
