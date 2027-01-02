import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const SOURCE = join(import.meta.dirname, '../../src');
const FOLDERS = ['game', 'input', 'render', 'shell', 'ui', 'audio', 'net'];
const FIRST_SEAT = [
  /\b(players|places|gulls|entrants|actors|visits|names|seats|standings|bodies\(\)|messes)\[0\]/,
  /\b(players|places|gulls): \[/,
  /\b(PLAYER|OWN|ME|OWN_SEAT) = 0\b/,
  /\b(event\.(player|by)|target|victim|seat|player|by) [=!]== 0\b/,
  /\bisInked\([^)]*, 0\)|\bisHunting\([^)]*, 0\)/,
];

it('never takes for granted that the first seat is the own one', () => {
  const files = FOLDERS.flatMap((folder) => readdirSync(join(SOURCE, folder), { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts')).map((name) => join(folder, name)));
  const found = files.flatMap((name) =>
    readFileSync(join(SOURCE, name), 'utf8')
      .split('\n')
      .filter((line) => FIRST_SEAT.some((pattern) => pattern.test(line)))
      .map((line) => `${name}: ${line.trim()}`),
  );
  expect(found).toEqual([]);
});
