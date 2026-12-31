import { Color, DirectionalLight, HemisphereLight, Mesh, PlaneGeometry, Scene, ShaderMaterial, type Texture } from 'three';
import { createCharacterMaterial } from '../characters/characterMaterial';
import { visionRadiusOf } from '../sim/ai/view';
import { centreX, centreZ } from '../sim/space';
import { MATCH, MAZE } from '../sim/tuning';
import type { Level, MatchState, Mover, PackMember, SimEvent } from '../sim/types';
import { Chaser } from './actors/Chaser';
import { Helpers } from './actors/Helpers';
import { type Entrant, type Place, placeOf, Players } from './actors/Players';
import { Threads } from './actors/Threads';
import { CAMERA_TILT, CameraRig, easeJourney, frameCircle, frameRectangle, MAP_TILT, type Shot } from './CameraRig';
import { Owned } from './core/Owned';
import { PALETTE } from './core/palette';
import { ShapeBuilder } from './core/ShapeBuilder';
import { addVision, createToyMaterial } from './core/toyMaterial';
import { Vision } from './core/Vision';
import { Bubbles, type Speech } from './effects/Bubbles';
import { type EdgeMark, EdgeMarks } from './effects/EdgeMarks';
import { GroundEffects } from './effects/GroundEffects';
import { CONFETTI, DUST, KNOCK, Particles, SPLASH, WOOL } from './effects/Particles';
import { Pickups } from './effects/Pickups';
import { Cloakroom } from './hazards/Cloakroom';
import { isOnTheRoad, poseOfHazard } from './hazards/clock';
import { HazardStage } from './hazards/HazardStage';
import { journeyAt, shotAt, visionAt } from './journey';
import { buildCoast } from './maze/coast';
import { type Decal, Decals } from './maze/Decals';
import { BEACONS_LIT_AT, exitPlace, Exits, UPRIGHT_ROOM } from './maze/Exits';
import { Floor } from './maze/Floor';
import { buildLandmarks } from './maze/landmarks';
import { quarterAt } from './maze/quarters';
import { Gulls } from './maze/Gulls';
import { Sea } from './maze/Sea';
import { Signpost } from './maze/Signpost';
import type { Standing } from './maze/WallLowering';
import { layWalls } from './maze/wallLayout';
import { WallView } from './maze/WallView';
import { lookOfHazard } from './roles';

const SUN_FROM = [-0.62, 1, 0.5] as const;
const OVERVIEW_MARGIN = 7;
const DETAIL_WITHIN = 130;
const LEAD = 1.1;
const SHADOW_ROOM = 5;
const GUIDE_TICKS = 180;
const STEP_SECONDS = 0.26;
const SHAKE_SECONDS = 0.28;
const MOVER_HEARD = 32;
const HAZARD_SIGHT = 1.45;
const STILL_FAR = 0.72;
const SHOWCASE_SIGHT = 3.6;
const ARROWS = ['→', '↓', '←', '↑'];

export interface Snapshot {
  state: MatchState;
  tick: number;
  places: readonly Place[];
  chaser: PackMember;
  pack: readonly PackMember[];
  movers: readonly Mover[];
}

export interface WorldOptions {
  level: Level;
  entrants: readonly Entrant[];
  atlas: Texture;
  speech: Speech | null;
  showcaseRadius?: number;
}

function decalsOf({ size, hazards, territory, lookouts, exits }: Level): Decal[] {
  const at = (cell: number): { x: number; z: number } => ({ x: centreX(size, cell), z: centreZ(size, cell) });
  const square = (side: number): { width: number; depth: number } => ({ width: side, depth: side });
  return [
    { kind: 'rose', x: 0, z: 0, ...square(5.4), color: 0xffc27a, when: 'always' },
    ...territory.cells.map((cell): Decal => ({ kind: 'stripes', ...at(cell), ...square(MAZE.cell), color: PALETTE.danger, when: 'overview' })),
    { kind: 'paw', ...at(territory.den), ...square(3.1), color: PALETTE.cal, when: 'overview' },
    ...hazards.map(({ cell }): Decal => ({ kind: 'dot', ...at(cell), ...square(2.2), color: PALETTE.ember, when: 'overview' })),
    ...lookouts.map((cell): Decal => ({ kind: 'eye', ...at(cell), ...square(2.5), color: PALETTE.cal, when: 'always' })),
    ...hazards.flatMap((hazard) => hazard.track.map((cell): Decal => ({ kind: 'track', ...at(cell), ...square(2.2), color: PALETTE.lilac, when: 'race' }))),
    ...exits.map((exit): Decal => ({ kind: 'mat', ...exitPlace({ size }, exit, 1.6), ...square(2.6), turn: (exit.side + 1) * (Math.PI / 2), color: PALETTE.maize, when: 'race' })),
  ];
}

