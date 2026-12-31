import { Color, MeshLambertMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { REMEMBERED_SHARE, type VisionUniforms } from './Vision';

export type Reach = 'remembered' | 'seen';

export const VISION_VERTEX_HEAD = 'varying vec3 vPlace;';
export const VISION_VERTEX = `
vec4 maskPlace = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
maskPlace = instanceMatrix * maskPlace;
#endif
vPlace = (modelMatrix * maskPlace).xyz;
`;
export const VISION_FRAGMENT_HEAD = `
varying vec3 vPlace;
uniform vec2 visionCentre;
uniform float visionRadius;
uniform sampler2D exploredMap;
uniform float mazeHalf;
uniform vec3 inkColor;
vec3 throughVision(vec3 color, float share) {
  float away = distance(vPlace.xz, visionCentre);
  float inside = 1.0 - smoothstep(visionRadius - 1.1, visionRadius, away);
  vec2 spot = (vPlace.xz + mazeHalf) / (2.0 * mazeHalf);
  float known = texture2D(exploredMap, spot).r * step(0.0, spot.x) * step(spot.x, 1.0) * step(0.0, spot.y) * step(spot.y, 1.0);
  float lit = max(inside, known * share);
  float rim = smoothstep(visionRadius - 0.42, visionRadius - 0.2, away) * (1.0 - smoothstep(visionRadius - 0.2, visionRadius, away));
  return mix(inkColor, color, lit) + vec3(1.0, 0.72, 0.42) * rim * 0.32;
}
`;

const HIDE_UNSEEN = 'if (distance(vPlace.xz, visionCentre) > visionRadius) discard;';

const HIDE_TALL = 'if (vPlace.y > 1.5 && distance(vPlace.xz, visionCentre) > visionRadius) discard;';

const RIM = new Color(0xffe3c2);
const DUSK = new Color(0x6a4fa8);

const FINISH = `
#include <emissivemap_fragment>
float facing = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
float above = clamp(normal.y * 0.6 + 0.5, 0.0, 1.0);
totalEmissiveRadiance += diffuseColor.rgb * vGlow * glowShare;
totalEmissiveRadiance += rimColor * smoothstep(0.62, 1.0, facing) * above * 0.2 * (0.35 + diffuseColor.rgb);
totalEmissiveRadiance += duskColor * diffuseColor.rgb * (1.0 - above) * 0.2;
`;

export interface ToyOptions {
  reach: Reach;
  dips?: boolean;
  glowShare?: { value: number };
}

export const LOWEST_SHARE = 0.24;

export function addVision(shader: WebGLProgramParametersWithUniforms, vision: VisionUniforms, reach: Reach): void {
  Object.assign(shader.uniforms, vision);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VISION_VERTEX_HEAD}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${VISION_VERTEX}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${VISION_FRAGMENT_HEAD}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${reach === 'seen' ? HIDE_UNSEEN : HIDE_TALL}`)
    .replace(
      '#include <opaque_fragment>',
      `outgoingLight = throughVision(outgoingLight, ${reach === 'seen' ? '0.0' : REMEMBERED_SHARE.toFixed(2)});\n#include <opaque_fragment>`,
    );
}

export function createToyMaterial(vision: VisionUniforms, { reach, dips = false, glowShare = { value: 1 } }: ToyOptions): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    addVision(shader, vision, reach);
    Object.assign(shader.uniforms, { rimColor: { value: RIM }, duskColor: { value: DUSK }, glowShare });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float glow;\nvarying float vGlow;${dips ? '\nattribute float dip;' : ''}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvGlow = glow;${dips ? `\ntransformed.y *= mix(1.0, ${LOWEST_SHARE.toFixed(2)}, dip);` : ''}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform vec3 rimColor;\nuniform vec3 duskColor;\nuniform float glowShare;')
      .replace('#include <emissivemap_fragment>', FINISH);
  };
  material.customProgramCacheKey = () => `toy-${reach}-${dips}`;
  return material;
}
