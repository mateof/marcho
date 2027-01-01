import type { Material } from 'three';
import { dogClips, sebesaurioClips, xabarilClips } from './animation/beastClips';
import { arqueologaClips, ferreiroClips, guerreiroClips, moaClips, muinoClips } from './animation/castroClips';
import { berberechoClips, bolaClips, boladenadalClips, centolaClips, charcosClips, farolClips, lectorClips, lucesClips, mareaClips, nasasClips, navallaClips, necoraClips, ondaClips, pementosClips, percebesClips, refachoClips, sabaClips, ventoClips } from './animation/creatureClips';
import { evaristoClips } from './animation/evaristoClips';
import { folkTrinketsAt } from './animation/folkTrinkets';
import { herminiaClips, quicoClips } from './animation/neighbourClips';
import { type PlayerClip, playerClips } from './animation/playerClips';
import { polboClips } from './animation/polboClips';
import type { Clip } from './animation/pose';
import { gargolaClips, guiaClips, paraugasClips, tunaClips } from './animation/santiagoClips';
import { type Trinket, trinketsAt } from './animation/trinkets';
import { balbinaClips, cheloClips, farrucoClips, fucoClips, monchoClips, peliqueiroClips, remediosClips } from './animation/villagerClips';
import { type DogId, dogBones, sculptDog } from './beasts/dogs';
import { BEAST_MORPHS } from './beasts/frame';
import { sculptSebesaurio, SEBESAURIO_BONES } from './beasts/sebesaurio';
import { sculptXabaril, XABARIL_BONES } from './beasts/xabaril';
import { BEAST_BUDGET, CLOSE_BEAST_BUDGET, CLOSE_CREATURE_BUDGET, CLOSE_FLOCK_BUDGET, CLOSE_TRIANGLE_BUDGET, CREATURE_BUDGET, FLOCK_BUDGET, TRIANGLE_BUDGET } from './budget';
import { CharacterModel, sculptPerson } from './CharacterModel';
import { BERBERECHO_BONES, BERBERECHO_MORPHS, sculptBerberecho } from './creatures/berberecho';
import { BOLA_BONES, BOLA_MORPHS, sculptBola } from './creatures/bola';
import { BOLADENADAL_BONES, BOLADENADAL_MORPHS, sculptBolaDeNadal } from './creatures/boladenadal';
import { CENTOLA_BONES, CENTOLA_MORPHS, sculptCentola } from './creatures/centola';
import { CHARCOS_BONES, CHARCOS_MORPHS, sculptCharcos } from './creatures/charcos';
import { FAROL_BONES, FAROL_MORPHS, sculptFarol } from './creatures/farol';
import { GARGOLA_BONES, GARGOLA_MORPHS, sculptGargola } from './creatures/gargola';
import { LECTOR_BONES, LECTOR_MORPHS, sculptLector } from './creatures/lector';
import { LUCES_BONES, LUCES_MORPHS, sculptLuces } from './creatures/luces';
import { MAREA_BONES, MAREA_MORPHS, sculptMarea } from './creatures/marea';
import { NASAS_BONES, NASAS_MORPHS, sculptNasas } from './creatures/nasas';
import { MOA_BONES, MOA_MORPHS, sculptMoa } from './creatures/moa';
import { MUINO_BONES, MUINO_MORPHS, sculptMuino } from './creatures/muino';
import { NAVALLA_BONES, NAVALLA_MORPHS, sculptNavalla } from './creatures/navalla';
import { NECORA_BONES, NECORA_MORPHS, sculptNecora } from './creatures/necora';
import { ONDA_BONES, ONDA_MORPHS, sculptOnda } from './creatures/onda';
import { PARAUGAS_BONES, PARAUGAS_MORPHS, sculptParaugas } from './creatures/paraugas';
import { PEMENTOS_BONES, PEMENTOS_MORPHS, sculptPementos } from './creatures/pementos';
import { PERCEBES_BONES, PERCEBES_MORPHS, sculptPercebes } from './creatures/percebes';
import { POLBO_BONES, sculptPolbo } from './creatures/polbo';
import { REFACHO_BONES, REFACHO_MORPHS, sculptRefacho } from './creatures/refacho';
import { SABA_BONES, SABA_MORPHS, sculptSaba } from './creatures/saba';
import { sculptVento, VENTO_BONES, VENTO_MORPHS } from './creatures/vento';
import { Flock } from './Flock';
import { MORPHS, PLAYER_MORPHS } from './morphs';
import { sculptArqueologa } from './neighbours/arqueologa';
import { sculptAvelino } from './neighbours/avelino';
import { sculptBalbina } from './neighbours/balbina';
import { CHELO_MORPHS, sculptChelo, VAN_BONES } from './neighbours/chelo';
import { EVARISTO_BONES, EVARISTO_MORPHS, sculptEvaristo } from './neighbours/evaristo';
import { sculptFarruco } from './neighbours/farruco';
import { FERREIRO_MORPHS, sculptFerreiro } from './neighbours/ferreiro';
import { FUCO_MORPHS, sculptFuco } from './neighbours/fuco';
import { sculptGuerreiro } from './neighbours/guerreiro';
import { GUIA_BONES, GUIA_MORPHS, sculptGuia } from './neighbours/guia';
import { sculptHerminia } from './neighbours/herminia';
import { sculptMoncho, sculptPintor } from './neighbours/moncho';
import { sculptPeliqueiro } from './neighbours/peliqueiro';
import { BENCH_HEIGHT, sculptQuico } from './neighbours/quico';
import { sculptRemedios } from './neighbours/remedios';
import { sculptTuna, type TunoId } from './neighbours/tuna';
import { PEOPLE, type PersonId } from './people';
import { BODY_BONES, type BoneSpec, NEIGHBOUR_BONES } from './rig';
import type { Detail, Sculpt } from './Sculpt';
import type { Outfit } from './wardrobe/pieces';