export class WorldView {
  readonly scene = new Scene();
  readonly rig = new CameraRig();
  readonly vision: Vision;
  isReduced = false;
  private readonly owned = new Owned();
  private readonly sun = new DirectionalLight(0xffdfb0, 2.7);
  private readonly walls: WallView;
  private readonly signpost: Signpost;
  private readonly floor: Floor;
  private readonly sea: Sea;
  private readonly gulls: Gulls;
  private readonly exits: Exits;
  private readonly decals: Decals;
  private readonly guide: Decals;
  private readonly hazards: HazardStage;
  private readonly players: Players;
  private readonly threads: Threads;
  private readonly chaser: Chaser;
  private readonly helpers: Helpers;
  private readonly pickups: Pickups;
  private readonly particles: Particles;
  private readonly bubbles: Bubbles;
  private readonly ground: GroundEffects;
  private readonly edges = new EdgeMarks();
  private readonly veil: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly level: Level;
  private readonly showcaseRadius: number | null;
  private seconds = 0;
  private radius: number;
  private lead = { x: 0, z: 0 };
  private shake = 0;
  private readonly strides: number[];
  private last: Snapshot | null = null;
  private hasFarShadow = false;
  private firstTickSeen: number | null = null;

  private constructor({ level, entrants, atlas, speech, showcaseRadius }: WorldOptions) {
    this.level = level;
    this.showcaseRadius = showcaseRadius ?? null;
    this.vision = new Vision(level.size);
    this.radius = 0;
    const { uniforms } = this.vision;
    const half = (level.size * MAZE.cell) / 2;
    this.scene.background = new Color(PALETTE.ink);
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(new HemisphereLight(0xfff0de, 0x7a63c4, 1.75), this.sun, this.sun.target);
    const seen = this.owned.keep(createToyMaterial(uniforms, { reach: 'seen' }));
    const remembered = this.owned.keep(createToyMaterial(uniforms, { reach: 'remembered' }));
    const cast = this.owned.keep(createCharacterMaterial(atlas));
    const paint = cast.onBeforeCompile;
    cast.onBeforeCompile = (shader, renderer) => {
      paint.call(cast, shader, renderer);
      addVision(shader, uniforms, 'seen');
    };
    cast.customProgramCacheKey = () => 'character-seen';
    const cloakroom = new Cloakroom(cast);
    const walls = layWalls(level);
    this.walls = new WallView(walls, uniforms);
    this.signpost = new Signpost(walls, seen, uniforms);
    this.floor = new Floor(level, uniforms);
    this.sea = new Sea(uniforms);
    this.gulls = new Gulls(level, seen);
    this.exits = new Exits(level, uniforms);
    const coast = new Mesh(this.owned.keep(buildCoast(half, level.seed)), remembered);
    const landmarks = new Mesh(this.owned.keep(buildLandmarks(level)), remembered);
    coast.receiveShadow = true;
    landmarks.castShadow = true;
    this.decals = new Decals(decalsOf(level), uniforms);
    const long = level.exits.find(({ kind }) => kind === 'long')?.path ?? [];
    const guided = level.difficulty === 'easy' ? long.slice(0, Math.ceil(long.length / 4)) : [];
    this.guide = new Decals(
      guided.map((cell): Decal => ({ kind: 'path', x: centreX(level.size, cell), z: centreZ(level.size, cell), width: MAZE.cell * 1.62, depth: MAZE.cell * 1.62, color: PALETTE.ember, when: 'overview' })),
      uniforms,
    );
    this.hazards = new HazardStage(level, this.vision, { cloakroom, toy: seen });
    this.players = new Players(entrants, cast, level, this.vision);
    this.threads = new Threads(level, entrants.length, uniforms);
    this.chaser = new Chaser(level, cloakroom, this.vision);
    this.helpers = new Helpers(level, cloakroom, this.vision);
    this.pickups = new Pickups(level, entrants.length, seen, this.vision);
    this.particles = new Particles(seen);
    this.bubbles = new Bubbles(speech);
    const rope = new ShapeBuilder().box([0.12, 0.12, 1], 0xb06a8f, {}, 0.04).build();
    this.ground = new GroundEffects(level, entrants.length, seen, rope, uniforms);
    this.strides = entrants.map(() => 0);
    this.veil = this.createVeil();
    this.scene.add(
      coast, landmarks, this.sea.mesh, this.gulls.mesh, this.floor.mesh, this.walls.group, this.signpost.group, this.exits.group, this.decals.mesh, this.guide.mesh, this.hazards.group, this.threads.mesh,
      this.players.group, this.chaser.group, this.helpers.group, this.pickups.group, this.particles.mesh, this.bubbles.group, this.ground.group, this.edges.mesh, this.veil,
    );
  }

