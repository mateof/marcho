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

const LOWEST_ROOF = '0.3';

const COATS = `
attribute float paint;
attribute vec3 coat;
attribute vec3 tiles;
attribute vec2 fold;`;

const PAINT = `
vColor.rgb *= mix(mix(vec3(1.0), coat, step(0.5, paint)), tiles, step(1.5, paint));`;

const LEVEL = `
objectNormal = mix(objectNormal, vec3(0.0, 1.0, 0.0), step(1.5, paint) * step(${LOWEST_ROOF}, position.y) * step(0.0, fold.y) * fold.x);`;

const FOLD = `
float lid = fold.y + mix((paint - 2.0) * 0.025, 0.07, step(abs(paint - 1.25), 0.1));
transformed.y = mix(transformed.y, fold.y < 0.0 ? -transformed.y * fold.y : min(transformed.y, lid), fold.x);`;

export interface ToyOptions {
  dips?: boolean;
  isTown?: boolean;
  glowShare?: { value: number };
}

export const LOWEST_SHARE = 0.24;

export function createToyMaterial({ dips = false, isTown = false, glowShare = { value: 1 } }: ToyOptions = {}): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { rimColor: { value: RIM }, duskColor: { value: DUSK }, glowShare });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float glow;\nvarying float vGlow;${dips ? '\nattribute float dip;' : ''}${isTown ? COATS : ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${isTown ? LEVEL : ''}`)
      .replace('#include <color_vertex>', `#include <color_vertex>${isTown ? PAINT : ''}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvGlow = glow;${dips ? `\ntransformed.y *= mix(1.0, ${LOWEST_SHARE.toFixed(2)}, dip);` : ''}${isTown ? FOLD : ''}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform vec3 rimColor;\nuniform vec3 duskColor;\nuniform float glowShare;')
      .replace('#include <emissivemap_fragment>', FINISH);
  };
  material.customProgramCacheKey = () => `toy-${dips}-${isTown}`;
  return material;
}
