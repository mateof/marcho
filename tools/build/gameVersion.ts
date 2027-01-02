import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DECIDES_THE_RACE = ['sim', 'net', 'game'];

export function gameVersion(source: string): string {
  const hash = createHash('sha256');
  for (const folder of DECIDES_THE_RACE) {
    const files = readdirSync(join(source, folder), { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts'));
    for (const name of files.map((file) => file.replaceAll('\\', '/')).sort()) hash.update(`${folder}/${name}\n`).update(readFileSync(join(source, folder, name), 'utf8').replaceAll('\r\n', '\n'));
  }
  return hash.digest('hex').slice(0, 12);
}
