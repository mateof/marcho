import { describe, expect, it } from 'vitest';
import { BODY_BONE_NAMES, sculptPerson } from '../../src/characters/CharacterModel';
import { PLAYER_MORPHS } from '../../src/characters/morphs';
import { PEOPLE, PERSON_IDS } from '../../src/characters/people';
import { HEAD } from '../../src/characters/rig';
import { stainSpot } from '../../src/characters/stains';
import { BODIES, HEADS, type Outfit } from '../../src/characters/wardrobe/pieces';

const bodyOf = (id: (typeof PERSON_IDS)[number], change: Partial<Outfit>) => sculptPerson(id, { ...PEOPLE[id].outfit, ...change }).build(BODY_BONE_NAMES, PLAYER_MORPHS);

describe('stains of the gull', () => {
  it.each(PERSON_IDS.flatMap((id) => HEADS.map((head) => ({ id, head }))))('lands on top of $head worn by $id, never on the face', ({ id, head }) => {
    const { at, normal } = stainSpot(bodyOf(id, { head }), 'hat');
    expect(at.y).toBeGreaterThan(HEAD.y + 0.2);
    expect(at.z).toBeLessThan(HEAD.z + 0.15);
    expect(normal.y).toBeGreaterThan(0.3);
  });

  it.each(PERSON_IDS.flatMap((id) => BODIES.map((body) => ({ id, body }))))('lands on the shoulder of $body worn by $id', ({ id, body }) => {
    const { at, normal } = stainSpot(bodyOf(id, { body }), 'shoulder');
    expect(at.y).toBeLessThan(HEAD.y - 0.25);
    expect(normal.x + normal.y).toBeGreaterThan(0.3);
  });
});
