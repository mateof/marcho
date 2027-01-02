import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';
import { EFFECTS, WARN_TICKS } from '../../sim/tricks/tables';
import { MAZE } from '../../sim/tuning';
import type { MatchState } from '../../sim/types';
import type { CameraRig } from '../CameraRig';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import type { Point } from './EdgeMarks';

export interface Blot extends Point {
  radius: number;
}

export interface Clearing extends Point {
  radius: number;
}

const CLEAR_CELLS = 2;
const BLOTS = [
  { x: 0, y: 0.16, radius: 0.21 },
  { x: 0.62, y: 0, radius: 0.19 },
  { x: 1, y: 0.4, radius: 0.19 },
  { x: 0.9, y: 1, radius: 0.21 },
  { x: 0.1, y: 0.86, radius: 0.21 },
] as const;
const RUNS_DOWN = 0.12;
const PEEKS = 0.35;
const SPLASHES_IN = 14;
const FADE_TICKS = 40;

export function blotsOn(width: number, height: number, grown: number, drained: number): Blot[] {
  const unit = Math.sqrt(width * height);
  return BLOTS.map(({ x, y, radius }) => ({
    x: x * width,
    y: (y + drained * RUNS_DOWN) * height,
    radius: radius * unit * grown * (1 - drained ** 3),
  }));
}

export function isUnderInk({ x, y }: Point, blots: readonly Blot[], clearing: Clearing): boolean {
  return Math.hypot(x - clearing.x, y - clearing.y) > clearing.radius && blots.some((blot) => Math.hypot(x - blot.x, y - blot.y) < blot.radius);
}

const FRAGMENT = `
uniform vec3 blots[${BLOTS.length}];
uniform vec3 clearing;
uniform vec2 screen;
uniform vec3 ink;
uniform vec3 rim;
uniform float strength;
varying vec2 vShare;
void main() {
  vec2 at = vShare * screen;
  float inside = -1e4;
  for (int index = 0; index < ${BLOTS.length}; index++) {
    vec3 blot = blots[index];
    vec2 off = at - blot.xy;
    float lobes = sin(atan(off.y, off.x) * 6.0 + float(index) * 2.1);
    inside = max(inside, blot.z * (0.93 + 0.07 * lobes) - length(off));
  }
  inside = min(inside, length(at - clearing.xy) - clearing.z);
  float alpha = smoothstep(0.0, 1.5, inside) * strength;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(mix(rim, ink, smoothstep(3.0, 6.0, inside)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class InkLayer {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  isStill = false;
  private readonly owned = new Owned();
  private readonly blots = BLOTS.map(() => new Vector3());
  private grown = 0;
  private drained = 0;

  constructor(private readonly own = 0) {
    const material = this.owned.keep(
      new ShaderMaterial({
        vertexShader: 'varying vec2 vShare;\nvoid main() {\n  vShare = vec2(position.x + 1.0, 1.0 - position.y) * 0.5;\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}',
        fragmentShader: FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          blots: { value: this.blots },
          clearing: { value: new Vector3() },
          screen: { value: new Vector2(1, 1) },
          ink: { value: new Color(PALETTE.ink) },
          rim: { value: new Color(PALETTE.iron) },
          strength: { value: 1 },
        },
      }),
    );
    this.mesh = new Mesh(this.owned.keep(new PlaneGeometry(2, 2)), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
    this.mesh.visible = false;
  }

  update({ players, tricks }: MatchState, me: { x: number; y: number; z: number }, { camera, size: [width, height], unitsPerPixel }: CameraRig, delta: number): void {
    const { inked } = players[this.own].effects;
    const coming = tricks?.threats.find(({ trick, victim }) => trick === 'tinta' && victim === this.own);
    const share = inked > 0 ? 1 : coming ? PEEKS * (1 - coming.ticksLeft / WARN_TICKS.tinta) : 0;
    this.mesh.visible = share > 0;
    if (share === 0) {
      this.grown = 0;
      this.drained = 0;
      return;
    }
    const left = inked > 0 ? inked / EFFECTS.inked.ticks : 1;
    const step = this.isStill ? 1 : Math.min(1, delta * SPLASHES_IN);
    this.grown += (share - this.grown) * step;
    this.drained = this.isStill ? 0 : this.drained + (1 - left - this.drained) * step;
    const { x, y } = new Vector3(me.x, me.y, me.z).project(camera);
    const { uniforms } = this.mesh.material;
    blotsOn(width, height, this.grown, this.drained).forEach((blot, index) => this.blots[index].set(blot.x, blot.y, blot.radius));
    uniforms.clearing.value.set(((x + 1) / 2) * width, ((1 - y) / 2) * height, (CLEAR_CELLS * MAZE.cell) / unitsPerPixel);
    uniforms.screen.value.set(width, height);
    uniforms.strength.value = this.isStill && inked > 0 ? Math.min(1, inked / FADE_TICKS) : 1;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
