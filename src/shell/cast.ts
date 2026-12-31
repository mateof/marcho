import type { Difficulty } from '../sim/types';

const SAMPLE_CAST = ['xabaril', 'herminia', 'chelo', 'centola', 'berberechos', 'balbina', 'lector', 'farruco'];

export const castFor = (_difficulty: Difficulty, _round: number): readonly string[] => SAMPLE_CAST;
