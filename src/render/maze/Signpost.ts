import { CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { drawText } from '../../lettering/drawText';
import { isSolid } from '../../sim/maze/blocks';
import { cellAt } from '../../sim/space';
import { MAZE } from '../../sim/tuning';
import type { Level } from '../../sim/types';
import { CAMERA_TILT } from '../CameraRig';
import { Owned } from '../core/Owned';
import { ShapeBuilder } from '../core/ShapeBuilder';
import type { Footing } from './footings';
import { WALL, type WallPiece } from './wallLayout';

const WORD = 'SAÍDA';
const WIDTH = 256;
const HEIGHT = 80;
const ARROWS = [
  { up: 2.45, aside: 0.36, tilt: 0.06, isLeft: false },
  { up: 1.98, aside: -0.36, tilt: -0.05, isLeft: true },
  { up: 1.51, aside: 0.36, tilt: -0.08, isLeft: false },
  { up: 1.04, aside: -0.36, tilt: 0.07, isLeft: true },
];

function paintArrows(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT * 2;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot paint the signpost');
  for (const [row, isLeft] of [false, true].entries()) {
    const top = row * HEIGHT;
    const across = (x: number): number => (isLeft ? WIDTH - x : x);
    pen.beginPath();
    for (const [x, y] of [[6, 8], [206, 8], [250, HEIGHT / 2], [206, HEIGHT - 8], [6, HEIGHT - 8]]) pen.lineTo(across(x), top + y);
    pen.closePath();
    pen.fillStyle = '#ffd34d';
    pen.strokeStyle = '#1b1230';
    pen.lineWidth = 8;
    pen.lineJoin = 'round';
    pen.fill();
    pen.stroke();
    drawText(pen, WORD, { x: across(112), y: top + 57, height: 34, color: '#1b1230', weight: 6.5, center: true, fit: 168 });
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function signpostSpot(level: Level, pieces: readonly WallPiece[], footings: readonly Footing[]): Footing {
  const isBesideBlock = ({ x, z }: WallPiece): boolean =>
    [-1, 1].some((across) => [-1, 1].some((along) => isSolid(level, cellAt(level.size, x + across * (MAZE.cell / 2), z + along * (MAZE.cell / 2)))));
  const behind = pieces.filter((piece) => piece.shape === 'post' && piece.z < 0 && !isBesideBlock(piece));
  behind.sort((one, other) => Math.hypot(one.x, one.z) - Math.hypot(other.x, other.z));
  for (const { x, z } of behind) {
    const footing = footings.find((place) => place.x === x && place.z === z);
    if (footing) return footing;
  }
  throw new Error('This maze has no corner for the signpost');
}

export class Signpost {
  readonly group = new Group();
  private readonly owned = new Owned();

  constructor(level: Level, pieces: readonly WallPiece[], footings: readonly Footing[], wood: Mesh['material']) {
    const { x, z, top } = signpostSpot(level, pieces, footings);
    const pole = new Mesh(this.owned.keep(new ShapeBuilder().cylinder(0.07, 0.09, 2.5, 6, 0x8a5a33, { at: [0, 1.25, 0] }).build()), wood);
    pole.castShadow = true;
    const material = this.owned.keep(new MeshLambertMaterial({ map: this.owned.keep(paintArrows()), alphaTest: 0.5 }));
    for (const { up, aside, tilt, isLeft } of ARROWS) {
      const plane = this.owned.keep(new PlaneGeometry(1.3, 0.41));
      const uv = plane.getAttribute('uv');
      for (let corner = 0; corner < uv.count; corner++) uv.setY(corner, uv.getY(corner) / 2 + (isLeft ? 0 : 0.5));
      const board = new Mesh(plane, material);
      board.position.set(aside, up, 0.12);
      board.rotation.set(-CAMERA_TILT / 2, 0, tilt);
      this.group.add(board);
    }
    this.group.add(pole);
    this.group.position.set(x, top + WALL.height * 0.8, z);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