  static *assemble(options: WorldOptions): Generator<number, WorldView> {
    yield 0.05;
    const world = new WorldView(options);
    let isReady = false;
    try {
      yield 0.4;
      for (const share of world.hazards.build()) yield 0.4 + share * 0.5;
      isReady = true;
    } finally {
      if (!isReady) world.dispose();
    }
    return world;
  }

  setShadows(size: number): void {
    this.sun.castShadow = size > 0;
    if (size > 0 && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.hasFarShadow = false;
  }

  setEffects(share: number): void {
    this.particles.share = share;
  }

  react(event: SimEvent): void {
    this.hazards.react(event);
    this.players.react(event);
    this.chaser.react(event);
    this.helpers.react(event, this.seconds);
    const snapshot = this.last;
    if (!snapshot) return;
    const { places, chaser } = snapshot;
    const spot = (player: number, height = 0.1): { x: number; y: number; z: number } => ({ x: places[player].x, y: height, z: places[player].z });
    if (event.type === 'land') this.puff(event.player, 1.4);
    else if (event.type === 'stun' || event.type === 'shove') {
      this.particles.burst({ ...KNOCK, ...spot(event.player, 1.6) });
      if (event.player === 0) this.shake = SHAKE_SECONDS;
    } else if (event.type === 'reel') this.particles.burst({ ...WOOL, ...spot(event.player, 1), count: 12 });
    else if (event.type === 'pickup' || event.type === 'loaf') this.particles.burst({ ...KNOCK, ...spot(event.player, 1.2), count: 6, speed: 1.6 });
    else if (event.type === 'finish') {
      const { x, z } = placeOf(snapshot.state.players[event.player], event.player);
      if (this.isReduced) return;
      this.particles.burst({ ...CONFETTI, x, y: 1.8, z });
      this.gulls.scare(event.exit, this.seconds);
    } else if (event.type === 'chaserDefeated') {
      const at = { x: chaser.x, z: chaser.z };
      this.pickups.throwFrom(event.player, places[event.player], at, () => this.particles.burst({ ...WOOL, ...at, y: 0.9 }));
    } else if (event.type === 'shout') this.shout(event.player);
    else if (event.type === 'caught') this.askWhoseChild(event.hazard);
    else if (event.type === 'advice') this.showAdvice(event.player, event.advice);
  }

  update(snapshot: Snapshot, delta: number): void {
    this.last = snapshot;
    this.seconds += delta;
    const { state, tick, places, chaser, pack, movers } = snapshot;
    const journey = journeyAt(tick, this.isReduced);
    const isOverview = journey.descent <= 0;
    const me = places[0];
    const wanted = this.showcaseRadius ?? visionRadiusOf(this.level, state.players[0]);
    this.radius = this.radius === 0 ? wanted : this.radius + (wanted - this.radius) * Math.min(1, delta * (this.isReduced ? 60 : 4));
    const sight = this.showcaseRadius === null ? this.radius : this.radius * SHOWCASE_SIGHT;
    const reach = visionAt(journey, (this.level.size * MAZE.cell) / 2, sight);
    if (reach === Infinity) this.vision.openWide();
    else this.vision.look(me.x, me.z, reach);
    if (tick >= -MATCH.countdownTicks) this.vision.remember();
    this.aim(snapshot, journey, delta);
    const bodies: Standing[] = [
      ...places.filter(({ x, z }, index) => index === 0 || this.vision.sees(x, z)),
      ...(this.vision.sees(chaser.x, chaser.z) ? [{ x: chaser.x, z: chaser.z, reach: 0.6 }] : []),
      ...this.hazards.update(state, movers, this.seconds, delta, journey.descent < STILL_FAR ? 0 : this.radius * HAZARD_SIGHT),
      ...this.helpers.update(state, this.seconds, delta),
    ];
    this.signpost.group.visible = !isOverview;
    this.walls.update(isOverview ? [] : bodies, delta, { x: me.x, z: me.z, reach: this.rig.shot.distance < DETAIL_WITHIN ? this.radius : -Infinity, camera: this.rig.camera });
    this.players.update(state, places, delta);
    this.chaser.update(state, [chaser, ...pack], delta);
    this.threads.update(state, places);
    this.pickups.update(state, places, this.seconds, delta, isOverview);
    this.ground.update(state, places, this.seconds);
    this.walk(state, delta);
    this.particles.update(delta);
    this.bubbles.isStill = this.isReduced;
    this.bubbles.update(delta);
    this.exits.update(journey.overview, tick, this.rig.shot, this.rig.freeAspect < 1);
    this.decals.update(journey.overview, this.isReduced ? 0 : this.seconds);
    this.guide.update(journey.overview, 0);
    const sinceStart = tick - this.firstTick(state);
    this.guide.mesh.visible = sinceStart < GUIDE_TICKS && isOverview;
    this.sea.update(this.seconds);
    this.gulls.mesh.visible = !isOverview;
    this.gulls.update(this.isReduced ? 0 : this.seconds);
    this.edges.update(me, reach, isOverview || this.showcaseRadius !== null ? [] : this.marks(snapshot));
    this.veil.visible = journey.fade > 0;
    this.veil.material.uniforms.share.value = journey.fade;
  }

  private firstTick({ tick }: MatchState): number {
    this.firstTickSeen ??= tick;
    return this.firstTickSeen;
  }

  overviewShot(): Shot {
    const half = (this.level.size * MAZE.cell) / 2;
    const { freeAspect: aspect } = this.rig;
    if (aspect < 1) return frameRectangle(half + UPRIGHT_ROOM, half + OVERVIEW_MARGIN, aspect, MAP_TILT);
    return frameRectangle(half + OVERVIEW_MARGIN, half + OVERVIEW_MARGIN + 0.6, aspect);
  }

  private aim({ state, places }: Snapshot, journey: ReturnType<typeof journeyAt>, delta: number): void {
    const { facingX, facingZ, mode } = state.players[0];
    const pull = mode === 'running' && state.tick >= 0 && !this.isReduced ? LEAD : 0;
    const ease = Math.min(1, delta * 2.6);
    this.lead.x += (facingX * pull - this.lead.x) * ease;
    this.lead.z += (facingZ * pull - this.lead.z) * ease;
    this.shake = Math.max(0, this.shake - delta);
    const sway = this.isReduced ? 0 : (this.shake / SHAKE_SECONDS) * 0.22 * Math.sin(this.shake * 70);
    const below = { x: places[0].x + this.lead.x + sway, z: places[0].z + this.lead.z, distance: frameCircle(this.radius, this.rig.aspect), tilt: CAMERA_TILT };
    if (this.showcaseRadius !== null) this.rig.show(below, this.rig.freeCentre, 1);
    else this.rig.show(shotAt(journey, this.overviewShot(), below), undefined, 1 - easeJourney(journey.descent));
    this.light(journey.descent < STILL_FAR);
  }

  private light(isFar: boolean): void {
    const { shadow, target, position } = this.sun;
    if (isFar && this.hasFarShadow) return;
    const room = isFar ? (this.level.size * MAZE.cell) / 2 + 9 : this.radius + SHADOW_ROOM;
    const reach = room * 1.25;
    const texel = (reach * 2) / shadow.mapSize.x;
    const snap = (value: number): number => Math.round(value / texel) * texel;
    const { x, z } = isFar ? { x: 0, z: 0 } : this.rig.focus;
    target.position.set(snap(x), 0, snap(z));
    position.set(...SUN_FROM).multiplyScalar(room * 1.6).add(target.position);
    Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: room * 4 });
    shadow.camera.updateProjectionMatrix();
    target.updateMatrixWorld();
    shadow.autoUpdate = !isFar;
    shadow.needsUpdate = true;
    this.hasFarShadow = isFar;
  }

  private marks({ state, chaser, movers }: Snapshot): EdgeMark[] {
    const marks: EdgeMark[] = [];
    if (state.chaser.target === 0 && (state.chaser.mode === 'warning' || state.chaser.mode === 'chasing')) marks.push({ x: chaser.x, z: chaser.z, kind: 'chaser' });
    for (const mover of movers) {
      const { x, z, hazard } = mover;
      const isTraveller = this.level.hazards[hazard].track.length > 0;
      if (isTraveller && isOnTheRoad(mover, poseOfHazard(this.level, state, hazard)) && this.vision.sees(x, z, MOVER_HEARD - this.radius)) marks.push({ x, z, kind: 'mover' });
    }
    if (state.tick >= BEACONS_LIT_AT) marks.push(...this.level.exits.map((exit): EdgeMark => ({ ...exitPlace(this.level, exit, 0), kind: 'exit' })));
    return marks;
  }

  private walk({ players }: MatchState, delta: number): void {
    players.forEach(({ vx, vz, airTicks, mode }, index) => {
      if (mode !== 'running' || airTicks > 0 || Math.abs(vx) + Math.abs(vz) < 0.05) return;
      this.strides[index] += delta;
      if (this.strides[index] < STEP_SECONDS) return;
      this.strides[index] = 0;
      this.puff(index, 0.34);
    });
  }

  private puff(player: number, share: number): void {
    const { x, z } = this.placeOf(player);
    if (!this.vision.sees(x, z)) return;
    const isWet = quarterAt(this.level.seed, x, z) === 'peirao';
    const kind = isWet ? SPLASH : DUST;
    this.particles.burst({ ...kind, x, y: 0.12, z, count: kind.count * share });
  }

  private placeOf(player: number): Place {
    return this.last?.places[player] ?? { x: 0, z: 0, height: 0 };
  }

  private shout(player: number): void {
    const { x, z } = this.placeOf(player);
    if (this.vision.sees(x, z)) this.bubbles.say('passDog', () => this.placeOf(player));
  }

  private askWhoseChild(hazard: number): void {
    const { cell } = this.level.hazards[hazard];
    if (lookOfHazard(this.level.hazards[hazard])?.role !== 'herminia') return;
    const spot = { x: centreX(this.level.size, cell), z: centreZ(this.level.size, cell) };
    if (this.vision.sees(spot.x, spot.z)) this.bubbles.say('whoseChild', () => spot);
  }

  private showAdvice(player: number, index: number): void {
    const advice = this.level.advice[index];
    const helper = advice && this.helpers.actors[advice.helper];
    if (!advice || !helper) return;
    const { x, z } = helper.holder.position;
    if (!this.vision.sees(x, z)) return;
    this.bubbles.say(advice.isSure ? 'adviceSure' : 'adviceDoubt', () => ({ x, z }), {
      lasts: 2.4,
      isHeld: () => this.last !== null && this.last.state.players[player].adviceHeard === index,
      arrow: ARROWS[advice.points],
    });
  }

  private createVeil(): Mesh<PlaneGeometry, ShaderMaterial> {
    const material = this.owned.keep(
      new ShaderMaterial({
        vertexShader: 'void main() { gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
        fragmentShader: 'uniform vec3 ink;\nuniform float share;\nvoid main() {\n  gl_FragColor = vec4(ink, share);\n  #include <colorspace_fragment>\n}',
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { ink: { value: new Color(PALETTE.ink) }, share: { value: 0 } },
      }),
    );
    const mesh = new Mesh(this.owned.keep(new PlaneGeometry(1, 1)), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 100;
    return mesh;
  }

  dispose(): void {
    for (const part of [
      this.walls, this.signpost, this.floor, this.sea, this.gulls, this.exits, this.decals, this.guide, this.hazards, this.players, this.threads, this.chaser, this.helpers, this.pickups, this.particles, this.bubbles, this.ground, this.edges, this.vision, this.owned,
    ]) part.dispose();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.scene.clear();
  }
}
