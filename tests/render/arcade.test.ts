import { Color, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ShapeBuilder } from '../../src/render/core/ShapeBuilder';
import { arcade, ARCADE_STEP } from '../../src/render/kit/arcade';

const STONE = 0xa0a0a0;
const BACK = 0x202020;
const STEP = 0xf0f0f0;
const SIZE = { z: 1.9, width: 3.2, height: 1.1, out: 0.2, pillar: 0.16 };
const AHEAD = 10;

function frontOf(bays: number, head: 'arch' | 'lintel'): (x: number, y: number) => { color: number; z: number } | null {
  const shape = new ShapeBuilder();
  arcade(shape, { ...SIZE, bays, head }, { stone: STONE, back: BACK, step: STEP });
  const mesh = new Mesh(shape.build(), new MeshBasicMaterial({ side: DoubleSide }));
  const colours = mesh.geometry.getAttribute('color');
  return (x, y) => {
    const [hit] = new Raycaster(new Vector3(x, y, AHEAD), new Vector3(0, 0, -1)).intersectObject(mesh);
    return hit ? { color: new Color().fromBufferAttribute(colours, hit.face!.a).getHex(), z: hit.point.z } : null;
  };
}

const CASES = [1, 2, 3, 5].flatMap((bays) => (['arch', 'lintel'] as const).map((head) => ({ bays, head })));

describe.each(CASES)('an arcade with $bays bays and a $head', ({ bays, head }) => {
  const seen = frontOf(bays, head);
  const pitch = (SIZE.width - SIZE.pillar) / bays;
  const middles = Array.from({ length: bays }, (_, bay) => (bay + 0.5 - bays / 2) * pitch);

  it('never looks like a way through: behind every bay there is a dark wall and at its foot a step', () => {
    for (const x of middles) {
      expect(seen(x, SIZE.height * 0.4)).toEqual({ color: BACK, z: expect.closeTo(SIZE.z, 1) });
      const foot = seen(x, ARCADE_STEP / 2)!;
      expect(foot.color).toBe(STEP);
      expect(foot.z).toBeGreaterThan(SIZE.z + SIZE.out);
    }
  });

  it('lets nothing be seen through it', () => {
    for (let across = 1; across < 40; across++) for (let up = 1; up < 20; up++) expect(seen((across / 40 - 0.5) * SIZE.width, (up / 20) * SIZE.height), `${across} ${up}`).not.toBeNull();
  });

  it('stands on as many pillars as it is asked for, in front of the wall', () => {
    for (let column = 0; column <= bays; column++) expect(seen((column - bays / 2) * pitch, SIZE.height * 0.4)).toEqual({ color: STONE, z: expect.closeTo(SIZE.z + SIZE.out) });
  });
});
