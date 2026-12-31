import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { toClassicScript } from '../../tools/build/classicScript';

const root = fileURLToPath(new URL('../../', import.meta.url));

const KNOWN_CARD_FIELDS = [
  'formatVersion',
  'name',
  'description',
  'version',
  'entry',
  'cover',
  'engine',
  'controls',
  'permissions',
  'webgpu',
  'unpacksFiles',
];

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(root, path), 'utf8')) as Record<string, unknown>;
}

function pngSize(path: string): [width: number, height: number] {
  const image = readFileSync(join(root, path));
  expect(image.subarray(1, 4).toString('latin1')).toBe('PNG');
  return [image.readUInt32BE(16), image.readUInt32BE(20)];
}

describe('packaging', () => {
  it('describes the same version in the game card and the package', () => {
    const card = readJson('public/trebello-game.json');
    expect(card).toMatchObject({ formatVersion: 1, entry: 'index.html', cover: 'cover.png' });
    expect(card.version).toBe(readJson('package.json').version);
  });

  it('writes in the game card only the fields that every version of the arcade understands', () => {
    const unknown = Object.keys(readJson('public/trebello-game.json')).filter((field) => !KNOWN_CARD_FIELDS.includes(field));
    expect(unknown).toEqual([]);
  });

  it('ships a light cover of 600 by 800 and a light icon of 512', () => {
    expect(pngSize('public/cover.png')).toEqual([600, 800]);
    expect(pngSize('public/icon.png')).toEqual([512, 512]);
    expect(statSync(join(root, 'public/cover.png')).size).toBeLessThan(300_000);
    expect(statSync(join(root, 'public/icon.png')).size).toBeLessThan(250_000);
  });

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
      expect(readdirSync(outDir).sort()).toEqual(['assets', 'cover.png', 'icon.png', 'index.html', 'licenses.txt', 'trebello-game.json']);
      const licenses = readFileSync(join(outDir, 'licenses.txt'), 'utf8');
      expect(licenses).toContain('three');
      expect(licenses).toContain(readFileSync(join(root, 'node_modules/three/LICENSE'), 'utf8').trim());
      const files = readdirSync(outDir, { recursive: true, encoding: 'utf8' }).map((name) => statSync(join(outDir, name)));
      expect(files.reduce((sum, file) => sum + (file.isFile() ? file.size : 0), 0)).toBeLessThan(2_000_000);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
