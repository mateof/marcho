import { Group } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { clipsOf } from '../../src/characters/cast';
import { Chaser, clipOfBeast } from '../../src/render/actors/Chaser';
import { Vision } from '../../src/render/core/Vision';
import type { Cloakroom } from '../../src/render/hazards/Cloakroom';
import { createMatch, IDLE_INPUT, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import type { ChaserMode, MatchState } from '../../src/sim/types';

const MODES: readonly ChaserMode[] = ['asleep', 'warning', 'chasing', 'returning', 'defeated', 'biting', 'sitting'];

function dogsAfter(ticks: number, change: (state: MatchState) => void = () => undefined): { spots: number[][]; state: MatchState } {
  const level = generateLevel('normal', 5, 1);
  expect(level.chaser).toBe('cans');
  const state = createMatch(level, { players: 1, round: 1 });
  const vision = new Vision();
  const cloakroom = { material: null, single: () => ({ mesh: new Group(), show: vi.fn(), dispose: vi.fn() }) } as unknown as Cloakroom;
  const chaser = new Chaser(level, cloakroom, vision);
  state.tick = 0;
  for (let tick = 0; tick < ticks; tick++) {
    stepMatch(level, state, [IDLE_INPUT]);
    change(state);
    chaser.update(state, [state.chaser, ...state.pack], 1 / 60);
  }
  return { spots: chaser.group.children.map(({ position }) => [position.x, position.z]), state };
}

describe('the chaser', () => {
  it('keeps the three dogs apart in the den, where the simulation gathers them', () => {
    const { spots: dogs } = dogsAfter(240);
    expect(dogs).toHaveLength(3);
    dogs.forEach(([x, z], index) => dogs.slice(index + 1).forEach(([otherX, otherZ]) => expect(Math.hypot(x - otherX, z - otherZ)).toBeGreaterThan(0.8)));
  });

  it('hangs from the side of the trousers when the player would hide the dog from the camera', () => {
    const { spots, state } = dogsAfter(60, ({ chaser, players: [player] }) => {
      Object.assign(player, { facingX: 0, facingZ: 1 });
      Object.assign(chaser, { mode: 'biting', target: 0, x: player.x, z: player.z - 0.6, facingX: 0, facingZ: 1 });
    });
    const [player] = state.players;
    expect(spots[0][0] - player.x).toBeCloseTo(0.8, 1);
    expect(spots[0][1] - player.z).toBeCloseTo(0, 1);
  });

  it.each(['xabaril', 'cans'] as const)('%s has a clip for every mood', (role) => {
    for (const mode of MODES)
      for (const isMoving of [true, false])
        for (const isLeader of [true, false])
          for (const hasTrophy of [true, false]) expect(Object.keys(clipsOf(role))).toContain(clipOfBeast({ mode, isMoving, isLeader, hasTrophy, isDog: role === 'cans' }));
  });

  it.each(['evaristo', 'guerreiro'] as const)('has a clip for %s in every mood of the charge', (role) => {
    for (const mode of MODES.filter((known) => known !== 'biting' && known !== 'defeated'))
      for (const isMoving of [true, false]) expect(Object.keys(clipsOf(role))).toContain(clipOfBeast({ mode, isMoving, isLeader: true, hasTrophy: false, isDog: false }));
  });

  it('bites for as long as it holds the trousers and parades the cloth only after having bitten', () => {
    const dog = { isDog: true, isLeader: true, isMoving: true, hasTrophy: false };
    expect(clipOfBeast({ ...dog, mode: 'biting' })).toBe('bite');
    expect(clipOfBeast({ ...dog, mode: 'returning', hasTrophy: true })).toBe('proud');
    expect(clipOfBeast({ ...dog, mode: 'returning' })).toBe('run');
    expect(clipOfBeast({ ...dog, mode: 'sitting', isMoving: false })).toBe('giveUp');
  });

  it('sits down when the pipes stop it in the middle of a chase', () => {
    expect(clipOfBeast({ mode: 'chasing', isDog: true, isLeader: true, isMoving: false, hasTrophy: false })).toBe('giveUp');
  });
});
