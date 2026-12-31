import { describe, expect, it, vi } from 'vitest';
import { levelFor, MatchRun } from '../../src/game/MatchRun';
import type { MatchSetup } from '../../src/game/contract';
import { fingerprint } from '../../src/sim/fingerprint';
import { MATCH } from '../../src/sim/tuning';

vi.mock('../../src/sim/maps', async (original) => {
  const { TRIALS, withTrialRules } = await import('../support/trialMaps');
  return withTrialRules(await original<typeof import('../../src/sim/maps')>(), TRIALS);
});

const setup: MatchSetup = {
  map: 'porto',
  difficulty: 'easy',
  seed: 9,
  round: 1,
  seats: [null, 'easy', 'normal', 'hard'].map((skill) => ({ character: 'suso', skill: skill as 'easy' | null })),
};
const newRun = (): MatchRun => new MatchRun(levelFor(setup), setup);

describe('a match in motion', () => {
  it('brings the neighbours of its round', () => {
    const chasers = [0, 1].map((round) => levelFor({ ...setup, round }).chaser);
    expect(chasers).toEqual(['xabaril', 'cans']);
  });

  it('plays on the map that was chosen, with its own rules', () => {
    const [porto, redes] = (['porto', 'redes'] as const).map((map) => levelFor({ ...setup, map }));
    expect([porto.map, redes.map]).toEqual(['porto', 'redes']);
    expect([porto.chaser, redes.chaser]).toEqual(['cans', 'xabaril']);
  });

  it('plays the same race whatever the frame rate', () => {
    const [smooth, rough] = [newRun(), newRun()];
    for (const run of [smooth, rough]) {
      run.skipOverview();
      run.input = { x: 127, z: 0, jump: false, act: false };
    }
    for (let frame = 0; frame < 144 * 10; frame++) smooth.advance(1 / 144);
    while (rough.state.tick < smooth.state.tick) rough.advance(1 / 30);
    while (smooth.state.tick < rough.state.tick) smooth.advance(1 / 144);
    expect(fingerprint(rough.state)).toBe(fingerprint(smooth.state));
  });

  it('draws each player between the last two steps', () => {
    const run = newRun();
    run.skipOverview();
    run.input = { x: 127, z: 0, jump: false, act: false };
    while (run.state.tick < 30) run.advance(1 / 60);
    const [from] = run.snapshot().places;
    run.advance(0.5 / 60);
    const [middle] = run.snapshot().places;
    expect(middle.x).toBeGreaterThan(from.x);
    expect(middle.x).toBeLessThanOrEqual(run.state.players[0].x);
  });

  it('slides the shadow of the gull between two steps and starts it where the player is', () => {
    const run = newRun();
    run.skipOverview();
    run.input = { x: 127, z: 0, jump: false, act: false };
    const { state } = run;
    while (state.tick < 30) run.advance(1 / 60);
    Object.assign(state.gulls[0], { x: 40, z: 40 });
    for (let tick = 0; tick < 600 && state.gulls[0].phase !== 'following'; tick++) {
      Object.assign(state.sky, { passesLeft: 1, nextAt: state.tick + 1 });
      run.advance(1 / 60);
    }
    expect(state.gulls[0].phase).toBe('following');
    expect(Math.abs(run.snapshot().gulls[0].x - state.players[0].x)).toBeLessThan(0.5);
    const seen: number[] = [];
    for (let frame = 0; frame < 40; frame++) {
      run.advance(1 / 240);
      seen.push(run.snapshot().gulls[0].ticksLeft);
    }
    const drops = seen.slice(1).map((left, index) => seen[index] - left);
    for (const drop of drops) expect(drop).toBeCloseTo(0.25);
  });

  it('does not try to catch up after a long stop', () => {
    const run = newRun();
    const { tick } = run.state;
    run.advance(30);
    expect(run.state.tick - tick).toBeLessThanOrEqual(6);
  });

  it('hands over every event once', () => {
    const run = newRun();
    run.skipOverview();
    const heard: string[] = [];
    for (let frame = 0; frame < (MATCH.descentTicks + MATCH.countdownTicks) / 2 + 30; frame++) heard.push(...run.advance(1 / 30).map(({ type }) => type));
    expect(heard.filter((type) => type === 'go')).toHaveLength(1);
  });

  it('leaves the first seat to the person', () => {
    const run = newRun();
    run.skipOverview();
    for (let frame = 0; frame < 900; frame++) run.advance(1 / 60);
    const [me, ...rivals] = run.state.players;
    expect(me.thread).toHaveLength(1);
    expect(rivals.every(({ thread }) => thread.length > 1)).toBe(true);
    expect(run.isShowcase).toBe(false);
  });
});
