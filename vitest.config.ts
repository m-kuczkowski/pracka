import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve('src'), 'server-only': path.resolve('tests/server-only.ts') },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    env: { DEMO_MODE: 'true', APP_BASE_URL: 'http://127.0.0.1:3000' },
  },
});
