import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { toClassicScript } from '../../tools/build/classicScript';

const root = fileURLToPath(new URL('../../', import.meta.url));

describe('packaging', () => {
  it('loads as a classic script, which also works from an isolated origin', () => {
    const html = toClassicScript(
      '<script type="module" crossorigin src="./assets/a.js"></script><link rel="stylesheet" crossorigin href="./assets/a.css">',
    );
    expect(html).toBe('<script defer src="./assets/a.js"></script><link rel="stylesheet" href="./assets/a.css">');
  });

  it('builds a page with relative paths and leaves the development tools out', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'marcho-'));
    try {
      await build({ root, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
      const html = readFileSync(join(outDir, 'index.html'), 'utf8');
      expect(html).toMatch(/<script defer src="\.\/assets\/[^"]+\.js">/);
      expect(html).not.toContain('type="module"');
      expect(readdirSync(outDir).sort()).toEqual(['assets', 'index.html']);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
