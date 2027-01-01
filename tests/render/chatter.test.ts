import { Group } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoleId } from '../../src/characters/cast';
import type { BubbleId, Place } from '../../src/i18n/bubbles';
import type { Helpers } from '../../src/render/actors/Helpers';
import { CAMERA_TILT, CameraRig } from '../../src/render/CameraRig';
import { Vision } from '../../src/render/core/Vision';
import { Bubbles } from '../../src/render/effects/Bubbles';
import { Chatter } from '../../src/render/effects/Chatter';
import { lookOf } from '../../src/render/maps';
import { zoneOfCell } from '../../src/render/maze/zones';
import { HAZARD_VARIANTS } from '../../src/sim/hazards';
import { createMatch } from '../../src/sim/match';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import { centreX, centreZ } from '../../src/sim/space';
import type { Hazard, Level, MatchState } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';

vi.mock('../../src/render/maps', async (original) => {
  const { TRIALS, withTrialLooks } = await import('../support/trialMaps');
  return withTrialLooks(await original<typeof import('../../src/render/maps')>(), TRIALS);
});

beforeEach(stubCanvas);
afterEach(() => vi.unstubAllGlobals());

const base = generateLevel('normal', 3);
const here = (): { x: number; z: number } => ({ x: 0, z: 0 });

interface Street {
  level: Level;
  state: MatchState;
  chatter: Chatter;
  said: [BubbleId, Place | undefined][];
  wait: (seconds: number) => void;
}

function street(hazards: Partial<Hazard>[], own: RoleId = 'maruxa', helpers: Level['helpers'] = [], map: Level['map'] = 'porto'): Street {
  const { cell } = base.hazards[0];
  const level: Level = { ...base, map, helpers, hazards: hazards.map((hazard) => ({ ...base.hazards[0], track: [], offset: 0, ...hazard })) };
  const state = createMatch(level, { players: 2, round: 0 });
  Object.assign(state, { tick: 1 });
  const at = { x: centreX(level.size, cell), z: centreZ(level.size, cell) };
  Object.assign(state.players[0], at);
  const vision = new Vision();
  const rig = new CameraRig();
  rig.show({ ...at, distance: 30, tilt: CAMERA_TILT });
  vision.look(rig.camera);
  const actors = helpers.map(() => {
    const holder = new Group();
    holder.position.set(at.x, 0, at.z);
    return { holder };
  });
  const said: Street['said'] = [];
  const chatter = new Chatter(level, own, vision, { actors } as unknown as Helpers, (id, place) => {
    said.push([id, place]);
    return id;
  });
  let seconds = 0;
  const moment = (): Parameters<Chatter['react']>[1] => ({ state, places: state.players.map(({ x, z }) => ({ x, z, height: 0 })), movers: state.movers });
  const react = chatter.react.bind(chatter);
  chatter.react = (event) => react(event, moment());
  return {
    level,
    state,
    chatter,
    said,
    wait(length) {
      for (let passed = 0; passed < length; passed += 0.1) {
        seconds += 0.1;
        chatter.update(moment(), seconds, 0.1);
      }
    },
  };
}

const tell = ({ chatter, state }: Street, event: Parameters<Chatter['react']>[0]): void => chatter.react(event, { state, places: [], movers: [] });
const lines = ({ said }: Street): BubbleId[] => [...new Set(said.map(([id]) => id))];

describe('Bubbles', () => {
  it('never shows more than two at once, and small talk gives way', () => {
    const bubbles = new Bubbles((id) => id);
    expect(bubbles.say('hotPeel', here, { isSmallTalk: true })).toBe(true);
    expect(bubbles.say('passDog', here)).toBe(true);
    expect(bubbles.say('ladder', here, { isSmallTalk: true })).toBe(false);
    expect(bubbles.group.children).toHaveLength(2);
    const [smallTalk, shout] = bubbles.group.children;
    expect(bubbles.say('adviceSure', here)).toBe(true);
    expect(bubbles.group.children).toHaveLength(2);
    expect(bubbles.group.children).toContain(shout);
    expect(bubbles.group.children).not.toContain(smallTalk);
  });

  it('gives each speaker a single bubble', () => {
    const bubbles = new Bubbles((id) => id);
    for (let shout = 0; shout < 3; shout++) bubbles.say('passDog', here, { speaker: 'player 0' });
    expect(bubbles.group.children).toHaveLength(1);
  });
});

