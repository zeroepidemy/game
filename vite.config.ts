import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// BASE_PATH is set by the GitHub Pages workflow (e.g. "/<repo-name>/").
// Locally it defaults to "./" so the build also works from any static folder.
const base = process.env.BASE_PATH ?? './';

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: 'node',
    // Slow full-game balance runs only with `npm run test:balance`.
    include: process.env.BALANCE ? ['tests/balance/**/*.test.ts'] : ['tests/**/*.test.ts'],
    exclude: process.env.BALANCE ? [] : ['tests/balance/**'],
    testTimeout: process.env.BALANCE ? 600000 : 60000,
  },
});
