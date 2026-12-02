import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative links, so the build works under https://<you>.github.io/<repository>/ whatever the repository is called.
  base: './',
  test: {
    // Unit tests only. The UI tests in e2e/ run with Playwright (pnpm test:ui).
    include: ['src/**/*.test.ts'],
  },
});
