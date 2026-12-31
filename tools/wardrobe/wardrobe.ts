import { DoubleSide, MeshBasicMaterial } from 'three';
import { Animator } from '../../src/characters/animation/Animator';
import { paintAtlas } from '../../src/characters/atlas';
import { BUDGETS, CAST, clipsOf, createCharacter, isPlayer, ROLE_IDS, type RoleId, trinketsOf } from '../../src/characters/cast';
import type { CharacterModel } from '../../src/characters/CharacterModel';
import { createCharacterMaterial } from '../../src/characters/characterMaterial';
import { PEOPLE } from '../../src/characters/people';
import { TrinketModels } from '../../src/characters/TrinketModels';
import { BODIES, EXTRAS, HEADS, type Outfit, SHOES, THREADS } from '../../src/characters/wardrobe/pieces';
import { Stage, VIEWS } from './Stage';

interface Actor {
  id: RoleId;
  model: CharacterModel;
  animator: Animator<string>;
  trinkets: TrinketModels;
}

const PIECES = { head: ['Cabeza', HEADS], body: ['Corpo', BODIES], extra: ['Complemento', EXTRAS], shoes: ['Calzado', SHOES], thread: ['Fío', THREADS] } as const;
const PIECE_NAMES: Record<string, string> = {
  straw: 'Sombreiro de palla', witch: 'De meiga', beanie: 'Gorro mariñeiro', kerchief: 'Pano', bun: 'Moño con lapis', monteira: 'Monteira', farmer: 'Mandil', neoprene: 'Neopreno', miller: 'Dengue e refaixo', fishwife: 'Mandil de peixeira', piper: 'Traxe de gaiteiro', potatoes: 'Saco de patacas', lantern: 'Farol', barnacles: 'Rede de percebes', sieve: 'Peneira', fish: 'Cesta de peixe', bagpipe: 'Gaita', clogs: 'Zocas', boots: 'Botas', booties: 'Escarpíns', slippers: 'Zapatos de baile', wellies: 'Botas de auga', gaiters: 'Polainas', wool: 'Lá', net: 'Rede', rope: 'Corda de barco', corn: 'Fío de millo',
};
const CLIP_NAMES: Record<string, string> = {
  idle: 'Repouso', run: 'Correr', jump: 'Saltar', dizzy: 'Atordado', cheer: 'Celebrar', gesture: 'Xesto propio', stop: 'Parar', pat: 'Palmada', sure: 'Seguro', doubt: 'Dubida', asleep: 'Durmido', warning: 'Aviso', watching: 'Mirando', play: 'Tocar', spin: 'Xirar', drive: 'Circular', peel: 'Sacar a pala', taut: 'Corda tensa', turnHigh: 'Volta coa escada alta', turnLow: 'Volta coa escada baixa', bow: 'Reverencia', bite: 'Morder', giveUp: 'Renderse', unravel: 'Desfacerse en la', eat: 'Comer', proud: 'Marchar orgulloso', sit: 'Sentada', raise: 'Pinzas arriba', hide: 'Agochados', out: 'Fóra', flame: 'Lapa', low: 'Raio baixo', double: 'Raio dobre', burp: 'Eructo',
};
const CROWD: readonly (readonly [id: RoleId, clip: string, x: number, z: number])[] = [
  ['maruxa', 'run', -1.2, 0.6], ['carmina', 'run', 0, 0.6], ['pura', 'jump', 1.2, 0.6], ['anxo', 'run', 0.6, 2.2], ['cans', 'run', -0.7, 2.4], ['peliqueiro', 'warning', -1.4, -2], ['balbina', 'spin', 0, -2], ['farruco', 'play', 1.4, -2], ['xabaril', 'warning', -1.3, -4.6], ['centola', 'sit', 1, -4.6],
];

