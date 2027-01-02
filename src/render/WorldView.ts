import { Color, DirectionalLight, HemisphereLight, Matrix4, Mesh, PlaneGeometry, Scene, ShaderMaterial, type Texture, Vector3 } from 'three';
import { createCharacterMaterial } from '../characters/characterMaterial';
import { lengthOf } from '../sim/math';
import { SIDES } from '../sim/maze/grid';
import { centreX, centreZ } from '../sim/space';
import { LOOKOUT, MATCH, MAZE, RELIEF, RULES } from '../sim/tuning';
import { isComingAt, isStillHarmlessTo } from '../sim/tricks/shells';
import type { TrickBody } from '../sim/tricks/types';
import type { Gull, Level, MatchState, Mover, PackMember, SimEvent } from '../sim/types';
import { Chaser } from './actors/Chaser';
import { Helpers } from './actors/Helpers';
import { type Entrant, type Place, placeOf, Players } from './actors/Players';
import { COVERS_ORDER } from './actors/Silhouette';
import { Threads } from './actors/Threads';
import { type Area, CAMERA_TILT, CameraRig, easeJourney, frameCircle, frameGround, frameRectangle, MAP_TILT, raceWindow, type Shot } from './CameraRig';
import { Owned } from './core/Owned';
import { PALETTE } from './core/palette';
import { ShapeBuilder } from './core/ShapeBuilder';
import { createToyMaterial } from './core/toyMaterial';
import { Vision } from './core/Vision';
import type { Speech } from './effects/Bubbles';
import { Chatter } from './effects/Chatter';
import { type EdgeMark, EdgeMarks } from './effects/EdgeMarks';
import { GroundEffects } from './effects/GroundEffects';
import { InkLayer } from './effects/InkLayer';
import { NameTags } from './effects/NameTags';
import { markPixels, OwnMark } from './effects/OwnMark';
import { PaintTracks } from './effects/PaintTracks';
import { Rain } from './effects/Rain';
import { CONFETTI, CREAM, DUST, KNOCK, LEAVES, Particles, SPLASH, WOOL } from './effects/Particles';
import { Pickups } from './effects/Pickups';
import { Vignette } from './effects/Vignette';
import { Cloakroom } from './hazards/Cloakroom';
import { isOnTheRoad, MOVER_HEARD, poseOfHazard } from './hazards/clock';
import { HazardStage } from './hazards/HazardStage';
import { isInked } from './hazards/InkedOutlines';
import { journeyAt, shotAt } from './journey';
import { MATERIALS } from './kit/materials';
import { isAiming } from './lambona/flight';
import { RING } from './lambona/FallMarks';
import { Lambonas } from './lambona/Lambonas';
import { lookOf, type MapLook, type PlazaLook, shownAs } from './maps';
import { buildCoast } from './maze/coast';
import { type Decal, type DecalKind, Decals } from './maze/Decals';
import { BEACONS_LIT_AT, exitPlace, Exits, UPRIGHT_ROOM } from './maze/Exits';
import { Floor } from './maze/Floor';
import { buildLandmarks } from './maze/landmarks';
import { type GroundAt, groundOf } from './maze/ground';
import { Gulls } from './maze/Gulls';
import { ReliefView } from './maze/ReliefView';
import { RideStage } from './maze/RideStage';
import { Land } from './maze/Land';
import { Sea } from './maze/Sea';
import { Signpost } from './maze/Signpost';
import { layTown } from './maze/town';
import { TownView } from './maze/TownView';
import type { Standing } from './maze/WallLowering';
import { layWalls } from './maze/wallLayout';
import { WallView } from './maze/WallView';
import { zoneAt } from './maze/zones';
import { TrickStage } from './tricks/TrickStage';

