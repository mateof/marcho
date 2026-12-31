import { describe, expect, it } from 'vitest';
import { heightCutByHalfRow, scrollToShow } from '../../src/ui/scrollArea';

describe('scroll areas', () => {
  it('cut the last row in half to show that there is more', () => {
    const rows = [0, 50, 100, 150].map((top) => ({ top, height: 40 }));
    expect(heightCutByHalfRow(rows, 145, 190)).toBe(120);
  });

  it('do not cut when everything fits, nor leave a big gap under tall rows', () => {
    expect(heightCutByHalfRow([{ top: 0, height: 40 }], 100, 90)).toBe(100);
    expect(heightCutByHalfRow([{ top: 0, height: 80 }, { top: 90, height: 300 }], 200, 400)).toBe(200);
  });

  it('bring an option into view', () => {
    expect(scrollToShow(300, 50, 200, 10, 0)).toBe(160);
    expect(scrollToShow(0, 50, 200, 10, 80)).toBe(-10);
  });
});
