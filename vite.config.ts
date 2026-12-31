import { defineConfig } from 'vitest/config';
import { classicScript } from './tools/build/classicScript.ts';
import { licenses } from './tools/build/licenses.ts';

export default defineConfig({
  base: './',
  plugins: [classicScript(), licenses(['three'])],
  build: {
    target: 'es2022',
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: { output: { format: 'iife' } },
  },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 180000 },
});