const SUN_FROM = new Vector3(-0.62, 1, 0.5).normalize();
const OVERVIEW_MARGIN = 7;
const DETAIL_WITHIN = 130;
const LEAD = 1.1;
const LEAD_ON_A_SLIDE = 2.2;
const SHADOW_ROOM = 3;
const SHADOW_OUT = 13;
const TALLEST = 4;
const FULL_SCREEN_SHARE = 2.5;
const MOST_OF_THE_MAP = 0.4;
const DETAIL_REACH = 32;
const GUIDE_TICKS = 180;
const STEP_SECONDS = 0.26;
const SHED: Partial<Record<string, typeof KNOCK>> = { xabaril: WOOL, sebesaurio: LEAVES };
const DEN_MARKS: Partial<Record<string, DecalKind>> = { evaristo: 'suitcase', tuna: 'suitcase', guerreiro: 'shield', sebesaurio: 'plantPot' };
const SHAKE_SECONDS = 0.28;
const STILL_FAR = 0.72;
const GROWN_BY = 0.86;
const CAMERA_LAG = 0.3;
const SOAKING = 3;
const TURNS_TO = 0.22;

export interface Snapshot {
  state: MatchState;
  tick: number;
  places: readonly Place[];
  chaser: PackMember;
  pack: readonly PackMember[];
  movers: readonly Mover[];
  gulls: readonly Gull[];
  bodies: readonly TrickBody[];
}

export interface WorldOptions {
  level: Level;
  entrants: readonly Entrant[];
  atlas: Texture;
  speech: Speech | null;
  showcaseRadius?: number;
  own?: number;
  names?: readonly (string | null)[];
}

function decalsOf(level: Level, plaza: PlazaLook): Decal[] {
  const { map, size, chaser, hazards, territory, lookouts, exits } = level;
  const at = (cell: number): { x: number; z: number } => ({ x: centreX(size, cell), z: centreZ(size, cell) });
  const square = (side: number): { width: number; depth: number } => ({ width: side, depth: side });
  return [
    { kind: plaza.kind, x: 0, z: 0, ...square(plaza.side), color: plaza.color, when: 'always' },
    ...territory.cells.map((cell): Decal => ({ kind: 'stripes', ...at(cell), ...square(MAZE.cell), color: PALETTE.danger, when: 'overview' })),
    { kind: DEN_MARKS[shownAs(map, chaser)] ?? 'paw', ...at(territory.den), ...square(3.1), color: PALETTE.cal, when: 'overview' },
    ...hazards.map(({ cell }): Decal => ({ kind: 'dot', ...at(cell), ...square(2.2), color: PALETTE.ember, when: 'overview' })),
    ...lookouts.map((cell): Decal => ({ kind: 'eye', ...at(cell), ...square(2.5), color: PALETTE.cal, when: 'always' })),
    ...hazards.flatMap((hazard) => hazard.track.map((cell): Decal => ({ kind: 'track', ...at(cell), ...square(2.2), color: PALETTE.lilac, when: 'race' }))),
    ...exits.map((exit): Decal => ({ kind: 'mat', ...exitPlace({ size }, exit, 1.6), ...square(2.6), turn: (exit.side + 1) * (Math.PI / 2), color: PALETTE.maize, when: 'race' })),
  ];
}

export function groundInRace({ size, difficulty }: Pick<Level, 'size' | 'difficulty'>, isLookingFar: boolean): number {
  const radius = isLookingFar ? LOOKOUT.viewCells * MAZE.cell : RULES[difficulty].visionRadius;
  const ground = Math.PI * radius ** 2 * (isLookingFar ? 1 : FULL_SCREEN_SHARE);
  return Math.min(ground, MOST_OF_THE_MAP * (size * MAZE.cell) ** 2);
}

