import { describe, expect, it } from 'vitest';
import { HAZARD_VARIANTS, hazardPose, hazardTick, isHazardCalm, mechanicOf } from '../../src/sim/hazards';
import { lengthOf } from '../../src/sim/math';
import { isOpen, neighbour } from '../../src/sim/maze/grid';
import { centreX, centreZ } from '../../src/sim/space';
import { PIPER } from '../../src/sim/tuning';
import { STILL } from '../support/arena';
import { type Scene, sceneIn, standOn } from '../support/scene';

const ACTING = { ...STILL, act: true };
const FARRUCO = 0;
const QUICO = 2;
const SEEDS = 40;

function atThePiper(seed: number, players = 1): Scene {
  const scene = sceneIn('normal', seed, FARRUCO + (seed % 2), players);
  standOn(scene, scene.players[0], scene.level.helpers[0].cell);
  return scene;
}

function hazardsInTune({ level }: Scene): number[] {
  const { cell } = level.helpers[0];
  const x = centreX(level.size, cell);
  const z = centreZ(level.size, cell);
  return level.hazards.flatMap((hazard, index) => {
    const distance = lengthOf(centreX(level.size, hazard.cell) - x, centreZ(level.size, hazard.cell) - z);
    return distance <= PIPER.radius && hazard.track.length === 0 ? [index] : [];
  });
}

describe('the truce of Farruco', () => {
  it('starts at a request, never costs what you carry, costs a moment of dancing and lasts four seconds', () => {
    const scene = atThePiper(1);
    const [player] = scene.players;
    player.armed = true;
    player.carries = 'chestnut';
    expect(scene.play(ACTING, 1)).toContainEqual({ type: 'truceStarts', player: 0, helper: 0 });
    expect(player).toMatchObject({ armed: true, carries: 'chestnut', danceTicks: PIPER.danceTicks });
    expect(scene.play(STILL, PIPER.truceTicks)).toContainEqual({ type: 'truceEnds', helper: 0 });
  });

  it('is not given twice in a row', () => {
    const scene = atThePiper(1);
    scene.play(ACTING, 1);
    scene.play(STILL, PIPER.truceTicks + 5);
    expect(scene.play(ACTING, 1).filter(({ type }) => type === 'truceStarts')).toEqual([]);
    scene.play(STILL, PIPER.restTicks);
    expect(scene.play(ACTING, 1)).toContainEqual({ type: 'truceStarts', player: 0, helper: 0 });
  });

  it('calms every hazard within reach, and none strikes again before its whole warning', () => {
    let calmed = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const scene = atThePiper(seed);
      const { level, state } = scene;
      scene.play(STILL, 300);
      const near = hazardsInTune(scene);
      scene.play(ACTING, 1);
      scene.play(STILL, 2);
      for (const index of near) expect(isHazardCalm(state, index)).toBe(true);
      scene.play(STILL, PIPER.truceTicks - 2);
      const warned = new Map(near.map((index) => [index, 0]));
      const struck = new Set<number>();
      scene.play(STILL, 500, () => {
        for (const index of near) {
          const { variant } = level.hazards[index];
          const { warnTicks, activeTicks, period } = HAZARD_VARIANTS[variant];
          if (struck.has(index) || warnTicks === 0 || activeTicks === period) continue;
          const pose = hazardPose(level.hazards[index], hazardTick(state, index));
          if (isHazardCalm(state, index) || pose.stage === 'warning') warned.set(index, warned.get(index)! + 1);
          else if (pose.stage === 'active') {
            expect(warned.get(index), `seed ${seed} ${variant}`).toBeGreaterThanOrEqual(warnTicks - 1);
            struck.add(index);
          }
        }
      });
      calmed += struck.size;
    }
    expect(calmed).toBeGreaterThan(10);
  });

  it('protects the rivals just as much', () => {
    let protectedRivals = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const scene = atThePiper(seed, 2);
      const index = hazardsInTune(scene).find((each) => !mechanicOf(scene.level.hazards[each].variant).isGreeter);
      if (index === undefined) continue;
      scene.play(ACTING, 1);
      standOn(scene, scene.players[1], scene.level.hazards[index].cell);
      const events = scene.play(STILL, PIPER.truceTicks - 5);
      expect(events.filter((event) => ['stun', 'reel', 'caught', 'shove'].includes(event.type))).toEqual([]);
      protectedRivals += 1;
    }
    expect(protectedRivals).toBeGreaterThan(3);
  });
});

describe('the advice of Quico', () => {
  function approach(scene: Scene, player: number): void {
    const { level, players } = scene;
    const [{ helper, from }] = level.advice;
    const { cell } = level.helpers[helper];
    standOn(scene, players[player], neighbour(level.size, cell, from));
  }

  it('is heard once by whoever comes near, and is the same for everybody', () => {
    const scene = sceneIn('normal', 3, QUICO, 2);
    approach(scene, 0);
    approach(scene, 1);
    const heard = scene.play(STILL, 30).flatMap((event) => (event.type === 'advice' ? [event] : []));
    expect(heard).toEqual([0, 1].map((player) => ({ type: 'advice', player, advice: heard[0].advice })));
  });

  it('comes before the junction, always from an open way and towards an open way', () => {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { level } = sceneIn('normal', seed, QUICO);
      expect(level.advice.length).toBeGreaterThanOrEqual(6);
      for (const { helper, from, points } of level.advice) {
        const { cell } = level.helpers[helper];
        expect(isOpen(level, cell, from) && isOpen(level, cell, points)).toBe(true);
      }
    }
  });

  it('is given with confidence about three times out of four', () => {
    const answers = Array.from({ length: 80 }, (_, index) => sceneIn('normal', index + 1, QUICO).level).flatMap(({ helpers, advice }) =>
      helpers.map((_, helper) => advice.find((each) => each.helper === helper)!.isSure),
    );
    const sure = answers.filter(Boolean).length / answers.length;
    expect(sure).toBeGreaterThan(0.5);
    expect(sure).toBeLessThan(0.85);
  });
});
