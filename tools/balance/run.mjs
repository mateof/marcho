import { spawn } from 'node:child_process';
import { runnerImport } from 'vite';

const [seeds = '10000', difficulty] = process.argv.slice(2);

if (difficulty) {
  await runnerImport('./tools/balance/balance.ts', { configFile: false, logLevel: 'error' });
} else {
  const runs = ['easy', 'normal', 'hard'].map(
    (each) =>
      new Promise((resolve) => {
        const child = spawn(process.execPath, [import.meta.filename, seeds, each], { stdio: ['ignore', 'pipe', 'inherit'] });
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
