import type { BufferGeometry } from 'three';
import type { Quarter } from '../quarters';
import { corredoiraPost, corredoiraRun } from './corredoira';
import { peiraoPost, peiraoRun } from './peirao';
import { praiaPost, praiaRun } from './praia';
import { prazaPost, prazaRun } from './praza';

export interface WallShapes {
  run(variant: number): BufferGeometry;
  post(): BufferGeometry;
}

export const WALL_SHAPES: Record<Quarter, WallShapes> = {
  corredoira: { run: corredoiraRun, post: corredoiraPost },
  praia: { run: praiaRun, post: praiaPost },
  peirao: { run: peiraoRun, post: peiraoPost },
  praza: { run: prazaRun, post: prazaPost },
};