export class WorldView {
  readonly scene = new Scene();
  readonly rig = new CameraRig();
  readonly vision: Vision;
  isReduced = false;
  private readonly owned = new Owned();
  private readonly sun = new DirectionalLight();
  private walls!: WallView | TownView;
  private signpost!: Signpost;
  private floor!: Floor;
  private sea!: Sea | null;
  private inland!: Land | null;
  private gulls!: Gulls;
  private lambonas!: Lambonas;
  private relief!: ReliefView | null;
  private readonly groundAt: GroundAt;
  private readonly leaps: readonly Standing[];
  private readonly deepest: number;
  private readonly highest: number;
  private exits!: Exits;
  private decals!: Decals;
  private guide!: Decals;
  private hazards!: HazardStage;
  private players!: Players;
  private threads!: Threads;
  private chaser!: Chaser;
  private helpers!: Helpers;
  private pickups!: Pickups;
  private particles!: Particles;
  private chatter!: Chatter;
  private ownMark!: OwnMark | null;
  private nameTags!: NameTags | null;
  private groundEffects!: GroundEffects;
  private paintTracks!: PaintTracks | null;
  private rain!: Rain | null;
  private tricks!: TrickStage;
  private rides!: RideStage;
  private edges!: EdgeMarks;
  private readonly vignette = new Vignette();
  private readonly ink: InkLayer;
  private veil!: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly level: Level;
  private readonly look: MapLook;
  private readonly showcaseRadius: number | null;
  private readonly own: number;
  private watched: number;
  private gaze: { x: number; z: number } | null = null;
  private away = { x: 0, z: 0 };
  private seconds = 0;
  private ground = 0;
  private lead = { x: 0, z: 0 };
  private shake = 0;
  private eyeHeight: number | null = null;
  private readonly isDropping: boolean[];
  private readonly strides: number[];
  private last: Snapshot | null = null;
  private hasFarShadow = false;
  private firstTickSeen: number | null = null;

  private constructor({ level, entrants, showcaseRadius, own = 0 }: WorldOptions) {
    this.level = level;
    this.own = own;
    this.watched = own;
    this.ink = new InkLayer(own);
    this.look = lookOf(level.map);
    const { light } = this.look;
    this.showcaseRadius = showcaseRadius ?? null;
    this.scene.background = new Color(PALETTE.ink);
    this.sun.color.set(light.sun);
    this.sun.intensity = light.sunStrength;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(new HemisphereLight(light.sky, light.ground, light.skyStrength), this.sun, this.sun.target);
    this.groundAt = groundOf(level);
    this.vision = new Vision(this.groundAt);
    this.leaps = level.streams.filter(({ kind }) => kind === 'leap').map(({ cell }) => ({ x: centreX(level.size, cell), z: centreZ(level.size, cell), reach: MAZE.cell / 2 }));
    this.deepest = Math.min(0, ...level.heights) * RELIEF.levelHeight;
    this.highest = Math.max(0, ...level.heights) * RELIEF.levelHeight;
    this.strides = entrants.map(() => 0);
    this.isDropping = entrants.map(() => false);
  }

