import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const ROUTES = new URL('../maps/routes/', import.meta.url);
const WORKFLOW = new URL('../../.github/workflows/ci.yml', import.meta.url);

it('runs every file of routes in its own job, and no job looks for one that is missing', () => {
  const [, job = ''] = readFileSync(WORKFLOW, 'utf8').split(/^  routes:$/m);
  const listed = (name: string): string[] => new RegExp(`^ +${name}: \\[(.+)\\]$`, 'm').exec(job)?.[1].split(',').map((value) => value.trim()) ?? [];
  expect(job).toContain('tests/maps/routes/${{ matrix.difficulty }}${{ matrix.round }}.test.ts');
  const jobs = listed('difficulty').flatMap((difficulty) => listed('round').map((round) => `${difficulty}${round}.test.ts`));
  expect(readdirSync(ROUTES).sort()).toEqual(jobs.sort());
});
