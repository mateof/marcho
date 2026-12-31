import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { VISION_FRAGMENT_HEAD } from '../core/toyMaterial';
import type { VisionUniforms } from '../core/Vision';
import { SEA_LEVEL, SHORE } from './coast';

const VERTEX = `
varying vec3 vPlace;
void main() {
  vec4 place = modelMatrix * vec4(position, 1.0);
  vPlace = place.xyz;
  gl_Position = projectionMatrix * viewMatrix * place;
}`;

const FRAGMENT = `
${VISION_FRAGMENT_HEAD}
uniform float seconds;
uniform float shore;
uniform vec3 deep;
uniform vec3 shallow;
uniform vec3 crest;
float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(chance(cell), chance(cell + vec2(1.0, 0.0)), f.x), mix(chance(cell + vec2(0.0, 1.0)), chance(cell + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = vPlace.xz;
  vec2 past = abs(p) - (mazeHalf - 7.0);
  float away = length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - 7.0 - shore;
  float swell = noise(p * 0.07 + vec2(seconds * 0.09, seconds * 0.05));
  float ripple = noise(p * vec2(0.34, 0.62) + vec2(seconds * 0.22, -seconds * 0.13));
  vec3 color = mix(shallow, deep, smoothstep(-1.0, 26.0, away + swell * 9.0));
  color = mix(color, shallow * 1.12, smoothstep(0.55, 0.75, swell) * 0.35);
  float strokes = smoothstep(0.74, 0.79, ripple) * smoothstep(0.35, 0.7, swell);
  color = mix(color, crest, strokes * 0.5);
  float line = away + sin(seconds * 0.55 + swell * 5.0) * 0.7 + ripple * 1.5;
  float foam = 1.0 - smoothstep(0.7, 1.0, abs(line - 1.0));
  foam = max(foam, (1.0 - smoothstep(0.25, 0.42, abs(line - 3.8))) * 0.55);
  color = mix(color, vec3(0.94, 0.97, 0.93), foam * 0.82);
  gl_FragColor = vec4(throughVision(color, 0.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sea {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;

  constructor(vision: VisionUniforms) {
    const material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        seconds: { value: 0 },
        shore: { value: SHORE - 1.5 },
        deep: { value: new Color(0x1b5f86) },
        shallow: { value: new Color(0x3fa7ad) },
        crest: { value: new Color(0xbfe6df) },
      },
    });
    Object.assign(material.uniforms, vision);
    this.mesh = new Mesh(new PlaneGeometry(900, 900).rotateX(-Math.PI / 2), material);
    this.mesh.position.y = SEA_LEVEL;
  }

  update(seconds: number): void {
    this.mesh.material.uniforms.seconds.value = seconds;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
