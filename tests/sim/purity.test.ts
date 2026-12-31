import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const FOLDER = join(import.meta.dirname, '../../src/sim');
const files = readdirSync(FOLDER, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts'));
const EXACT_IN_EVERY_BROWSER = ['abs', 'ceil', 'floor', 'imul', 'max', 'min', 'round', 'sign', 'sqrt'];

it('keeps chance, clocks and drawing out of the simulation', () => {
  expect(files.length).toBeGreaterThan(30);
  files.forEach((name) => {
    const code = readFileSync(join(FOLDER, name), 'utf8');
    expect(code, name).not.toMatch(/Date\.|performance\.|from 'three|document\.|window\.|\/render\/|\/ui\//);
  });
});

it('uses only the arithmetic that every browser rounds the same way', () => {
  files.forEach((name) => {
    const code = readFileSync(join(FOLDER, name), 'utf8');
    const used = Array.from(code.matchAll(/Math\.(\w+)/g), ([, method]) => method);
    expect(used.filter((method) => !EXACT_IN_EVERY_BROWSER.includes(method)), name).toEqual([]);
    expect(code, name).not.toContain('**');
  });
});
