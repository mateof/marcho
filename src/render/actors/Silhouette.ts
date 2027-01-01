import { GreaterDepth, MeshBasicMaterial, ReplaceStencilOp, SkinnedMesh } from 'three';
import type { CharacterModel } from '../../characters/CharacterModel';
import { Owned } from '../core/Owned';
import { PALETTE, PLAYER_COLOURS } from '../core/palette';

export const COVERS_ORDER = -2;
export const SILHOUETTE_STENCIL = 1;
const SILHOUETTE_ORDER = -1;
const RIM = 0.045;

function flat(color: number, grown: number): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ color, depthFunc: GreaterDepth, depthWrite: false, stencilWrite: true, stencilRef: SILHOUETTE_STENCIL, stencilZPass: ReplaceStencilOp });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `transformed += normalize(objectNormal) * ${grown.toFixed(3)};\n#include <project_vertex>`);
  };
  material.customProgramCacheKey = () => `silhouette-${grown}`;
  return material;
}

export class Silhouette {
  private readonly owned = new Owned();
  private readonly layers: SkinnedMesh[];

  constructor({ mesh }: CharacterModel, seat = 0) {
    this.layers = [flat(PALETTE.ink, RIM), flat(PLAYER_COLOURS[seat % PLAYER_COLOURS.length], 0)].map((material, index) => {
      const layer = new SkinnedMesh(mesh.geometry, this.owned.keep(material));
      layer.bind(mesh.skeleton, mesh.bindMatrix);
      layer.morphTargetInfluences = mesh.morphTargetInfluences;
      layer.morphTargetDictionary = mesh.morphTargetDictionary;
      layer.frustumCulled = false;
      layer.renderOrder = SILHOUETTE_ORDER + index * 0.1;
      mesh.add(layer);
      return layer;
    });
  }

  dispose(): void {
    for (const layer of this.layers) layer.removeFromParent();
    this.owned.dispose();
  }
}
