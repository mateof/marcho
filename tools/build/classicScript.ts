import type { Plugin } from 'vite';

const MODULE_SCRIPT = /<script type="module"(?: crossorigin)? src=/g;
const STYLESHEET = /<link rel="stylesheet" crossorigin href=/g;

export function toClassicScript(html: string): string {
  return html.replace(MODULE_SCRIPT, '<script defer src=').replace(STYLESHEET, '<link rel="stylesheet" href=');
}

export function classicScript(): Plugin {
  return {
    name: 'classic-script',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: { order: 'post', handler: toClassicScript },
  };
}
