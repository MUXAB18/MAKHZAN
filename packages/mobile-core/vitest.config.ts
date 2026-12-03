import { defineConfig } from 'vitest/config';

// Pure-logic tests (session storage, routing rules). Screens are verified by typecheck, a Metro
// bundle (`pnpm export:check`) and the manual steps in docs/DEVELOPMENT-GUIDE.md.
export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
});
