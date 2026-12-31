import { describe, expect, it } from 'vitest';
import { lengthOf } from '../../../src/sim/math';
import { neighbour, openSides } from '../../../src/sim/maze/grid';
import { createTricks } from '../../../src/sim/tricks';
import { isHot } from '../../../src/sim/tricks/peppers';
import { GARLIC } from '../../../src/sim/tricks/tables';
import { CHASER } from '../../../src/sim/tuning';
import type { ChaserKind, PlayerInput } from '../../../src/sim/types';
import { STILL } from '../../support/arena';
import { type Scene, sceneIn, standOn } from '../../support/scene';
import { ALL_TRICKS } from '../../support/trickArena';

const USING: PlayerInput = { ...STILL, item: true };
const CHASERS: readonly ChaserKind[] = ['xabaril', 'cans'];

function besideThe(chaser: ChaserKind): Scene {
  const scene = sceneIn('normal', 5, 1);
  scene.level.chaser = chaser;
  scene.state.tricks = createTricks(scene.level, 1, ALL_TRICKS);
  scene.state.tricks!.baskets = [];
  const { den } = scene.level.territory;
  standOn(scene, scene.players[0], neighbour(scene.level.size, den, openSides(scene.level, den)[0]));
  return scene;
}

const gapOf = ({ state, players }: Scene): number => lengthOf(state.chaser.x - players[0].x, state.chaser.z - players[0].z);

describe.each(CHASERS)('garlic against %s', (chaser) => {
  it('does not wake it while it lasts, six seconds', () => {
    const scene = besideThe(chaser);
    scene.players[0].item = 'allo';
    scene.play(USING, 1);
    expect(scene.players[0].effects.garlic).toBe(360);
    expect(scene.play(STILL, 359).map(({ type }) => type)).not.toContain('chaserWakes');
    expect(scene.play(STILL, 3)).toContainEqual({ type: 'chaserWakes', player: 0 });
  });

  it('makes it give up when it was already coming', () => {
    const scene = besideThe(chaser);
    scene.play(STILL, CHASER.warnTicks + 4);
    expect(scene.state.chaser.mode).toBe('chasing');
    scene.players[0].item = 'allo';
    expect([...scene.play(USING, 1), ...scene.play(STILL, 2)]).toContainEqual({ type: 'chaserGivesUp' });
    const gap = gapOf(scene);
    scene.play(STILL, 40);
    expect(gapOf(scene)).toBeGreaterThanOrEqual(gap);
    expect(scene.players[0].mode).toBe('running');
  });
});

it('garlic makes the dogs let go when they are already biting', () => {
  const scene = besideThe('cans');
  for (let tick = 0; tick < 300 && scene.players[0].bittenTicks === 0; tick++) scene.play(STILL, 1);
  expect(scene.state.chaser.mode).toBe('biting');
  scene.players[0].item = 'allo';
  expect(scene.play(USING, 1)).toContainEqual({ type: 'letGo', player: 0 });
  expect(scene.players[0]).toMatchObject({ bittenTicks: 0, item: null });
});

it.each([[0.1, true], [-0.1, false]])('garlic keeps it four units away and no more: %d further', (further, wakes) => {
  const scene = besideThe('xabaril');
  const { state, players } = scene;
  players[0].effects.garlic = 360;
  const gap = gapOf(scene);
  const stretch = (GARLIC.keepsAway + further) / gap;
  state.chaser.x = players[0].x + (state.chaser.x - players[0].x) * stretch;
  state.chaser.z = players[0].z + (state.chaser.z - players[0].z) * stretch;
  expect(scene.play(STILL, 1).some(({ type }) => type === 'chaserWakes')).toBe(wakes);
});

it.each(CHASERS)('the fire of a hot pepper sends %s home', (chaser) => {
  const scene = besideThe(chaser);
  const { state, players } = scene;
  const [player] = players;
  scene.play(STILL, 2);
  expect(state.chaser.mode).toBe('warning');
  const gap = gapOf(scene);
  player.facingX = (state.chaser.x - player.x) / gap;
  player.facingZ = (state.chaser.z - player.z) / gap;
  player.x += player.facingX;
  player.z += player.facingZ;
  player.item = 'pemento';
  state.tick += Array.from({ length: 200 }, (_, wait) => wait).find((wait) => isHot(state.tricks!, state.tick + wait + 1, player.place))!;
  expect(scene.play(USING, 1)).toContainEqual({ type: 'pepperBurns', player: 0 });
  expect(scene.play(STILL, 32)).toContainEqual({ type: 'chaserGivesUp' });
});
