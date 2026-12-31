import { MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createCharacter } from '../../src/characters/cast';
import { playerClips } from '../../src/characters/animation/playerClips';
import { PEOPLE, PERSON_IDS } from '../../src/characters/people';
import { BODIES } from '../../src/characters/wardrobe/pieces';

const material = new MeshBasicMaterial();
const everyone = PERSON_IDS.flatMap((id) => BODIES.map((body) => ({ id, body })));

describe('mended trousers', () => {
  it.each(everyone)('$id can wear the mend over the $body body without another model', ({ id, body }) => {
    const model = createCharacter(id, material, { ...PEOPLE[id].outfit, body });
    const { mesh } = model;
    const { geometry } = mesh;
    const place = mesh.morphTargetDictionary?.patched ?? -1;
    const moved = geometry.morphAttributes.position?.[place];
    expect(Array.from(moved?.array ?? []).some((value) => Math.abs(value) > 0.03)).toBe(true);
    model.isPatched = true;
    model.show(playerClips(id, body).run.at(0.1));
    expect(mesh.morphTargetInfluences?.[place]).toBe(1);
    expect(mesh.geometry).toBe(geometry);
    model.isPatched = false;
    model.show(playerClips(id, body).run.at(0.1));
    expect(mesh.morphTargetInfluences?.[place]).toBe(0);
    model.dispose();
  });
});
