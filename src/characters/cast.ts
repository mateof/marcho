import type { Material } from 'three';
import { herminiaClips, quicoClips } from './animation/neighbourClips';
import { playerClips } from './animation/playerClips';
import { polboClips } from './animation/polboClips';
import type { Clip } from './animation/pose';
import { CharacterModel, sculptPerson } from './CharacterModel';
import { POLBO_BONES, sculptPolbo } from './creatures/polbo';
import { sculptHerminia } from './neighbours/herminia';
import { BENCH_HEIGHT, sculptQuico } from './neighbours/quico';
import { PEOPLE, type PersonId } from './people';
import { BODY_BONES, type BoneSpec, NEIGHBOUR_BONES } from './rig';
import type { Detail, Sculpt } from './Sculpt';
import type { Outfit } from './wardrobe/pieces';

export interface Role {
  name: string;
  bones: readonly BoneSpec[];
  clips: Record<string, Clip>;
  height: number;
  sculpt(outfit?: Outfit, detail?: Detail): Sculpt;
}

const player = (id: PersonId): Role => ({
  name: PEOPLE[id].name,
  bones: BODY_BONES,
  clips: playerClips(id, PEOPLE[id].outfit.body),
  height: 0,
  sculpt: (outfit, detail) => sculptPerson(id, outfit, detail),
});

export const CAST = {
  maruxa: player('maruxa'),
  dorinda: player('dorinda'),
  suso: player('suso'),
  herminia: { name: 'Herminia', bones: NEIGHBOUR_BONES, clips: herminiaClips, height: 0, sculpt: (_, detail) => sculptHerminia(detail) },
  quico: { name: 'Quico o Sabido', bones: NEIGHBOUR_BONES, clips: quicoClips, height: BENCH_HEIGHT, sculpt: (_, detail) => sculptQuico(detail) },
  polbo: { name: 'O polbo', bones: POLBO_BONES, clips: polboClips, height: 0, sculpt: (_, detail) => sculptPolbo(detail) },
} satisfies Record<string, Role>;

export type RoleId = keyof typeof CAST;
export const ROLE_IDS = Object.keys(CAST) as RoleId[];
export const isPlayer = (id: RoleId): id is PersonId => id in PEOPLE;

export function clipsOf(id: RoleId, outfit?: Outfit): Record<string, Clip> {
  return isPlayer(id) && outfit ? playerClips(id, outfit.body) : CAST[id].clips;
}

export function createCharacter(id: RoleId, material: Material, outfit?: Outfit, detail?: Detail): CharacterModel {
  const role: Role = CAST[id];
  const model = new CharacterModel(role.sculpt(outfit, detail), material, role.bones);
  model.mesh.position.y = role.height;
  return model;
}
