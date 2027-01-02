import {
  AmbientLight,
  Box3,
  DirectionalLight,
  HemisphereLight,
  type Material,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { poseAt } from '../characters/animation/Animator';
import { paintAtlas } from '../characters/atlas';
import { CAST, clipsOf, createCharacter, isPlayer, lookOf, ROLE_IDS, type RoleId } from '../characters/cast';
import { createCharacterMaterial } from '../characters/characterMaterial';
import type { Outfit } from '../characters/wardrobe/pieces';

export type Framing = 'face' | 'whole';

export interface Sitter {
  id: string;
  look?: number;
  outfit?: Outfit;
  framing: Framing;
}

const PIXELS = { face: 192, whole: 320 };
const FIELD = 26;
const FACE = { height: 0.78, middle: 1.13 };
const MARGIN = 1.06;
const PROBE = 64;

interface Crop {
  share: number;
  across?: number;
  down?: number;
}

const BUST: Crop = { share: 0.6 };
const WHOLE: Crop = { share: 1, down: 0.5 };
const CROPS: Partial<Record<RoleId, Crop>> = {
  chelo: { share: 0.5, across: 0.6, down: 0.4 },
  centola: { share: 0.5, down: 0.16 },
  polbo: { share: 0.92, down: 0.45 },
  cans: { share: 0.6 },
  faisca: { share: 0.6 },
  roque: { share: 0.6 },
  peliqueiro: { share: 0.66 },
  fuco: { share: 0.36, down: 0.27 },
  necoras: { share: 0.8, down: 0.4 },
  lector: { share: 0.52, across: 0.68, down: 0.26 },
  luces: { share: 0.68, across: 0.6, down: 0.32 },
  navallas: { share: 0.7, down: 0.32 },
  saba: { share: 0.72, down: 0.36 },
  ferreiro: { share: 0.56, across: 0.6 },
  guerreiro: { share: 0.56, across: 0.4 },
  arqueologa: { share: 0.86 },
  gargola: { share: 0.62, down: 0.3 },
  paraugas: { share: 1, down: 0.5 },
  guia: { share: 0.62, across: 0.52, down: 0.34 },
};
const POSES: Partial<Record<RoleId, readonly [clip: string, seconds: number]>> = { refacho: ['run', 0.1], boladenadal: ['run', 0], luces: ['low', 0.3], sebesaurio: ['warning', 0.4], quico: ['sure', 0.8], herminia: ['idle', 1], polbo: ['watching', 0.5], navallas: ['out', 0.5], charcos: ['burst', 0.12], saba: ['drop', 0.3], nasas: ['snap', 0.3], moa: ['run', 0.1], arqueologa: ['watching', 0], guerreiro: ['run', 0.42], paraugas: ['out', 0.5], gargola: ['burp', 0.3] };

const STAND_INS: Partial<Record<RoleId, RoleId>> = { vento: 'refacho', muino: 'moa', bola: 'boladenadal' };

function roleOf({ id, look }: Sitter): RoleId | null {
  const role = ROLE_IDS.find((known) => known === id);
  return role ? lookOf(STAND_INS[role] ?? role, look) : null;
}

export class PortraitStudio {
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FIELD, 1, 0.1, 60);
  private readonly material: Material = createCharacterMaterial(paintAtlas());

  constructor() {
    const sun = new DirectionalLight(0xffe2b8, 2.6);
    sun.position.set(-3.2, 4.8, 5);
    const back = new DirectionalLight(0xb79bff, 1.6);
    back.position.set(2.5, 2, -3);
    this.scene.add(new HemisphereLight(0xfff0e0, 0x8a70c8, 1.9), new AmbientLight(0xffffff, 0.25), sun, back);
  }

  draw(sitter: Sitter, width: number, height: number, pose?: readonly [clip: string, seconds: number]): HTMLCanvasElement | null {
    const role = roleOf(sitter);
    if (!role) return null;
    const outfit = isPlayer(role) ? sitter.outfit : undefined;
    const model = createCharacter(role, this.material, outfit, 'close');
    const clips = clipsOf(role, outfit);
    const [name, seconds] = pose ?? POSES[role] ?? [Object.keys(clips)[0], 0.4];
    model.show(poseAt(clips[name] ?? Object.values(clips)[0], seconds));
    this.scene.add(model.mesh);
    model.mesh.updateMatrixWorld(true);
    this.aim(sitter.framing === 'face' && isPlayer(role) ? null : new Box3().setFromObject(model.mesh, true), width / height);
    if (sitter.framing === 'face' && !isPlayer(role)) this.closeIn(CROPS[role] ?? (CAST[role].family === 'neighbour' ? BUST : WHOLE));
    this.renderer.setSize(width, height, false);
    this.renderer.render(this.scene, this.camera);
    this.camera.clearViewOffset();
    model.dispose();
    return this.renderer.domElement;
  }

  private closeIn({ share, across = 0.5, down }: Crop): void {
    const box = this.visibleBox();
    if (!box) return;
    const wide = box.right - box.left;
    const tall = box.bottom - box.top;
    const side = Math.max(wide, tall) * share * MARGIN;
    const top = down === undefined ? box.top - side * (MARGIN - 1) : box.top + tall * down - side / 2;
    this.camera.setViewOffset(PROBE, PROBE, box.left + wide * across - side / 2, top, side, side);
  }

  private visibleBox(): { left: number; right: number; top: number; bottom: number } | null {
    this.renderer.setSize(PROBE, PROBE, false);
    this.renderer.render(this.scene, this.camera);
    const gl = this.renderer.getContext();
    const pixels = new Uint8Array(PROBE * PROBE * 4);
    gl.readPixels(0, 0, PROBE, PROBE, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const seen = Array.from({ length: PROBE * PROBE }, (_, index) => index).filter((index) => pixels[index * 4 + 3] > 40);
    if (seen.length === 0) return null;
    const columns = seen.map((index) => index % PROBE);
    const rows = seen.map((index) => PROBE - 1 - Math.floor(index / PROBE));
    return { left: Math.min(...columns), right: Math.max(...columns) + 1, top: Math.min(...rows), bottom: Math.max(...rows) + 1 };
  }

  private aim(box: Box3 | null, aspect: number): void {
    const size = box ? box.getSize(new Vector3()) : new Vector3(0, FACE.height, 0);
    const middle = box ? box.getCenter(new Vector3()) : new Vector3(0, FACE.middle, 0);
    const tall = Math.max(size.y + size.z * 0.3, (size.x + size.z * 0.3) / aspect) * MARGIN;
    const distance = tall / (2 * Math.tan((FIELD * Math.PI) / 360)) + size.z / 2;
    this.camera.aspect = aspect;
    this.camera.position.set(middle.x + distance * 0.16, middle.y + distance * 0.2, middle.z + distance * 0.96);
    this.camera.lookAt(middle);
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

function keyOf({ id, look = 0, outfit, framing }: Sitter): string {
  return [id, look, framing, ...(outfit ? Object.values(outfit) : [])].join(' ');
}

const onceTheScreenIsDrawn = (run: () => void): number => requestAnimationFrame(() => requestAnimationFrame(run));

export class Portraits {
  private studio: PortraitStudio | null = null;
  private readonly pictures = new Map<string, string>();
  private readonly waiting = new Map<HTMLImageElement, Sitter>();
  private isPainting = false;

  show(image: HTMLImageElement, sitter: Sitter): void {
    const key = keyOf(sitter);
    if (image.dataset.sitter === key) return;
    image.dataset.sitter = key;
    const known = this.pictures.get(key);
    if (known !== undefined) {
      this.waiting.delete(image);
      image.src = known;
      return;
    }
    this.waiting.set(image, sitter);
    if (this.isPainting) return;
    this.isPainting = true;
    onceTheScreenIsDrawn(() => this.paintNext());
  }

  rest(): void {
    for (const image of this.waiting.keys()) delete image.dataset.sitter;
    this.waiting.clear();
    this.studio?.dispose();
    this.studio = null;
  }

  private paintNext(): void {
    const next = this.waiting.entries().next();
    if (next.done) {
      this.isPainting = false;
      return;
    }
    const [image, sitter] = next.value;
    this.waiting.delete(image);
    requestAnimationFrame(() => this.paintNext());
    try {
      image.src = this.paint(sitter);
    } catch (error) {
      console.warn('A portrait could not be painted', error);
      delete image.dataset.sitter;
    }
  }

  private paint(sitter: Sitter): string {
    const key = keyOf(sitter);
    const known = this.pictures.get(key);
    if (known !== undefined) return known;
    const pixels = PIXELS[sitter.framing];
    this.studio ??= new PortraitStudio();
    const picture = this.studio.draw(sitter, pixels, pixels)?.toDataURL('image/webp', 0.9) ?? '';
    this.pictures.set(key, picture);
    return picture;
  }
}