export const FAMILIES = ['player', 'neighbour', 'beast', 'creature', 'flock'] as const;
export type Family = (typeof FAMILIES)[number];

export const BUDGETS: Record<Family, Record<Detail, number>> = {
  player: { race: TRIANGLE_BUDGET, close: CLOSE_TRIANGLE_BUDGET },
  neighbour: { race: TRIANGLE_BUDGET, close: CLOSE_TRIANGLE_BUDGET },
  beast: { race: BEAST_BUDGET, close: CLOSE_BEAST_BUDGET },
  creature: { race: CREATURE_BUDGET, close: CLOSE_CREATURE_BUDGET },
  flock: { race: FLOCK_BUDGET, close: CLOSE_FLOCK_BUDGET },
};

export interface Role {
  name: string;
  family: Family;
  bones: readonly BoneSpec[];
  morphs: readonly string[];
  clips: Record<string, Clip>;
  height: number;
  sculpt(outfit?: Outfit, detail?: Detail): Sculpt;
}

type Drawing = (detail?: Detail) => Sculpt;

const player = (id: PersonId): Role => ({
  name: PEOPLE[id].name,
  family: 'player',
  bones: BODY_BONES,
  morphs: PLAYER_MORPHS,
  clips: playerClips(id, PEOPLE[id].outfit.body),
  height: 0,
  sculpt: (outfit, detail) => sculptPerson(id, outfit, detail),
});

const neighbour = (name: string, draw: Drawing, clips: Record<string, Clip>, change: Partial<Role> = {}): Role => ({
  name,
  family: 'neighbour',
  bones: NEIGHBOUR_BONES,
  morphs: MORPHS,
  clips,
  height: 0,
  sculpt: (_, detail) => draw(detail),
  ...change,
});

const dog = (id: DogId, name: string): Role => neighbour(name, (detail) => sculptDog(id, detail), dogClips, { family: 'beast', bones: dogBones(id), morphs: BEAST_MORPHS });

const creature = (family: Family, name: string, draw: Drawing, clips: Record<string, Clip>, bones: readonly BoneSpec[], morphs: readonly string[]): Role => neighbour(name, draw, clips, { family, bones, morphs });

