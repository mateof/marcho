import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { classicScript } from './tools/build/classicScript.ts';
import { gameVersion } from './tools/build/gameVersion.ts';
import { licenses } from './tools/build/licenses.ts';

export default defineConfig({
  base: './',
  define: { GAME_VERSION: JSON.stringify(gameVersion(fileURLToPath(new URL('src', import.meta.url)))) },
  plugins: [classicScript(), licenses(['three'])],
  build: {
    target: 'es2022',
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: { output: { format: 'iife' } },
  },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 180000 },
});
