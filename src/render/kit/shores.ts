import type { ZoneLook } from '../maps';

const PROFILES = {
  meadow: [[0, 0], [1.4, 0], [5, 0.05], [9, -0.1], [10.6, -0.7], [12.5, -2]],
  quay: [[0, 0], [1.4, 0], [5, 0], [9.4, 0], [9.6, 0.02], [9.7, -2]],
  shortQuay: [[0, 0], [1.4, 0], [5, 0], [9.2, 0], [9.5, 0.02], [9.7, -2]],
  beach: [[0, 0], [1.4, 0], [5, -0.05], [9, -0.4], [11.6, -0.85], [14.5, -2]],
  field: [[0, 0], [1.4, 0], [5, 0.05], [10, 0.02], [15, -0.02], [20, -0.5]],
  shortBeach: [[0, 0], [1.4, 0], [4.6, -0.05], [8, -0.4], [10.6, -0.85], [13.5, -2]],
} as const;

type SixColours = readonly [number, number, number, number, number, number];

export function shore(profile: keyof typeof PROFILES, colours: SixColours): ZoneLook['shore'] {
  const ring = (index: 0 | 1 | 2 | 3 | 4 | 5): ZoneLook['shore'][number] => [...PROFILES[profile][index], colours[index]];
  return [ring(0), ring(1), ring(2), ring(3), ring(4), ring(5)];
}