const tuno = (id: TunoId, name: string): Role => neighbour(name, (detail) => sculptTuna(id, detail), tunaClips);

export const CAST = {
  maruxa: player('maruxa'),
  dorinda: player('dorinda'),
  suso: player('suso'),
  carmina: player('carmina'),
  pura: player('pura'),
  anxo: player('anxo'),
  herminia: neighbour('Herminia', sculptHerminia, herminiaClips),
  avelino: neighbour('Avelino', sculptAvelino, herminiaClips),
  quico: neighbour('Quico o Sabido', sculptQuico, quicoClips, { height: BENCH_HEIGHT }),
  farruco: neighbour('Farruco o gaiteiro', sculptFarruco, farrucoClips),
  balbina: neighbour('Balbina a muiñeira', sculptBalbina, balbinaClips),
  chelo: neighbour('Chelo e a furgoneta', sculptChelo, cheloClips, { bones: VAN_BONES, morphs: CHELO_MORPHS }),
  remedios: neighbour('Remedios a panadeira', sculptRemedios, remediosClips),
  fuco: neighbour('Fuco o percebeiro', sculptFuco, fucoClips, { morphs: FUCO_MORPHS }),
  moncho: neighbour('Moncho o da escada', sculptMoncho, monchoClips),
  pintor: neighbour('Moncho o pintor', sculptPintor, monchoClips),
  evaristo: neighbour('Don Evaristo o indiano', sculptEvaristo, evaristoClips, { bones: EVARISTO_BONES, morphs: EVARISTO_MORPHS }),
  peliqueiro: neighbour('O peliqueiro', sculptPeliqueiro, peliqueiroClips),
  guia: neighbour('O grupo da guía', sculptGuia, guiaClips, { bones: GUIA_BONES, morphs: GUIA_MORPHS }),
  tuna: tuno('tuna', 'A tuna'),
  pandeireta: tuno('pandeireta', 'O da pandeireta'),
  guitarra: tuno('guitarra', 'O da guitarra'),
  xabaril: neighbour('O xabaril turista', sculptXabaril, xabarilClips, { family: 'beast', bones: XABARIL_BONES, morphs: BEAST_MORPHS }),
  sebesaurio: neighbour('O Sebesaurio', sculptSebesaurio, sebesaurioClips, { family: 'beast', bones: SEBESAURIO_BONES, morphs: BEAST_MORPHS }),
  cans: dog('trasno', 'Trasno, can de palleiro'),
  faisca: dog('faisca', 'Faísca, a cadeliña'),
  roque: dog('roque', 'Roque, o canzarrón'),
  polbo: creature('neighbour', 'O polbo', sculptPolbo, polboClips, POLBO_BONES, MORPHS),
  centola: creature('creature', 'A centola', sculptCentola, centolaClips, CENTOLA_BONES, CENTOLA_MORPHS),
  pementos: creature('creature', 'Os pementos', sculptPementos, pementosClips, PEMENTOS_BONES, PEMENTOS_MORPHS),
  lector: creature('creature', 'O lector de prezos', sculptLector, lectorClips, LECTOR_BONES, LECTOR_MORPHS),
  onda: creature('creature', 'A onda', sculptOnda, ondaClips, ONDA_BONES, ONDA_MORPHS),
  refacho: creature('creature', 'O refacho', sculptRefacho, refachoClips, REFACHO_BONES, REFACHO_MORPHS),
  farol: creature('creature', 'O farol lareteiro', sculptFarol, farolClips, FAROL_BONES, FAROL_MORPHS),
  saba: creature('creature', 'A saba do tendal', sculptSaba, sabaClips, SABA_BONES, SABA_MORPHS),
  boladenadal: creature('creature', 'A bóla de Nadal', sculptBolaDeNadal, boladenadalClips, BOLADENADAL_BONES, BOLADENADAL_MORPHS),
  luces: creature('creature', 'As luces', sculptLuces, lucesClips, LUCES_BONES, LUCES_MORPHS),
  gargola: creature('creature', 'A gárgola', sculptGargola, gargolaClips, GARGOLA_BONES, GARGOLA_MORPHS),
  necoras: creature('flock', 'A nécora', sculptNecora, necoraClips, NECORA_BONES, NECORA_MORPHS),
  percebes: creature('flock', 'Os percebes', sculptPercebes, percebesClips, PERCEBES_BONES, PERCEBES_MORPHS),
  berberechos: creature('flock', 'O berberecho', sculptBerberecho, berberechoClips, BERBERECHO_BONES, BERBERECHO_MORPHS),
  marea: creature('flock', 'A marea', sculptMarea, mareaClips, MAREA_BONES, MAREA_MORPHS),
  charcos: creature('flock', 'A pintura fresca', sculptCharcos, charcosClips, CHARCOS_BONES, CHARCOS_MORPHS),
  vento: creature('flock', 'O vento do Orzán', sculptVento, ventoClips, VENTO_BONES, VENTO_MORPHS),
  nasas: creature('flock', 'As nasas', sculptNasas, nasasClips, NASAS_BONES, NASAS_MORPHS),
  bola: creature('flock', 'Os axóuxeres', sculptBola, bolaClips, BOLA_BONES, BOLA_MORPHS),
  paraugas: creature('flock', 'Os paraugas', sculptParaugas, paraugasClips, PARAUGAS_BONES, PARAUGAS_MORPHS),
  navallas: creature('flock', 'As navallas', sculptNavalla, navallaClips, NAVALLA_BONES, NAVALLA_MORPHS),
  arqueologa: neighbour('A arqueóloga', sculptArqueologa, arqueologaClips),
  ferreiro: neighbour('O ferreiro', sculptFerreiro, ferreiroClips, { morphs: FERREIRO_MORPHS }),
  guerreiro: neighbour('O guerreiro de pedra', sculptGuerreiro, guerreiroClips),
  moa: creature('creature', 'A moa', sculptMoa, moaClips, MOA_BONES, MOA_MORPHS),
  muino: creature('flock', 'O muíño ceibo', sculptMuino, muinoClips, MUINO_BONES, MUINO_MORPHS),
} satisfies Record<string, Role>;

