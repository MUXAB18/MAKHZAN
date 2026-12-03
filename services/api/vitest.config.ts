import { config } from 'dotenv';
import path from 'node:path';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Integration tests use the repo-root DATABASE_URL (tagged rows, cleaned up after each file).
config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

export default defineConfig({
  // SWC (not esbuild) so Nest's emitDecoratorMetadata-based dependency injection works in tests.
  plugins: [swc.vite()],
  esbuild: false,
  test: {
    include: ['src/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      // Test-only secret; real secrets come from the environment.
      JWT_ACCESS_SECRET: 'test-only-secret-that-is-at-least-32-chars-long',
      RATE_LIMIT_ENABLED: 'false',
      EMAIL_PROVIDER: 'none',
    },
  },
});
