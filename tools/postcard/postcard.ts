import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { paintAtlas } from '../../src/characters/atlas';
import { PERSON_IDS } from '../../src/characters/people';
import type { MatchSetup } from '../../src/game/contract';
import { levelFor, MatchRun } from '../../src/game/MatchRun';
import { exitPlace } from '../../src/render/maze/Exits';
import { WorldView } from '../../src/render/WorldView';
import { NO_TRICKS } from '../../src/sim/tricks';
import { MAP_IDS } from '../../src/sim/types';

const WIDTH = 640;
const HEIGHT = 360;
const QUALITY = 0.8;
const NORTH = 3;
const FRAMES = 60;
const QUEUE = [[0, 0], [-1.2, 1.2], [1.1, 1.9], [-0.2, 3.1]] as const;

const params = new URLSearchParams(location.search);
const canvas = document.querySelector<HTMLCanvasElement>('#postcard');
const save = document.querySelector<HTMLAnchorElement>('#save');
if (!canvas || !save) throw new Error('The postcard page has no canvas or link');

const setup: MatchSetup = {
  map: MAP_IDS.find((id) => id === params.get('map')) ?? 'porto',
  difficulty: 'normal',
  seed: Number(params.get('seed') ?? 4),
  round: 0,
  rules: NO_TRICKS,
  seats: PERSON_IDS.slice(0, QUEUE.length).map((character) => ({ character, skill: 'normal' })),
};
const level = levelFor(setup);
const entrants = PERSON_IDS.slice(0, QUEUE.length).map((role) => ({ role }));
const steps = WorldView.assemble({ level, entrants, atlas: paintAtlas(), speech: null, showcaseRadius: Number(params.get('radius') ?? 9) });
let step = steps.next();
while (!step.done) step = steps.next();
const world = step.value;

const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.setSize(WIDTH, HEIGHT, false);
world.rig.resize(WIDTH, HEIGHT);
world.setShadows(2048);

const run = new MatchRun(level, setup);
const gate = level.exits.find(({ side }) => side === NORTH);
if (!gate) throw new Error('The maze has no way out to the north');
const { x, z } = exitPlace(level, gate, Number(params.get('out') ?? 5));
run.state.tick = 600;
run.advance(1 / 60);
run.state.players.forEach((player, seat) => {
  const [across, behind] = QUEUE[seat];
  Object.assign(player, { x: x + across, z: z + behind, vx: 0, vz: -0.09, facingX: 0, facingZ: -1, mode: 'running', heldBy: null, thread: [gate.cell] });
});
const moment = run.snapshot();
const places = run.state.players.map((player) => ({ x: player.x, z: player.z, height: 0 }));
for (let frame = 0; frame < FRAMES; frame++) world.update({ ...moment, places }, 0.03);
await renderer.compileAsync(world.scene, world.rig.camera);
renderer.render(world.scene, world.rig.camera);
save.href = canvas.toDataURL('image/webp', QUALITY);
document.body.dataset.ready = '';
