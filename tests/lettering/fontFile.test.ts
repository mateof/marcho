import { describe, expect, it } from 'vitest';
import { createFontFile } from '../../src/lettering/fontFile';
import { GLYPHS } from '../../src/lettering/glyphs';

const bytes = createFontFile('Marcho');
const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

interface Table {
  tag: string;
  checksum: number;
  offset: number;
  length: number;
}

function tables(): Table[] {
  return Array.from({ length: view.getUint16(4) }, (_, index) => {
    const at = 12 + index * 16;
    return {
      tag: String.fromCharCode(...bytes.subarray(at, at + 4)),
      checksum: view.getUint32(at + 4),
      offset: view.getUint32(at + 8),
      length: view.getUint32(at + 12),
    };
  });
}

function sum(offset: number, length: number): number {
  let total = 0;
  for (let at = offset; at < offset + length; at += 4) total = (total + view.getUint32(at)) >>> 0;
  return total;
}

describe('generated typeface', () => {
  it('holds the tables browsers demand, aligned and in order', () => {
    const tags = tables().map((table) => table.tag);
    expect(tags).toEqual([...tags].sort());
    expect(tags).toEqual(
      expect.arrayContaining(['OS/2', 'cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post']),
    );
    for (const { offset, length } of tables()) {
      expect(offset % 4).toBe(0);
      expect(offset + length).toBeLessThanOrEqual(bytes.length);
    }
  });

  it('carries valid checksums', () => {
    for (const { tag, checksum, offset, length } of tables()) {
      if (tag !== 'head') expect(sum(offset, length), tag).toBe(checksum);
    }
    expect(sum(0, bytes.length)).toBe(0xb1b0afba);
  });

  it('includes digits and the accents of the three languages', () => {
    for (const character of '0123456789ÁÉÍÓÚÑÜ¡!¿?:.,+') expect(GLYPHS.has(character), character).toBe(true);
  });
});
