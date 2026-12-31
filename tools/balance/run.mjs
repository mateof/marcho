import { spawn } from 'node:child_process';
import { runnerImport } from 'vite';

const DIFFICULTIES = ['easy', 'normal', 'hard'];
const [seeds = '10000', ...names] = process.argv.slice(2);
const difficulty = names.find((name) => DIFFICULTIES.includes(name));
const map = names.find((name) => name !== difficulty) ?? 'porto';

if (difficulty) {
  await runnerImport('./tools/balance/balance.ts', { configFile: false, logLevel: 'error' });
} else {
  const runs = DIFFICULTIES.map(
    (each) =>
      new Promise((resolve) => {
        const child = spawn(process.execPath, [import.meta.filename, seeds, each, map], { stdio: ['ignore', 'pipe', 'inherit'] });
        let output = '';
        child.stdout.on('data', (chunk) => (output += chunk));
        child.on('close', (code) => {
          process.stdout.write(output);
          resolve(code);
        });
      }),
  );
  process.exitCode = (await Promise.all(runs)).some((code) => code !== 0) ? 1 : 0;
}
