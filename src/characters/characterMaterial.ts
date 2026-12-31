import { Color, MeshLambertMaterial, type Texture } from 'three';

const RIM = new Color(0xffe3c2);
const DUSK = new Color(0x6a4fa8);

const FINISH = `
#include <emissivemap_fragment>
float facing = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
float above = clamp(normal.y * 0.6 + 0.5, 0.0, 1.0);
float edge = smoothstep(0.62, 1.0, facing);
totalEmissiveRadiance += diffuseColor.rgb * vGlow;
totalEmissiveRadiance += rimColor * edge * above * 0.34 * (0.35 + diffuseColor.rgb);
totalEmissiveRadiance += duskColor * diffuseColor.rgb * (1.0 - above) * 0.22;
`;

export function createCharacterMaterial(prints: Texture | null): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, map: prints });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = { value: RIM };
    shader.uniforms.duskColor = { value: DUSK };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform vec3 rimColor;\nuniform vec3 duskColor;')
      .replace('#include <emissivemap_fragment>', FINISH);
  };
  material.customProgramCacheKey = () => 'character';
  return material;
}
