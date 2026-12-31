import { vi } from 'vitest';

export function stubCanvas(): void {
  const pen = new Proxy({} as Record<string, unknown>, {
    get: (known, name: string) => {
      if (name === 'measureText') return () => ({ width: 100 });
      if (name === 'getImageData') return (_x: number, _y: number, width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) });
      if (name.startsWith('create')) return () => ({ addColorStop: () => {} });
      return known[name] ?? (() => {});
    },
    set: (known, name: string, value) => {
      known[name] = value;
      return true;
    },
  });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
}