function find<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no ${id}`);
  return element as T;
}

const stage = new Stage(find<HTMLCanvasElement>('stage'));
const material = createCharacterMaterial(paintAtlas());
const black = new MeshBasicMaterial({ color: 0x000000, side: DoubleSide });
const facts = find<HTMLOutputElement>('facts');
const turn = find<HTMLInputElement>('turn');

let role: RoleId = 'maruxa';
let clip = 'idle';
let view = 'close';
let outfit: Outfit = { ...PEOPLE.maruxa.outfit };
let actors: Actor[] = [];
const switches = { spin: false, detailed: false, black: false, crowd: false };

function addActor(id: RoleId, name: string, x: number, z: number, wearing?: Outfit): void {
  const model = createCharacter(id, switches.black ? black : material, wearing, switches.detailed ? 'close' : 'race');
  const trinkets = new TrinketModels(material);
  model.mesh.position.x = x;
  model.mesh.position.z = z;
  model.mesh.receiveShadow = true;
  trinkets.group.position.copy(model.mesh.position);
  stage.scene.add(model.mesh, trinkets.group);
  actors.push({ id, model, animator: new Animator(model, clipsOf(id, wearing), name), trinkets });
}

function rebuild(): void {
  for (const { model, trinkets } of actors) {
    model.mesh.removeFromParent();
    model.dispose();
    trinkets.dispose();
  }
  actors = [];
  if (switches.crowd) for (const [id, name, x, z] of CROWD) addActor(id, name, x, z);
  else addActor(role, clip, 0, 0, isPlayer(role) ? outfit : undefined);
}

function choices(holder: string, options: readonly (readonly [value: string, label: string])[], chosen: () => string, choose: (value: string) => void): () => void {
  const field = find(holder);
  for (const button of field.querySelectorAll('button')) button.remove();
  const buttons = options.map(([value, label]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => {
      choose(value);
      mark();
    });
    field.append(button);
    return [value, button] as const;
  });
  const mark = (): void => {
    for (const [value, button] of buttons) button.setAttribute('aria-pressed', String(value === chosen()));
  };
  mark();
  return mark;
}

function showClips(): void {
  choices('clips', Object.keys(CAST[role].clips).map((name) => [name, CLIP_NAMES[name]]), () => clip, (name) => {
    clip = name;
    actors[0].animator.play(name);
  });
}

function showPieces(): void {
  const field = find('pieces');
  for (const label of field.querySelectorAll('label')) label.remove();
  field.hidden = !isPlayer(role);
  for (const [slot, [title, options]] of Object.entries(PIECES)) {
    const label = document.createElement('label');
    const select = document.createElement('select');
    for (const option of options) select.add(new Option(PIECE_NAMES[option], option, false, outfit[slot as keyof Outfit] === option));
    select.addEventListener('change', () => {
      outfit = { ...outfit, [slot]: select.value };
      rebuild();
    });
    label.append(title, select);
    field.append(label);
  }
}

choices('roles', ROLE_IDS.map((id) => [id, CAST[id].name]), () => role, (id) => {
  role = id as RoleId;
  clip = Object.keys(CAST[role].clips)[0];
  if (isPlayer(role)) outfit = { ...PEOPLE[role].outfit };
  showClips();
  showPieces();
  rebuild();
});
choices('views', Object.entries(VIEWS).map(([id, { label }]) => [id, label]), () => view, (id) => {
  view = id;
  stage.show(VIEWS[view]);
});
for (const name of ['spin', 'detailed', 'black', 'crowd'] as const) {
  const button = find<HTMLButtonElement>(name);
  button.addEventListener('click', () => {
    switches[name] = !switches[name];
    button.setAttribute('aria-pressed', String(switches[name]));
    if (name !== 'spin') rebuild();
  });
}
showClips();
showPieces();
stage.show(VIEWS[view]);
rebuild();

let before = performance.now();
let since = before;
let frames = 0;

function frame(now: number): void {
  const delta = Math.min(0.1, (now - before) / 1000);
  before = now;
  if (switches.spin) turn.value = String(((Number(turn.value) + 180 + delta * 60) % 360) - 180);
  for (const { id, model, animator, trinkets } of actors) {
    animator.update(delta);
    if (animator.finished) animator.play(animator.playing);
    model.mesh.rotation.y = (Number(turn.value) * Math.PI) / 180;
    trinkets.group.rotation.y = model.mesh.rotation.y;
    trinkets.show(trinketsOf(id, animator.playing, animator.time % clipsOf(id, outfit)[animator.playing].seconds));
  }
  stage.render();
  frames++;
  if (now - since > 500) {
    const triangles = actors.map(({ model }) => (model.mesh.geometry.index?.count ?? 0) / 3);
    facts.value = `${Math.round((frames * 1000) / (now - since))} fps · ${triangles.join(' + ')} triángulos (máximo ${actors.map(({ id }) => BUDGETS[CAST[id].family][switches.detailed ? 'close' : 'race']).join(' + ')})`;
    since = now;
    frames = 0;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