  private *build({ level, entrants, atlas, speech, names }: WorldOptions): Generator<number, void> {
    const { groundAt, own } = this;
    const { plaza, town, zones } = this.look;
    const half = (level.size * MAZE.cell) / 2;
    const toy = this.owned.keep(createToyMaterial());
    const cast = this.owned.keep(createCharacterMaterial(atlas));
    const cloakroom = new Cloakroom(cast);
    const walls = layWalls(level);
    const houses = town ? layTown(level, town.coats) : [];
    yield 0.1;
    this.walls = town ? new TownView(houses, town, groundAt) : new WallView(walls, zones, groundAt);
    yield 0.2;
    this.relief = ReliefView.for(level, this.walls.footings, toy);
    this.signpost = new Signpost(level, walls, this.walls.footings, toy);
    yield 0.3;
    this.floor = new Floor(level, zones);
    yield 0.35;
    this.sea = this.look.sea ? new Sea(half, this.look.sea) : null;
    this.inland = this.look.land ? new Land(half, level.seed, this.look.land, toy) : null;
    yield 0.38;
    this.gulls = new Gulls(level, toy);
    this.lambonas = new Lambonas(level, entrants.length, toy, this.vision, own);
    this.exits = new Exits(level);
    const coast = buildCoast(half, level.seed, zones, groundAt).map((stretch) => new Mesh(this.owned.keep(stretch), toy));
    const landmarks: Mesh[] = [];
    for (const side of SIDES) {
      yield 0.4 + side * 0.05;
      landmarks.push(...buildLandmarks(level, this.look, groundAt, [side]).map((stretch) => new Mesh(this.owned.keep(stretch), toy)));
    }
    yield 0.6;
    for (const stretch of coast) stretch.receiveShadow = true;
    for (const stretch of landmarks) stretch.castShadow = true;
    for (const cover of [this.walls.group, ...landmarks]) cover.renderOrder = COVERS_ORDER;
    this.decals = new Decals(decalsOf(level, plaza), groundAt);
    const long = level.exits.find(({ kind }) => kind === 'long')?.path ?? [];
    const guided = level.difficulty === 'easy' ? long.slice(0, Math.ceil(long.length / 4)) : [];
    this.guide = new Decals(
      guided.map((cell): Decal => ({ kind: 'path', x: centreX(level.size, cell), z: centreZ(level.size, cell), width: MAZE.cell * 1.62, depth: MAZE.cell * 1.62, color: PALETTE.ember, when: 'overview' })),
      groundAt,
    );
    this.hazards = new HazardStage(level, this.vision, { cloakroom, toy });
    yield 0.65;
    this.players = new Players(entrants, cast, level, this.vision, own);
    yield 0.75;
    this.threads = new Threads(level, entrants.length);
    this.chaser = new Chaser(level, cloakroom, this.vision);
    yield 0.8;
    this.helpers = new Helpers(level, cloakroom, this.vision);
    this.pickups = new Pickups(level, entrants.length, toy, this.vision, own);
    this.edges = new EdgeMarks(groundAt);
    this.particles = new Particles(toy);
    yield 0.85;
    this.rides = new RideStage(level, entrants.length, toy, this.vision, this.particles, groundAt, own);
    yield 0.9;
    this.tricks = new TrickStage(level, toy, this.vision, groundAt, this.rides.lieAt, own);
    yield 0.95;
    this.chatter = new Chatter(level, entrants[own].role, this.vision, this.helpers, speech, own);
    this.ownMark = speech && this.showcaseRadius === null ? new OwnMark(speech('you'), own) : null;
    if (this.ownMark) this.scene.add(this.ownMark.sprite);
    this.nameTags = names ? new NameTags(names, own, this.vision, groundAt) : null;
    if (this.nameTags) this.scene.add(this.nameTags.group);
    const grips = {
      arm: new ShapeBuilder().box([0.12, 0.12, 1], 0xb06a8f, {}, 0.04).build(),
      beam: new ShapeBuilder().cone(0.5, 1, 4, MATERIALS.lamp, { turn: [-Math.PI / 2, 0, 0], scale: [1, 1, 0.12], glow: 1 }).build(),
    };
    this.groundEffects = new GroundEffects(level, entrants.length, toy, grips);
    this.paintTracks = shownAs(level.map, 'berberechos') === 'charcos' ? new PaintTracks(entrants.length, groundAt) : null;
    if (this.paintTracks) this.scene.add(this.paintTracks.mesh);
    this.rain = this.look.rain ? new Rain(this.look.rain, level.seed) : null;
    if (this.rain) this.scene.add(this.rain.mesh);
    this.veil = this.createVeil();
    if (this.relief) this.scene.add(this.relief.group);
    for (const around of [this.sea, this.inland]) if (around) this.scene.add(around.mesh);
    this.scene.add(
      ...coast, ...landmarks, this.gulls.mesh, this.lambonas.group, this.floor.mesh, this.walls.group, this.signpost.group, this.exits.group, this.decals.mesh, this.guide.mesh, this.hazards.group, this.threads.mesh,
      this.players.group, this.chaser.group, this.helpers.group, this.pickups.group, this.particles.mesh, this.chatter.group, this.groundEffects.group, this.tricks.group, this.rides.group, this.vignette.mesh, this.ink.mesh, this.edges.mesh, this.veil,
    );
  }

