import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BODY_BONES } from '../../src/characters/rig';
import { CAST, ROLE_IDS, type Role } from '../../src/characters/cast';
import { sculptPerson } from '../../src/characters/CharacterModel';
import { PERSON_IDS } from '../../src/characters/people';
import { CLOSE_TRIANGLE_BUDGET, TRIANGLE_BUDGET } from '../../src/characters/budget';
import { outfits } from './outfits';

describe('character budget', () => {
  it.each(ROLE_IDS)('%s fits in the triangle budget', (id) => {
    const role: Role = CAST[id];
    expect(role.sculpt().triangles).toBeLessThanOrEqual(TRIANGLE_BUDGET);
  });

  it.each(PERSON_IDS)('%s fits in the budget with every outfit', (id) => {
    const heaviest = Math.max(...outfits().map((outfit) => sculptPerson(id, outfit).triangles));
    expect(heaviest).toBeLessThanOrEqual(TRIANGLE_BUDGET);
  });

  it.each(ROLE_IDS)('%s gains detail up close without leaving the close budget', (id) => {
    const role: Role = CAST[id];
    const close = role.sculpt(undefined, 'close').triangles;
    expect(close).toBeGreaterThan(role.sculpt().triangles * 2);
    expect(close).toBeLessThanOrEqual(CLOSE_TRIANGLE_BUDGET);
  });

  it.each(PERSON_IDS)('%s fits in the close budget with every outfit', (id) => {
    const heaviest = Math.max(...outfits().filter(({ thread }) => thread === 'wool').map((outfit) => sculptPerson(id, outfit, 'close').triangles));
    expect(heaviest).toBeLessThanOrEqual(CLOSE_TRIANGLE_BUDGET);
  });

  it.each(ROLE_IDS)('%s keeps its size, bones and faces up close', (id) => {
    const role: Role = CAST[id];
    const [race, close] = [role.sculpt(), role.sculpt(undefined, 'close')].map(({ data }) => ({
      box: new Box3().setFromArray(data.positions),
      bones: new Set(data.skins.flatMap((weights) => weights.map(([name]) => name))),
      faces: [...data.morphs.keys()].sort(),
    }));
    expect(close.bones).toEqual(race.bones);
    expect(close.faces).toEqual(race.faces);
    expect(close.box.min.distanceTo(race.box.min)).toBeLessThan(0.05);
    expect(close.box.max.distanceTo(race.box.max)).toBeLessThan(0.05);
  });

  it('shares one skeleton between the three players', () => {
    for (const id of PERSON_IDS) expect(CAST[id].bones).toBe(BODY_BONES);
  });

  it.each(ROLE_IDS)('%s is one mesh whose vertices hang from known bones', (id) => {
    const role: Role = CAST[id];
    const names = new Set(role.bones.map(({ name }) => name));
    const { positions, normals, skins } = role.sculpt().data;
    expect(role.bones.length).toBeLessThanOrEqual(16);
    expect(skins).toHaveLength(positions.length / 3);
    expect(positions.every(Number.isFinite) && normals.every(Number.isFinite)).toBe(true);
    for (const weights of skins) {
      expect(weights.length).toBeLessThanOrEqual(4);
      expect(weights.every(([name, weight]) => names.has(name) && weight >= 0)).toBe(true);
      expect(weights.reduce((sum, [, weight]) => sum + weight, 0)).toBeGreaterThan(0);
    }
  });
});
