import { Color, MeshLambertMaterial } from 'three';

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
  dips?: boolean;
  glowShare?: { value: number };
}

export const LOWEST_SHARE = 0.24;

export function createToyMaterial({ dips = false, glowShare = { value: 1 } }: ToyOptions = {}): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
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
  material.customProgramCacheKey = () => `toy-${dips}`;
  return material;
}