  static *assemble(options: WorldOptions): Generator<number, WorldView> {
    yield 0.05;
    const world = new WorldView(options);
    let isReady = false;
    try {
      for (const share of world.build(options)) yield 0.05 + share * 0.35;
      yield 0.4;
      for (const share of world.hazards.build()) yield 0.4 + share * 0.5;
      isReady = true;
    } finally {
      if (!isReady) world.dispose();
    }
    return world;
  }

  watch(seat: number | null): void {
    const watched = seat ?? this.own;
    if (watched === this.watched) return;
    this.watched = watched;
    const place = this.last?.places[watched];
    if (place && this.gaze && !this.isReduced) this.away = { x: this.gaze.x - place.x, z: this.gaze.z - place.z };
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
    this.chatter.react(event, snapshot);
    const { places, chaser, gulls } = snapshot;
    this.lambonas.react(event, gulls);
    this.tricks.react(event, snapshot);
    this.rides.react(event, snapshot);
    const spot = (player: number, height = 0.1): { x: number; y: number; z: number; floor: number } => this.above(places[player], height);
    if (event.type === 'land') this.puff(event.player, 1.4);
    else if (event.type === 'splash') this.particles.burst({ ...SPLASH, ...spot(event.player), count: SPLASH.count * SOAKING, rise: 3.6 });
    else if (event.type === 'stun' || event.type === 'shove') {
      this.particles.burst({ ...KNOCK, ...spot(event.player, 1.6) });
      if (event.player === this.own) this.shake = SHAKE_SECONDS;
    } else if (event.type === 'reel') this.particles.burst({ ...WOOL, ...spot(event.player, 1), count: 12 });
    else if (event.type === 'splat') this.particles.burst({ ...CREAM, ...spot(event.player, 2) });
    else if (event.type === 'gullMisses') this.particles.burst({ ...CREAM, ...this.above(gulls[event.player], 0.2) });
    else if (event.type === 'pickup' || event.type === 'loaf') this.particles.burst({ ...KNOCK, ...spot(event.player, 1.2), count: 6, speed: 1.6 });
    else if (event.type === 'finish') {
      const out = placeOf(snapshot.state.players[event.player], event.player);
      if (this.isReduced) return;
      this.particles.burst({ ...CONFETTI, ...this.above(out, 1.8) });
      this.gulls.scare(event.exit, this.seconds);
    } else if (event.type === 'chaserDefeated') {
      const at = { x: chaser.x, z: chaser.z };
      this.pickups.throwFrom(event.player, places[event.player], at, () => this.particles.burst({ ...(SHED[shownAs(this.level.map, this.level.chaser)] ?? KNOCK), ...this.above(at, 0.9) }));
    }
  }

