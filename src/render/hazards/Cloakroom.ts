import type { Material } from 'three';
import { CAST, type Role, type RoleId } from '../../characters/cast';
import { CharacterModel } from '../../characters/CharacterModel';
import { Flock } from '../../characters/Flock';
import type { Sculpt } from '../../characters/Sculpt';

export class Cloakroom {
  private readonly sculpts = new Map<RoleId, Sculpt>();

  constructor(readonly material: Material) {}

  single(id: RoleId): CharacterModel {
    const { bones, morphs, height } = this.role(id);
    const model = new CharacterModel(this.sculpt(id), this.material, bones, morphs);
    model.mesh.position.y = height;
    model.mesh.receiveShadow = true;
    return model;
  }

  flock(id: RoleId, count: number): Flock {
    const { bones, morphs } = this.role(id);
    return new Flock(this.sculpt(id), this.material, bones, morphs, count);
  }

  private role(id: RoleId): Role {
    return CAST[id];
  }

  private sculpt(id: RoleId): Sculpt {
    const known = this.sculpts.get(id);
    if (known) return known;
    const sculpt = this.role(id).sculpt();
    this.sculpts.set(id, sculpt);
    return sculpt;
  }
}
