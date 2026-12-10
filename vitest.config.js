import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
    NODE_ENV: 'test',
    SESSION_SECRET: 'test-session-secret'
    },
    globalSetup: ['./tests/global-setup.js'],
    setupFiles: ['./tests/setup.js'],
    fileParallelism: false,
    hookTimeout: 120_000
  }
});
