import { Color, DataTexture, LinearFilter, RedFormat, Vector2 } from 'three';
import { cellAt, centreX, centreZ } from '../../sim/space';
import { MAZE } from '../../sim/tuning';
import { PALETTE } from './palette';

export const REMEMBERED_SHARE = 0.2;
const EVERYTHING = 400;

export interface VisionUniforms {
  visionCentre: { value: Vector2 };
  visionRadius: { value: number };
  exploredMap: { value: DataTexture };
  mazeHalf: { value: number };
  inkColor: { value: Color };
}

export class Vision {
  readonly uniforms: VisionUniforms;
  readonly explored: Uint8Array;
  private readonly texture: DataTexture;

  constructor(readonly size: number) {
    this.explored = new Uint8Array(size * size);
    this.texture = new DataTexture(this.explored, size, size, RedFormat);
    this.texture.magFilter = LinearFilter;
    this.texture.minFilter = LinearFilter;
    this.texture.unpackAlignment = 1;
    this.texture.needsUpdate = true;
    this.uniforms = {
      visionCentre: { value: new Vector2() },
      visionRadius: { value: EVERYTHING },
      exploredMap: { value: this.texture },
      mazeHalf: { value: (size * MAZE.cell) / 2 },
      inkColor: { value: new Color(PALETTE.ink) },
    };
  }

  get radius(): number {
    return this.uniforms.visionRadius.value;
  }

  openWide(): void {
    this.uniforms.visionRadius.value = EVERYTHING;
  }

  look(x: number, z: number, radius: number): void {
    this.uniforms.visionCentre.value.set(x, z);
    this.uniforms.visionRadius.value = radius;
  }

  remember(): void {
    const { x, y: z } = this.uniforms.visionCentre.value;
    const reach = Math.ceil(this.radius / MAZE.cell);
    let hasNew = false;
    for (let row = -reach; row <= reach; row++) {
      for (let column = -reach; column <= reach; column++) {
        const cell = cellAt(this.size, x + column * MAZE.cell, z + row * MAZE.cell);
        if (cell < 0 || this.explored[cell] > 0) continue;
        if (!this.sees(centreX(this.size, cell), centreZ(this.size, cell))) continue;
        this.explored[cell] = 255;
        hasNew = true;
      }
    }
    if (hasNew) this.texture.needsUpdate = true;
  }

  sees(x: number, z: number, margin = 0): boolean {
    const { visionCentre, visionRadius } = this.uniforms;
    const reach = visionRadius.value + margin;
    return (x - visionCentre.value.x) ** 2 + (z - visionCentre.value.y) ** 2 <= reach * reach;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
