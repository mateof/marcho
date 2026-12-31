import { CircleGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, PerspectiveCamera, Scene, type Texture } from 'three';
import { Animator } from '../characters/animation/Animator';
import { clipsOf, createCharacter, trinketsOf } from '../characters/cast';
import type { CharacterModel } from '../characters/CharacterModel';
import { createCharacterMaterial } from '../characters/characterMaterial';
import { TrinketModels } from '../characters/TrinketModels';
import type { Entrant } from './actors/Players';
import { Owned } from './core/Owned';
import { PALETTE } from './core/palette';
import { ShapeBuilder } from './core/ShapeBuilder';
import { createToyMaterial } from './core/toyMaterial';
import { Vision } from './core/Vision';
import { cow, haystack, horreo, oak } from './maze/landmarks/corredoira';
import { bunting } from './maze/landmarks/praza';

const FIELD = 28;
const TALL = 2.35;
const WIDE = 1.75;
const EYE = 0.95;
const GESTURE_EVERY = 6;
const SWING = 0.35;
const DUSK = 0x4a3580;

export interface Area {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function distanceFor(aspect: number): number {
  const up = Math.tan((FIELD * Math.PI) / 360);
  return Math.max(TALL / 2 / up, WIDE / 2 / (up * aspect));
}

export class Showroom {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FIELD, 1, 0.1, 120);
  isReduced = false;
  private readonly owned = new Owned();
  private readonly holder = new Group();
  private readonly trinkets: TrinketModels;
  private readonly material;
  private readonly sun = new DirectionalLight(0xffe2b8, 2.6);
  private model: CharacterModel | null = null;
  private animator: Animator<string> | null = null;
  private clips: ReturnType<typeof clipsOf> = {};
  private entrant: Entrant | null = null;
  private seconds = 0;
  private sinceGesture = 0;

  constructor(atlas: Texture) {
    this.material = this.owned.keep(createCharacterMaterial(atlas));
    this.trinkets = new TrinketModels(this.material);
    const vision = this.owned.keep(new Vision(1));
    const toy = this.owned.keep(createToyMaterial(vision.uniforms, { reach: 'seen' }));
    this.scene.background = new Color(DUSK);
    this.scene.fog = new Fog(DUSK, 9, 34);
    const back = new DirectionalLight(0xb79bff, 1.3);
    back.position.set(2.5, 2, -3);
    this.sun.position.set(-3.2, 4.8, 4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.normalBias = 0.02;
    Object.assign(this.sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
    const ground = new Mesh(this.owned.keep(new CircleGeometry(60, 48).rotateX(-Math.PI / 2)), this.owned.keep(createCharacterMaterial(null)));
    ground.material.vertexColors = false;
    ground.material.color.set(0x6b56a8);
    ground.position.y = -0.16;
    const threshing = new ShapeBuilder().cylinder(1.35, 1.42, 0.16, 28, PALETTE.cal, { at: [0, -0.08, 0] });
    for (let index = 0; index < 14; index++) {
      const turn = (index / 14) * Math.PI * 2;
      threshing.box([0.52, 0.2, 0.2], index % 2 ? 0xd9c7e8 : 0xc4aede, { at: [Math.sin(turn) * 1.42, -0.08, Math.cos(turn) * 1.42], turn: [0, turn, 0] }, 0.04);
    }
    horreo(threshing, -6.4, -9);
    haystack(threshing, 5.6, -7.6);
    cow(threshing, 8.4, -9.4, -1);
    for (const [x, z, size] of [[-12, -14, 1.5], [-2.4, -15, 1.3], [11.5, -15, 1.7], [3.6, -17, 1.4]]) oak(threshing, x, z, size);
    bunting(threshing, 0, -5.4, 11, 3.6);
    const eira = new Mesh(this.owned.keep(threshing.build()), toy);
    ground.receiveShadow = true;
    eira.receiveShadow = true;
    this.holder.add(this.trinkets.group);
    this.scene.add(new HemisphereLight(0xfff0e0, 0x8a70c8, 1.9), this.sun, back, ground, eira, this.holder);
  }

  show({ role, outfit }: Entrant): void {
    const isSame = this.entrant?.role === role && JSON.stringify(this.entrant.outfit) === JSON.stringify(outfit);
    if (isSame) return;
    const isNewcomer = this.entrant?.role !== role;
    this.model?.dispose();
    this.entrant = { role, outfit };
    this.model = createCharacter(role, this.material, outfit, 'close');
    this.model.mesh.castShadow = true;
    this.model.mesh.receiveShadow = true;
    this.clips = clipsOf(role, outfit);
    this.animator = new Animator(this.model, this.clips, isNewcomer ? 'gesture' : 'idle');
    this.sinceGesture = 0;
    this.holder.add(this.model.mesh);
  }

  frame(area: Area, screen: Area): void {
    const width = Math.max(1, area.width);
    const height = Math.max(1, area.height);
    this.camera.aspect = width / height;
    const distance = distanceFor(this.camera.aspect);
    this.camera.position.set(0, EYE + distance * 0.13, distance);
    this.camera.lookAt(0, EYE, 0);
    this.camera.setViewOffset(width, height, screen.left - area.left, screen.top - area.top, screen.width, screen.height);
  }

  update(delta: number): void {
    const { animator, entrant } = this;
    if (!animator || !entrant) return;
    this.seconds += delta;
    this.sinceGesture += delta;
    if (animator.finished) animator.play('idle');
    if (this.sinceGesture > GESTURE_EVERY && !this.isReduced) {
      this.sinceGesture = 0;
      animator.play('gesture');
    }
    animator.update(delta);
    this.holder.rotation.y = this.isReduced ? 0.2 : 0.12 + Math.sin(this.seconds * 0.7) * SWING;
    const { loops, seconds } = this.clips[animator.playing];
    this.trinkets.show(trinketsOf(entrant.role, animator.playing, loops ? animator.time % seconds : animator.time));
  }

  dispose(): void {
    this.model?.dispose();
    this.trinkets.dispose();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.owned.dispose();
    this.scene.clear();
  }
}