export type RoleId = keyof typeof CAST;
export const ROLE_IDS = Object.keys(CAST) as RoleId[];
export const isPlayer = (id: RoleId): id is PersonId => id in PEOPLE;

export const LOOKS = {
  herminia: ['herminia', 'avelino'],
  cans: ['cans', 'faisca', 'roque'],
  tuna: ['tuna', 'pandeireta', 'guitarra'],
} as const satisfies Partial<Record<RoleId, readonly RoleId[]>>;

export function lookOf(id: RoleId, look = 0): RoleId {
  const looks: readonly RoleId[] = id in LOOKS ? LOOKS[id as keyof typeof LOOKS] : [id];
  return looks[look % looks.length];
}

export const familyOf = (family: Family): RoleId[] => ROLE_IDS.filter((id) => CAST[id].family === family);

export function clipsOf(id: RoleId, outfit?: Outfit): Record<string, Clip> {
  return isPlayer(id) && outfit ? playerClips(id, outfit.body) : CAST[id].clips;
}

export function trinketsOf(id: RoleId, clip: string, seconds: number): Trinket[] {
  return isPlayer(id) ? trinketsAt(id, clip as PlayerClip, seconds) : folkTrinketsAt(id, clip, seconds);
}

export function createCharacter(id: RoleId, material: Material, outfit?: Outfit, detail?: Detail): CharacterModel {
  const role: Role = CAST[id];
  const model = new CharacterModel(role.sculpt(outfit, detail), material, role.bones, role.morphs);
  model.mesh.position.y = role.height;
  return model;
}

export function createFlock(id: RoleId, material: Material, count: number, detail?: Detail): Flock {
  const role: Role = CAST[id];
  return new Flock(role.sculpt(undefined, detail), material, role.bones, role.morphs, count);
}