  update(seen: Snapshot, delta: number): void {
    const snapshot = this.rides.lifted(seen);
    this.last = snapshot;
    this.seconds += delta;
    const { state, tick, places, chaser, pack, movers, gulls } = snapshot;
    const journey = journeyAt(tick, this.isReduced);
    const isOverview = journey.descent <= 0;
    const me = places[this.own];
    const watched = places[this.watched];
    const wanted = groundInRace(this.level, state.players[this.watched].lookoutTicks > 0);
    this.ground = this.ground === 0 ? wanted : this.ground + (wanted - this.ground) * Math.min(1, delta * (this.isReduced ? 60 : 4));
    this.aim(snapshot, journey, delta);
    this.vision.look(this.rig.camera);
    this.hazards.isInked = isInked(state, this.own);
    const bodies: Standing[] = [
      ...this.leaps,
      ...places.filter(({ x, z }, index) => index === this.watched || this.vision.sees(x, z)),
      ...(this.vision.sees(chaser.x, chaser.z) ? [{ x: chaser.x, z: chaser.z, reach: 0.6 }] : []),
      ...this.hazards.update(state, movers, this.seconds, delta, Math.min(1, Math.max(0, (journey.descent - STILL_FAR) / (GROWN_BY - STILL_FAR)))),
      ...this.helpers.update(state, this.seconds, delta),
      ...gulls.filter(isAiming).map(({ x, z }) => ({ x, z, reach: RING })),
    ];
    if (this.ownMark) {
      this.ownMark.sprite.visible = tick < -MATCH.countdownTicks;
      this.ownMark.update(me, markPixels(...this.rig.size) * this.rig.unitsPerPixel, this.groundAt(me.x, me.z));
    }
    if (this.nameTags) {
      this.nameTags.group.visible = tick >= -MATCH.countdownTicks;
      this.nameTags.update(places, this.rig);
    }
    this.signpost.group.visible = !isOverview;
    this.walls.update(isOverview ? [] : bodies, delta, { x: watched.x, z: watched.z, reach: this.rig.shot.distance < DETAIL_WITHIN ? DETAIL_REACH : -Infinity, camera: this.rig.camera, tilt: this.rig.shot.tilt });
    this.relief?.update(watched, this.seconds, this.isReduced);
    this.land(state);
    this.players.isStill = this.isReduced;
    this.players.update(state, places, delta);
    this.lambonas.isStill = this.isReduced;
    this.lambonas.update(gulls, state, this.players.messes(), this.seconds);
    this.chaser.update(state, [chaser, ...pack], delta);
    this.threads.update(state, places);
    this.pickups.update(state, places, this.seconds, delta, isOverview);
    this.groundEffects.update(state, places, this.seconds);
    this.paintTracks?.update(state, places, this.seconds);
    this.rain?.update(this.rig.focus, this.seconds, !this.isReduced && !isOverview);
    this.walk(state, delta);
    this.tricks.isStill = this.isReduced;
    this.tricks.update(snapshot, this.players.bodies(), this.seconds, delta);
    this.rides.isStill = this.isReduced;
    this.rides.update(snapshot, this.seconds, delta, isOverview);
    this.particles.update(delta);
    this.chatter.isStill = this.isReduced;
    this.chatter.update(snapshot, this.seconds, delta);
    this.exits.update(journey.overview, tick, this.rig.shot, this.rig.freeAspect < 1);
    this.decals.update(journey.overview, this.isReduced ? 0 : this.seconds);
    this.guide.update(journey.overview, 0);
    const sinceStart = tick - this.firstTick(state);
    this.guide.mesh.visible = sinceStart < GUIDE_TICKS && isOverview;
    this.sea?.update(this.seconds);
    this.gulls.mesh.visible = !isOverview;
    this.gulls.update(this.isReduced ? 0 : this.seconds);
    this.edges.update(watched, this.rig, isOverview || this.showcaseRadius !== null ? [] : this.marks(snapshot));
    this.ink.isStill = this.isReduced;
    this.ink.update(state, this.above(me, 0), this.rig, delta);
    this.vignette.share = this.showcaseRadius === null ? easeJourney(journey.descent) : 0;
    this.veil.visible = journey.fade > 0;
    this.veil.material.uniforms.share.value = journey.fade;
  }

  private firstTick({ tick }: MatchState): number {
    this.firstTickSeen ??= tick;
    return this.firstTickSeen;
  }

  leaveFree(frame: Area | null, covered: readonly Area[]): void {
    this.edges.frame = frame;
    this.edges.covered = covered;
  }

  overviewShot(): Shot {
    const half = (this.level.size * MAZE.cell) / 2;
    const { freeAspect: aspect } = this.rig;
    if (aspect < 1) return frameRectangle(half + UPRIGHT_ROOM, half + OVERVIEW_MARGIN, aspect, MAP_TILT);
    return frameRectangle(half + OVERVIEW_MARGIN, half + OVERVIEW_MARGIN + 0.6, aspect);
  }

