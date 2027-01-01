import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, Vector3 } from 'three';
import { nextRandom } from '../../sim/random';
import { Owned } from '../core/Owned';

export const RAIN_OPACITY = 0.14;
const ROOM = { side: 36, height: 10 };
const STREAK = { width: 0.035, length: 0.8, lean: 0.1 };
const CORNERS = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]] as const;
const FALL = 11;

const VERTEX = `
attribute vec3 seat;
uniform vec3 focus;
uniform float seconds;
void main() {
  vec3 room = vec3(${ROOM.side.toFixed(1)}, ${ROOM.height.toFixed(1)}, ${ROOM.side.toFixed(1)});
  vec3 drop = mod(seat - vec3(focus.x, seconds * ${FALL.toFixed(1)}, focus.z), room) - vec3(room.x * 0.5, 0.0, room.z * 0.5);
  gl_Position = projectionMatrix * viewMatrix * vec4(position + drop + focus, 1.0);
}`;

const FRAGMENT = `
uniform vec3 color;
void main() {
  gl_FragColor = vec4(color, ${RAIN_OPACITY});
  #include <colorspace_fragment>
}`;

export class Rain {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly owned = new Owned();

  constructor(drops: number, seed: number) {
    const random = { seed };
    const [positions, seats]: [number[], number[]] = [[], []];
    for (let drop = 0; drop < drops; drop++) {
      const seat = [nextRandom(random) * ROOM.side, nextRandom(random) * ROOM.height, nextRandom(random) * ROOM.side];
      for (const [side, up] of CORNERS) {
        positions.push(side * STREAK.width * 0.5 + up * STREAK.lean, up * STREAK.length, 0);
        seats.push(...seat);
      }
    }
    const geometry = this.owned.keep(new BufferGeometry());
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('seat', new BufferAttribute(new Float32Array(seats), 3));
    const uniforms = { focus: { value: new Vector3() }, seconds: { value: 0 }, color: { value: new Color(0xf4f6ff) } };
    this.mesh = new Mesh(geometry, this.owned.keep(new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false })));
    this.mesh.frustumCulled = false;
  }

  update({ x, y, z }: Vector3, seconds: number, isFalling: boolean): void {
    this.mesh.visible = isFalling;
    const { focus, seconds: clock } = this.mesh.material.uniforms;
    focus.value.set(x, y, z);
    clock.value = seconds % ROOM.height;
  }

  dispose(): void {
    this.owned.dispose();
  }
}
