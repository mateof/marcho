import { expect, it } from 'vitest';
import { crowdedTags } from '../../src/render/effects/NameTags';

it('shortens the names that step on each other and keeps the rest', () => {
  const tags = [{ x: 0, y: 0, width: 80 }, { x: 60, y: 10, width: 80 }, { x: 60, y: 60, width: 80 }, { x: 300, y: 0, width: 80 }];
  expect(crowdedTags(tags, 26)).toEqual([true, true, false, false]);
});
