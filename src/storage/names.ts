export const LONGEST_NAME = 12;

const UNPRINTABLE = /[\p{C}\p{Zl}\p{Zp}]/gu;

export function readName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.slice(0, 200).normalize('NFC').replace(UNPRINTABLE, '').replace(/\s+/g, ' ').trim();
  return [...clean].slice(0, LONGEST_NAME).join('').trim() || null;
}
