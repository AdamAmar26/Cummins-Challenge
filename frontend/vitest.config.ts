import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
const dirname = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));
const isCI = process.env.CI === 'true';

// In CI, skip Storybook workspace to avoid path resolution bugs (pathe/normalizeWindowsPath).
// Run storybook tests locally with: npm test
const workspaceConfig = isCI
  ? undefined
  : [{
      extends: true,
      root: dirname,
      plugins: [
        storybookTest({
          configDir: path.join(dirname, '.storybook'),
        }),
      ],
      test: {
        name: 'storybook',
        browser: {
          enabled: true,
          headless: true,
          provider: 'playwright',
          instances: [{ browser: 'chromium' }],
        },
        setupFiles: [path.join(dirname, '.storybook/vitest.setup.ts')],
      },
    }];

// More info at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon
export default defineConfig({
  root: dirname,
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: [path.join(dirname, 'src/test/setup.ts')],
    css: true,
    ...(workspaceConfig ? { workspace: workspaceConfig } : {}),
  },
});