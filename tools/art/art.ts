import { readFileSync, writeFileSync } from 'node:fs';
import { lookOfEveryPiece } from './pieces';

const [, , order, file] = process.argv;
if (!file || (order !== 'save' && order !== 'compare')) throw new Error('Use: npm run art save <file> or npm run art compare <file>');

const pieces = lookOfEveryPiece();
const names = Object.keys(pieces);

if (order === 'save') {
  writeFileSync(file, `${JSON.stringify(pieces, null, 2)}\n`);
  console.log(`${names.length} pieces saved`);
} else {
  const saved: Record<string, string> = JSON.parse(readFileSync(file, 'utf8'));
  const changes = {
    different: names.filter((name) => name in saved && saved[name] !== pieces[name]),
    missing: Object.keys(saved).filter((name) => !(name in pieces)),
    new: names.filter((name) => !(name in saved)),
  };
  for (const [change, found] of Object.entries(changes)) for (const name of found) console.log(`${change}: ${name}`);
  console.log([`${names.length} pieces`, ...Object.entries(changes).map(([change, found]) => `${found.length} ${change}`)].join(', '));
  process.exitCode = Object.values(changes).some((found) => found.length > 0) ? 1 : 0;
}
