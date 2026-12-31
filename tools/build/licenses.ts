import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

export function licenses(packages: string[]): Plugin {
  return {
    name: 'licenses',
    apply: 'build',
    generateBundle() {
      const texts = packages.map((name) => {
        const text = readFileSync(new URL(`../../node_modules/${name}/LICENSE`, import.meta.url), 'utf8');
        return `${name}\n\n${text.trim()}\n`;
      });
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: texts.join('\n') });
    },
  };
}