  private aim({ state, places }: Snapshot, journey: ReturnType<typeof journeyAt>, delta: number): void {
    const { facingX, facingZ, mode, slide } = state.players[this.watched];
    const me = places[this.watched];
    const pull = mode === 'running' && state.tick >= 0 && !this.isReduced ? (slide ? LEAD_ON_A_SLIDE : LEAD) : 0;
    const ease = Math.min(1, delta * 2.6);
    this.lead.x += (facingX * pull - this.lead.x) * ease;
    this.lead.z += (facingZ * pull - this.lead.z) * ease;
    this.shake = Math.max(0, this.shake - delta);
    const sway = this.isReduced ? 0 : (this.shake / SHAKE_SECONDS) * 0.22 * Math.sin(this.shake * 70);
    const { rig, showcaseRadius } = this;
    const [width, height] = rig.size;
    const ground = this.groundAt(me.x, me.z);
    this.eyeHeight = this.eyeHeight === null ? ground : this.eyeHeight + (ground - this.eyeHeight) * (1 - Math.exp(-delta / CAMERA_LAG));
    const turned = this.isReduced ? 0 : Math.exp(-delta / TURNS_TO);
    this.away = { x: this.away.x * turned, z: this.away.z * turned };
    this.gaze = { x: me.x + this.away.x, z: me.z + this.away.z };
    const at = { x: this.gaze.x + this.lead.x + sway, z: this.gaze.z + this.lead.z, tilt: CAMERA_TILT, height: this.eyeHeight };
    if (showcaseRadius !== null) rig.show({ ...at, distance: frameCircle(showcaseRadius, rig.aspect) }, rig.freeCentre, 1);
    else {
      const below = { ...at, distance: frameGround(this.ground, { width, height }) };
      rig.show(shotAt(journey, this.overviewShot(), below), undefined, 1 - easeJourney(journey.descent), raceWindow({ width, height }));
    }
    this.light(journey.descent < STILL_FAR);
  }

  private light(isFar: boolean): void {
    const { shadow, target, position } = this.sun;
    if (isFar && this.hasFarShadow) return;
    const edge = (this.level.size * MAZE.cell) / 2 + SHADOW_OUT;
    const focus = isFar ? new Vector3() : this.rig.focus.clone();
    const ground = isFar ? [-edge, edge].flatMap((x) => [-edge, edge].map((z) => new Vector3(x, 0, z))) : this.rig.groundCorners().map((corner) => corner.sub(focus));
    const axes = [new Vector3(), new Vector3(), new Vector3()] as const;
    new Matrix4().lookAt(SUN_FROM, new Vector3(), new Vector3(0, 1, 0)).extractBasis(...axes);
    const corners = [this.deepest, this.highest + TALLEST].flatMap((height) => ground.map((corner) => corner.clone().setY(height - focus.y)));
    const [across, up, deep] = axes.map((axis) => {
      const reaches = corners.map((corner) => corner.dot(axis));
      return { least: Math.floor(Math.min(...reaches)) - SHADOW_ROOM, most: Math.ceil(Math.max(...reaches)) + SHADOW_ROOM };
    });
    for (const [axis, { least, most }, texels] of [[axes[0], across, shadow.mapSize.x], [axes[1], up, shadow.mapSize.y]] as const) {
      const texel = (most - least) / texels;
      const place = focus.dot(axis);
      focus.addScaledVector(axis, Math.round(place / texel) * texel - place);
    }
    target.position.copy(focus);
    position.copy(focus).addScaledVector(SUN_FROM, deep.most + 1);
    Object.assign(shadow.camera, { left: across.least, right: across.most, top: up.most, bottom: up.least, near: 1, far: deep.most - deep.least + 1 });
    shadow.camera.updateProjectionMatrix();
    target.updateMatrixWorld();
    shadow.autoUpdate = !isFar;
    shadow.needsUpdate = true;
    this.hasFarShadow = isFar;
  }

