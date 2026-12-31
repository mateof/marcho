import { DataTexture, SkinnedMesh } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PEOPLE, PERSON_IDS } from '../../src/characters/people';
import { HEADS } from '../../src/characters/wardrobe/pieces';
import { Showroom } from '../../src/render/Showroom';
import { stubCanvas } from '../support/blankCanvas';

beforeEach(stubCanvas);
afterEach(() => vi.unstubAllGlobals());

it('holds a single model whatever the character and the clothes that are tried on', () => {
  const showroom = new Showroom(new DataTexture());
  const models = (): number => {
    let count = 0;
    showroom.scene.traverse((part) => {
      if (part instanceof SkinnedMesh) count += 1;
    });
    return count;
  };
  for (const role of [...PERSON_IDS, ...PERSON_IDS]) {
    for (const head of HEADS) {
      showroom.show({ role, outfit: { ...PEOPLE[role].outfit, head } });
      showroom.update(0.1);
      expect(models(), `${role} ${head}`).toBe(1);
    }
  }
  showroom.dispose();
});