describe('Chatter', () => {
  it.each([
    ['remedios', 'bakerPeel', 'hotPeel'],
    ['fuco', 'rope', 'ropeTight'],
    ['moncho', 'barLow', 'ladder'],
    ['percebes', 'wave', 'scared'],
  ] as const)('lets %s warn just before the blow', (kind, variant, line) => {
    const scene = street([{ kind, variant }]);
    scene.state.tick = HAZARD_VARIANTS[variant].period * 2 - 10;
    scene.wait(1);
    expect(scene.said).toEqual([[line, undefined]]);
  });

  it.each(PLAYABLE_MAPS)('tells where in %s Chelo is going when she comes, and then sells her fish', (map) => {
    const track = base.exits[0].path.slice(0, 5);
    const scene = street([{ kind: 'chelo', variant: 'van', track }], 'maruxa', [], map);
    const { x, z } = scene.state.players[0];
    const van = { hazard: 0, x, z, facingX: 1, facingZ: 0 };
    scene.state.tick = 400;
    scene.state.movers = [{ ...van, isActive: false }];
    scene.wait(1);
    expect(scene.said).toEqual([]);
    scene.state.movers = [{ ...van, isActive: true }];
    scene.wait(1);
    expect(scene.said).toEqual([['vanTo', lookOf(map).zones[zoneOfCell(base, track[4])].place]]);
    scene.wait(5);
    expect(lines(scene)).toEqual(['vanTo', 'freshFish']);
  });

  it('greets a colleague once', () => {
    const scene = street([{ kind: 'polbo', variant: 'gaze' }], 'anxo', [{ kind: 'farruco', cell: 0 }]);
    scene.wait(6);
    expect(scene.said).toEqual([['colleague', undefined]]);
  });

  it('lets Remedios feed again somebody who comes back for more', () => {
    const scene = street([{ kind: 'remedios', variant: 'bakerPeel' }]);
    tell(scene, { type: 'loaf', player: 0, hazard: 0 });
    expect(scene.said).toEqual([]);
    tell(scene, { type: 'loaf', player: 0, hazard: 0 });
    expect(lines(scene)).toEqual(['tooThin']);
  });

  it('puts a different label on each victim of the price scanner', () => {
    const scene = street([{ kind: 'lector', variant: 'laserLow' }]);
    for (let time = 0; time < 3; time++) tell(scene, { type: 'reel', player: 0, to: 'knot', hazard: 0 });
    expect(lines(scene)).toEqual(['onSale', 'price', 'frozen']);
  });

  it('says goodbye to the player who greets Herminia, and hey to the one who does not', () => {
    const scene = street([{ kind: 'herminia', variant: 'greeting' }]);
    scene.state.players[0].greetTicks = 100;
    scene.wait(0.2);
    tell(scene, { type: 'greet', player: 0, hazard: 0 });
    expect(lines(scene)).toEqual(['hey', 'offYouGo']);
  });

  it('lets people leave with a word, and Quico announce the last seconds once', () => {
    const scene = street([], 'maruxa', [{ kind: 'quico', cell: 0 }]);
    const [, rival] = scene.state.players;
    Object.assign(rival, { x: scene.state.players[0].x, z: scene.state.players[0].z });
    tell(scene, { type: 'finish', player: 1, exit: 0 });
    expect(lines(scene)).toEqual(['leftAlready', 'stoppageTime']);
    tell(scene, { type: 'finish', player: 0, exit: 0 });
    expect(scene.said.filter(([id]) => id === 'stoppageTime')).toHaveLength(1);
  });

  it('defends the peliqueiro from any gesture at his side', () => {
    const scene = street([{ kind: 'peliqueiro', variant: 'parade', track: base.exits[0].path.slice(0, 5) }]);
    const { x, z } = scene.state.players[0];
    tell(scene, { type: 'gesture', player: 0 });
    scene.state.movers = [{ hazard: 0, x: x + 1, z, facingX: 1, facingZ: 0, isActive: true }];
    tell(scene, { type: 'gesture', player: 0 });
    expect(scene.said).toEqual([['noTouching', undefined]]);
  });

  it.each([['maruxa', 0, 'luckyDaughter'], ['suso', 0, 'luckySon'], ['suso', 1, 'betterAim']] as const)('says one thing about the stain of %s in the whole race, look %i', (own, look, line) => {
    const scene = street([{ kind: 'herminia', variant: 'greeting', look }], own);
    scene.state.players[1].stainTicks = 90;
    scene.wait(1);
    expect(lines(scene)).not.toContain(line);
    scene.state.players[0].stainTicks = 90;
    scene.wait(4);
    scene.state.players[0].stainTicks = 0;
    scene.wait(1);
    scene.state.players[0].stainTicks = 90;
    scene.wait(4);
    expect(scene.said.filter(([id]) => id === line)).toHaveLength(1);
  });

  it('lets the peliqueiro see a stain without a word', () => {
    const scene = street([{ kind: 'peliqueiro', variant: 'parade', track: base.exits[0].path.slice(0, 5) }]);
    const { x, z } = scene.state.players[0];
    scene.state.movers = [{ hazard: 0, x: x + 1, z, facingX: 1, facingZ: 0, isActive: true }];
    scene.state.players[0].stainTicks = 90;
    scene.wait(2);
    expect(scene.said).toEqual([]);
  });

  it('keeps quiet about what the player cannot see', () => {
    const scene = street([{ kind: 'remedios', variant: 'bakerPeel', cell: base.exits[0].cell }]);
    scene.state.tick = HAZARD_VARIANTS.bakerPeel.period * 2 - 10;
    scene.wait(1);
    expect(scene.said).toEqual([]);
  });
});
