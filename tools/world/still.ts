import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { paintAtlas } from '../../src/characters/atlas';
import type { MatchSetup } from '../../src/game/contract';
import { levelFor, MatchRun } from '../../src/game/MatchRun';
import { poseOfHazard } from '../../src/render/hazards/clock';
import type { Truce } from '../../src/render/neighbours';
import { KIND_LOOKS, type HazardKind, lookOfHazard } from '../../src/render/roles';
import { WorldView } from '../../src/render/WorldView';
import { HAZARD_VARIANTS, type HazardStage, type HazardVariantId } from '../../src/sim/hazards';
import { centreX, centreZ } from '../../src/sim/space';
import type { Hazard } from '../../src/sim/types';

export interface StillOptions {
  setup: MatchSetup;
  kind: HazardKind | null;
  look?: number;
  axis: Hazard['axis'];
  stage: HazardStage;
  progress: number;
  at?: { x: number; z: number };
  state?: Record<string, unknown>;
  level?: Record<string, unknown>;
  player?: Record<string, unknown>;
  radius?: number;
  near?: 'chaser' | 'helper' | 'helper2';
  mode?: string;
}

export interface Still {
  calls: number;
  triangles: number;
  dispose(): void;
}

const SPEECH = { passDog: 'Pasa, can!', adviceSure: 'Vai por aí!', adviceDoubt: 'Coido que é por aí...', whoseChild: 'E ti de quen ves sendo?' };

function variantFor(kind: HazardKind, hazard: Hazard): HazardVariantId {
  const ids = Object.keys(HAZARD_VARIANTS) as HazardVariantId[];
  const own = ids.find((variant) => lookOfHazard({ ...hazard, kind: undefined, variant } as unknown as Hazard) === KIND_LOOKS[kind]);
  return own ?? ids.find((id) => HAZARD_VARIANTS[id].warnTicks > 40) ?? ids[0];
}

export async function showStill(canvas: HTMLCanvasElement, options: StillOptions): Promise<Still> {
  const { setup, kind, look, axis, stage, progress, at, radius, near } = options;
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  const level = levelFor(setup);
  Object.assign(level, options.level);
  const free = level.exits[0].path.slice(4, 9);
  if (near?.startsWith('helper')) Object.assign(level, { helpers: [{ kind: 'farruco', cell: free[0] }, { kind: 'quico', cell: free[3] }], advice: [{ helper: 1, from: free[3], points: 0, isSure: true }] });
  const index = Math.max(0, level.hazards.findIndex((hazard) => hazard.axis === axis));
  const hazard = level.hazards[index];
  if (kind) Object.assign(hazard, { kind, look, variant: variantFor(kind, hazard) });
  const steps = WorldView.assemble({ level, atlas: paintAtlas(), entrants: setup.seats.map(({ character, outfit }) => ({ role: character as 'suso', outfit })), speech: (id) => SPEECH[id], showcaseRadius: radius });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const world = step.value;
  world.rig.resize(canvas.clientWidth, canvas.clientHeight);
  world.setShadows(2048);
  world.setEffects(1);
  const run = new MatchRun(level, setup);
  const { state } = run;
  const [x, z] = [centreX(level.size, hazard.cell), centreZ(level.size, hazard.cell)];
  const spot = at ?? { x: axis === 'x' ? x - 3.6 : x, z: axis === 'x' ? z : z + 3.6 };
  const beside = near === 'chaser' ? level.exits[0].path[6] : near === 'helper' ? free[0] : near === 'helper2' ? free[3] : null;
  if (beside !== null) Object.assign(spot, { x: centreX(level.size, beside), z: centreZ(level.size, beside) + 0.7 });
  if (near === 'chaser') Object.assign(state.chaser, { x: spot.x - 2, z: spot.z - 0.7, facingX: 1, facingZ: 0, mode: options.mode ?? 'warning', modeTicks: 40, target: options.mode ? null : 0 });
  if (near === 'chaser' && options.state?.pack) Object.assign(options.state, { pack: [0, 1.3, 2.4].map((gap) => ({ x: spot.x - 2 + gap, z: spot.z - 0.7 - gap * 0.2, facingX: 1, facingZ: 0 })) });
  Object.assign(state.players[0], spot, { place: -1 }, options.player);
  state.tick = 600;
  for (let guard = 0; guard < 2000; guard++) {
    const pose = poseOfHazard(level, state, index);
    if (pose.stage === stage && pose.progress >= progress) break;
    state.tick += 1;
  }
  state.tick -= 2;
  const facing = { facingX: axis === 'x' ? 1 : 0, facingZ: axis === 'x' ? 0 : 1 };
  const isMoving = kind !== null && (KIND_LOOKS[kind].rides ?? false);
  if (isMoving && !('movers' in state)) Object.assign(state, { movers: [{ hazard: index, x, z, ...facing, isActive: stage === 'active' }] });
  Object.assign(state, options.state);
  if ('truces' in state) Object.assign(state, { truces: (state.truces as Truce[]).map((truce) => ({ ...truce, x: x + truce.x, z: z + truce.z })) });
  run.advance(1 / 60);
  run.advance(1 / 59);
  for (let frame = 0; frame < 40; frame++) world.update(run.snapshot(), 0.03);
  for (const event of run.state.events) world.react(event);
  if (near === 'helper2') world.react({ type: 'advice', player: 0, advice: 0 });
  if (near === 'chaser') world.react({ type: 'shout', player: 0, count: 1 });
  for (let frame = 0; frame < 8; frame++) world.update(run.snapshot(), 0.03);
  await renderer.compileAsync(world.scene, world.rig.camera);
  renderer.render(world.scene, world.rig.camera);
  return {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    dispose() {
      world.dispose();
      renderer.dispose();
    },
  };
}
