import { CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { drawText } from '../../lettering/drawText';
import { CAMERA_TILT } from '../CameraRig';
import { Owned } from '../core/Owned';
import { ShapeBuilder } from '../core/ShapeBuilder';
import { addVision } from '../core/toyMaterial';
import type { VisionUniforms } from '../core/Vision';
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

export function signpostSpot(pieces: readonly WallPiece[]): WallPiece {
  const behind = pieces.filter(({ shape, x, z }) => shape === 'post' && x < 0 && z < 0);
  return behind.reduce((nearest, post) => (Math.hypot(post.x, post.z) < Math.hypot(nearest.x, nearest.z) ? post : nearest));
}

export class Signpost {
  readonly group = new Group();
  private readonly owned = new Owned();

  constructor(pieces: readonly WallPiece[], wood: Mesh['material'], vision: VisionUniforms) {
    const { x, z } = signpostSpot(pieces);
    const pole = new Mesh(this.owned.keep(new ShapeBuilder().cylinder(0.07, 0.09, 2.5, 6, 0x8a5a33, { at: [0, 1.25, 0] }).build()), wood);
    pole.castShadow = true;
    const material = this.owned.keep(new MeshLambertMaterial({ map: this.owned.keep(paintArrows()), alphaTest: 0.5 }));
    material.onBeforeCompile = (shader) => addVision(shader, vision, 'seen');
    material.customProgramCacheKey = () => 'signpost';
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
    this.group.position.set(x, WALL.height * 0.8, z);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
