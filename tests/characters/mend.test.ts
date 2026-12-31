import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createCharacter } from '../../src/characters/cast';
import { playerClips } from '../../src/characters/animation/playerClips';
import { PEOPLE, PERSON_IDS } from '../../src/characters/people';
import { CAMERA_TILT } from '../../src/render/CameraRig';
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

  it('is seen from the height of the camera on Maruxa in nearly half of the ways she can face', () => {
    const { mesh } = Object.assign(createCharacter('maruxa', new MeshBasicMaterial({ side: DoubleSide })), { isPatched: true });
    const { position } = mesh.geometry.attributes;
    const moved = mesh.geometry.morphAttributes.position![mesh.morphTargetDictionary!.patched];
    const mended = Array.from({ length: position.count }, (_, vertex) => vertex).filter((vertex) => Math.abs(moved.getX(vertex)) + Math.abs(moved.getY(vertex)) + Math.abs(moved.getZ(vertex)) > 0.001);
    mesh.morphTargetInfluences![mesh.morphTargetDictionary!.patched] = 1;
    mesh.updateMatrixWorld(true);
    const middle = mended.reduce((sum, vertex) => sum.add(mesh.getVertexPosition(vertex, new Vector3())), new Vector3()).divideScalar(mended.length);
    const seen = Array.from({ length: 16 }, (_, step) => (step / 16) * Math.PI * 2).filter((turn) => {
      const towards = new Vector3(Math.sin(turn) * Math.cos(CAMERA_TILT), Math.sin(CAMERA_TILT), Math.cos(turn) * Math.cos(CAMERA_TILT));
      const [first] = new Raycaster(middle.clone().addScaledVector(towards, 5), towards.clone().negate()).intersectObject(mesh);
      return first !== undefined && first.point.distanceTo(middle) < 0.05;
    });
    expect(seen.length).toBeGreaterThan(6);
  });
});
