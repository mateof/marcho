import { describe, expect, it } from 'vitest';
import { HAZARD_VARIANTS } from '../../src/sim/hazards';
import { isJunction } from '../../src/sim/maze/grid';
import { trackTicks } from '../../src/sim/movers';
import { cellAt } from '../../src/sim/space';
import { lengthOf } from '../../src/sim/math';
import { CONVOY, MAZE, PENALTY } from '../../src/sim/tuning';
import type { Difficulty } from '../../src/sim/types';
import { STILL } from '../support/arena';
import { convoyOf, sceneIn, sideAhead, sideStreetOf, standOn, towardsSide, waitForDeparture } from '../support/scene';

const SEEDS = 24;
const PELIQUEIRO_AND_CHELO = 1;
const TICKS_PER_CELL = MAZE.cell / HAZARD_VARIANTS.van.roams!.speed;

function eachScene(check: (scene: ReturnType<typeof sceneIn>) => void, difficulty: Difficulty = 'normal'): void {
  for (let seed = 1; seed <= SEEDS; seed++) check(sceneIn(difficulty, seed, PELIQUEIRO_AND_CHELO));
}

describe('the peliqueiro', () => {
  it('carries whoever stands in the way for six cells at most, unharmed, and never into a hazard', () => {
    eachScene((scene) => {
      const { index, track } = convoyOf(scene, 'peliqueiro');
      const [player] = scene.players;
      standOn(scene, player, track[2]);
      waitForDeparture(scene, index);
      const cells = new Set<number>();
      const events = scene.play(STILL, trackTicks(track, HAZARD_VARIANTS.parade.roams!) + 10, () => {
        if (player.heldBy === index) cells.add(cellAt(scene.level.size, player.x, player.z));
      });
      expect(events).toContainEqual({ type: 'caught', player: 0, hazard: index });
      expect(events).toContainEqual({ type: 'released', player: 0, hazard: index });
      expect(events.filter(({ type }) => ['stun', 'reel', 'shove'].includes(type))).toEqual([]);
      expect(cells.size).toBeLessThanOrEqual(CONVOY.mostRideCells + 1);
      expect(cells.size).toBeGreaterThan(2);
      for (const cell of cells) expect(track).toContain(cell);
    });
  });

  it('lets go of whoever pushes sideways, at the first junction that opens that way', () => {
    let escapes = 0;
    eachScene((scene) => {
      const { level } = scene;
      const { index, track } = convoyOf(scene, 'peliqueiro');
      const step = track.findIndex((_, at) => at >= 4 && at < track.length - 1 && sideStreetOf(scene, track, at) !== undefined);
      if (step < 0) return;
      const [player] = scene.players;
      standOn(scene, player, track[step - 2]);
      waitForDeparture(scene, index);
      const sideways = towardsSide(sideStreetOf(scene, track, step)!);
      const freedOn: number[] = [];
      scene.play((body) => (body.heldBy === index ? sideways : STILL), 400, () => {
        if (scene.state.events.some(({ type }) => type === 'released')) freedOn.push(cellAt(level.size, player.x, player.z));
      });
      expect(freedOn).toHaveLength(1);
      expect(isJunction(level, freedOn[0])).toBe(true);
      expect(track.indexOf(freedOn[0])).toBeLessThanOrEqual(step);
      escapes += 1;
    });
    expect(escapes).toBeGreaterThan(3);
  });

  it('does not stop for the music', () => {
    const scene = sceneIn('normal', 1, PELIQUEIRO_AND_CHELO);
    const { index } = convoyOf(scene, 'peliqueiro');
    waitForDeparture(scene, index);
    scene.play(STILL, 1);
    const before = { ...scene.state.movers.find(({ hazard }) => hazard === index)! };
    scene.state.truces.push({ helper: 0, x: before.x, z: before.z, radius: 100, endsAt: scene.state.tick + 100 });
    scene.play(STILL, 60);
    const after = scene.state.movers.find(({ hazard }) => hazard === index)!;
    expect(Math.abs(after.x - before.x) + Math.abs(after.z - before.z)).toBeGreaterThan(MAZE.cell);
  });
});

describe('the van of Chelo', () => {
  it('shoves whoever it meets head on in the direction it travels', () => {
    let shoved = 0;
    eachScene((scene) => {
      const { level } = scene;
      const { index, track } = convoyOf(scene, 'chelo');
      const step = track.findIndex((cell, at) => {
        if (at === 0 || at > track.length - 3 || level.hazardsNear[cell].length > 0) return false;
        return [at - 1, at + 1].every((near) => sideAhead(level, track, near) === sideAhead(level, track, at));
      });
      if (step < 0) return;
      const ahead = towardsSide(sideAhead(level, track, step));
      const [player] = scene.players;
      standOn(scene, player, track[step]);
      waitForDeparture(scene, index);
      const { x, z } = player;
      const events = scene.play(STILL, step * TICKS_PER_CELL + PENALTY.stunTicks);
      expect(events, `seed ${level.seed}`).toContainEqual({ type: 'shove', player: 0, hazard: index });
      expect((player.x - x) * Math.sign(ahead.x) + (player.z - z) * Math.sign(ahead.z)).toBeGreaterThan(1.5);
      shoved += 1;
    });
    expect(shoved).toBeGreaterThan(SEEDS / 8);
  });

  it.each([
    ['keeps its distance', 2],
    ['pushes against its back door', 0],
  ])('never strikes whoever follows it and %s, nor does any hazard behind it', (_, distance) => {
    eachScene((scene) => {
      const { level, state } = scene;
      const { index, track } = convoyOf(scene, 'chelo');
      const [player] = scene.players;
      waitForDeparture(scene, index);
      scene.play(STILL, 25);
      standOn(scene, player, track[0]);
      const events = scene.play((body) => {
        const here = track.indexOf(cellAt(level.size, body.x, body.z));
        const van = state.movers.find(({ hazard }) => hazard === index)!;
        const isNear = lengthOf(van.x - body.x, van.z - body.z) < distance;
        return isNear || here < 0 ? STILL : towardsSide(sideAhead(level, track, here));
      }, trackTicks(track, HAZARD_VARIANTS.van.roams!) - 60);
      const blows = events.filter((event) => {
        if (event.type !== 'stun' && event.type !== 'reel' && event.type !== 'shove' && event.type !== 'caught') return false;
        const hasOvertaken = distance === 0 && event.hazard !== index;
        return !hasOvertaken;
      });
      expect(blows, `seed ${level.seed}`).toEqual([]);
    });
  });
});

it('both announce themselves before they set off, never before fifteen seconds of race', () => {
  eachScene((scene) => {
    const events: { hazard: number; tick: number }[] = [];
    scene.play(STILL, 1300, () => {
      for (const event of scene.state.events) {
        if (event.type === 'moverWarns' && scene.level.hazards[event.hazard].track.length > 0) {
          events.push({ hazard: event.hazard, tick: scene.state.tick });
        }
      }
    });
    expect(new Set(events.map(({ hazard }) => hazard)).size).toBe(2);
    for (const { hazard, tick } of events) {
      expect(tick + HAZARD_VARIANTS[scene.level.hazards[hazard].variant].warnTicks).toBeGreaterThanOrEqual(900);
    }
  });
});
