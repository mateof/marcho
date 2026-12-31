import { expect, it } from 'vitest';
import { meanTimes } from '../../support/routeStudy';

it('the short route rewards the skilled', () => {
  const { short, middle, long } = meanTimes('normal', 'hard');
  expect(short).toBeLessThan(Math.min(middle, long));
});
