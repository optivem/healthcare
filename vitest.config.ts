// Unit tests of the pure logic (tests/unit/**/*.test.ts), with the same `@/` alias as the app. Playwright runs tests/**/*.spec.ts.
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(viteConfig, defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'tests/**/*.spec.ts'],
    environment: 'node',
  },
}));
