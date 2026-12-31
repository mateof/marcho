import { describe, expect, it } from 'vitest';
import { BODY_BONES } from '../../src/characters/rig';
import { CAST, ROLE_IDS, type Role } from '../../src/characters/cast';
import { sculptPerson } from '../../src/characters/CharacterModel';
import { PERSON_IDS } from '../../src/characters/people';
import { TRIANGLE_BUDGET } from '../../src/characters/budget';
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
