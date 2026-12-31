import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STARTLE_SECONDS, startled, YAWN_SECONDS, yawning } from '../../src/characters/animation/sprint';
import type { Pose } from '../../src/characters/animation/pose';
import { CAST } from '../../src/characters/cast';
import { CharacterModel } from '../../src/characters/CharacterModel';
import { PERSON_IDS } from '../../src/characters/people';
import { Players } from '../../src/render/actors/Players';
import { Vision } from '../../src/render/core/Vision';
import { createToyMaterial } from '../../src/render/core/toyMaterial';
import { arenaWith } from '../support/arena';
import { stubCanvas } from '../support/blankCanvas';

const feelings = [
  ['startled', startled, STARTLE_SECONDS],
  ['yawning', yawning, YAWN_SECONDS],
] as const;

describe.each(feelings)('%s', (_, feel, seconds) => {
  it.each(PERSON_IDS)('%s starts and ends in the pose they had, with their own bones and faces', (id) => {
    const { bones, morphs, clips } = CAST[id];
    const pose = clips.run.at(0.1);
    for (const at of [0, seconds]) {
      const { faces } = feel(pose, at);
      for (const [name, value] of Object.entries(faces)) expect(value, name).toBeCloseTo(pose.faces[name] ?? 0);
    }
    const middle = feel(pose, seconds / 2);
    expect(Object.keys(middle.bones).filter((name) => !bones.some((bone) => bone.name === name))).toEqual([]);
    expect(Object.keys(middle.faces).filter((name) => !(morphs as readonly string[]).includes(name))).toEqual([]);
  });
});

describe('the face of a sprint', () => {
  beforeEach(stubCanvas);
  afterEach(() => vi.unstubAllGlobals());

  it('opens the eyes wide with the coffee and yawns once when it wears off', () => {
    const { level, state } = arenaWith(null);
    const shown = vi.spyOn(CharacterModel.prototype, 'show');
    const players = new Players(state.players.map(() => ({ role: 'suso' as const })), createToyMaterial(), level, new Vision());
    const play = (seconds: number): Pose['faces'][] => {
      shown.mockClear();
      for (let frame = 0; frame < seconds * 30; frame++) players.update(state, state.players.map(({ x, z }) => ({ x, z, height: 0 })), 1 / 30);
      return shown.mock.calls.map(([pose]) => pose.faces);
    };
    const most = (faces: Pose['faces'][], name: string): number => Math.max(...faces.map((face) => face[name] ?? 0));
    const calm = play(0.2);
    state.players[0].effects.rush = 90;
    const rushing = play(1);
    expect(most(rushing, 'wide')).toBeGreaterThan(0.9);
    expect(most(calm, 'wide')).toBeLessThan(0.5);
    state.players[0].effects.rush = 0;
    expect(most(play(1), 'scare')).toBeGreaterThan(0.9);
    play(0.5);
    expect(most(play(1), 'scare')).toBeLessThan(0.5);
    players.dispose();
  });
});