  private marks({ state, chaser, movers, gulls, bodies, places }: Snapshot): EdgeMark[] {
    const own = this.watched;
    const me = places[own];
    const marks: EdgeMark[] = [];
    if (state.chaser.target === own && (state.chaser.mode === 'warning' || state.chaser.mode === 'chasing')) marks.push({ x: chaser.x, z: chaser.z, kind: 'chaser' });
    for (const mover of movers) {
      const { x, z, hazard } = mover;
      const isTraveller = this.level.hazards[hazard].track.length > 0;
      if (isTraveller && isOnTheRoad(mover, poseOfHazard(this.level, state, hazard)) && lengthOf(x - me.x, z - me.z) <= MOVER_HEARD) marks.push({ x, z, kind: 'mover' });
    }
    const lambona = own === this.own && gulls[own].phase === 'following' ? this.lambonas.whereOwnIs() : null;
    if (lambona) marks.push({ x: lambona.x, z: lambona.z, kind: 'gull' });
    for (const shell of bodies) if (shell.trick === 'vieira' && isComingAt(this.level, shell, me) && !isStillHarmlessTo(shell, own)) marks.push({ x: shell.x, z: shell.z, kind: 'shell' });
    for (const { trick, by, victim } of state.tricks?.threats ?? []) if (trick === 'orballo' && victim === own) marks.push({ x: places[by].x, z: places[by].z, kind: 'cloud' });
    if (state.tick >= BEACONS_LIT_AT) marks.push(...this.level.exits.map((exit): EdgeMark => ({ ...exitPlace(this.level, exit, 0), kind: 'exit' })));
    return marks.filter(({ x, z }) => !this.vision.sees(x, z));
  }

  private land({ players }: MatchState): void {
    players.forEach(({ fall }, index) => {
      if (this.isDropping[index] && fall === null) this.puff(index, 2.2);
      this.isDropping[index] = fall?.into === 'drop';
    });
  }

  private walk({ players }: MatchState, delta: number): void {
    players.forEach(({ vx, vz, airTicks, fall, mode, slide }, index) => {
      if (mode !== 'running' || fall || slide || airTicks > 0 || Math.abs(vx) + Math.abs(vz) < 0.05) return;
      this.strides[index] += delta;
      if (this.strides[index] < STEP_SECONDS) return;
      this.strides[index] = 0;
      this.puff(index, 0.34);
    });
  }

  private above({ x, z }: { x: number; z: number }, height: number): { x: number; y: number; z: number; floor: number } {
    const floor = this.groundAt(x, z);
    return { x, y: floor + height, z, floor };
  }

  private puff(player: number, share: number): void {
    const { x, z } = this.placeOf(player);
    if (!this.vision.sees(x, z)) return;
    const { isWet } = this.look.zones[zoneAt(this.level.seed, x, z)];
    const kind = isWet ? SPLASH : DUST;
    this.particles.burst({ ...kind, ...this.above({ x, z }, 0.12), count: kind.count * share });
  }

  private placeOf(player: number): Place {
    return this.last?.places[player] ?? { x: 0, z: 0, height: 0 };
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
      this.walls, this.signpost, this.floor, this.gulls, this.lambonas, this.exits, this.decals, this.guide, this.hazards, this.players, this.threads, this.chaser, this.helpers, this.pickups, this.particles, this.chatter, this.groundEffects, this.tricks, this.rides, this.vignette, this.ink, this.edges, this.owned,
    ]) part?.dispose();
    this.relief?.dispose();
    this.sea?.dispose();
    this.inland?.dispose();
    this.ownMark?.dispose();
    this.nameTags?.dispose();
    this.paintTracks?.dispose();
    this.rain?.dispose();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.scene.clear();
  }
}
