import { Color, Euler, Group, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import { JUGGLES } from '../../characters/animation/antics';
import { mix, smooth } from '../../characters/math';
import { BODY_BONES, type BodyBone, HAND, type Point } from '../../characters/rig';
import { placeOnSlide } from '../../sim/slides';
import { centreX, centreZ } from '../../sim/space';
import { spinLeft } from '../../sim/tricks/shells';
import { CLOUD, EFFECTS, FIRE, SHELL } from '../../sim/tricks/tables';
import type { Threat, TrickBody, Tricks } from '../../sim/tricks/types';
import type { Level, PlayerState, SimEvent } from '../../sim/types';
import { comingShare } from '../actors/Antics';
import { type Body, TOKEN_SIZE } from '../actors/Players';
import { tokenSize } from '../actors/Tokens';
import { CAMERA_TILT } from '../CameraRig';
import { PALETTE, PLAYER_COLOURS } from '../core/palette';
import type { Triple } from '../core/ShapeBuilder';
import { BODY_ROOM, type Vision } from '../core/Vision';
import { type GroundAt, type LieAt, lieOf } from '../maze/ground';
import type { Snapshot } from '../WorldView';
import { clearWay } from './clearWay';
import { type FloorMark, FloorMarks } from './FloorMarks';
import { Props, type ShapeId } from './Props';

interface Spot {
  x: number;
  z: number;
}

interface Placed extends Spot {
  height: number;
}

interface Guest {
  flame: number;
  umbrella: Matrix4 | null;
  gripper: number | null;
  bow: number;
}

interface Flown {
  from: Matrix4;
  seconds: number;
  side: number;
}

const HAND_HEIGHT = 2.75;
const HAND_ASIDE = 0.68;
const ITEM_SIZE = 1.05;
const TO_CAMERA = -CAMERA_TILT * 0.8;
const OPENING_SECONDS = 0.3;
const RISE_SECONDS = 0.15;
const LAST_SECOND = 60;
const FLIGHT_SECONDS = 1.1;
const FLIPS_WITHIN = 0.22;
const BOW_SECONDS = 0.7;
const CLOUD_HEIGHT = 3.35;
const CLOUD_FROM = 9;
const CLOUD_EASE = 9;
const RAIN_DROPS = 6;
const FOOT_DROPS = 4;
const SHELL_FALLS = 30;
const SLOPE_STEP = 0.2;
const SHELL_SPIN = SHELL.speed / 0.6;
const ARM_PIECES = 6;
const LIES_BELOW = 0.3;
const UP = new Vector3(0, 1, 0);
const FARTHEST = 9;
const PLATE_HEIGHT = 1.1;
const LICKS = 5;
const TARGET_SIZE = 1.45;
const BESIDE = 2.2;
const TOKEN_ROOM = 1.4;
const OVER_THE_PEELS = 0.5;
const OVER_THE_CROWD = 2.5;
const OWN_CLOUD_RISES = 0.9;
const LICK_LENGTH = 0.66;
const DODGED_REACH = 0.7;
const THROW_FROM = 2.1;
const THROW_RISE = 1.7;
const WAVES_AT = 34;
const AIM_SHARE = 0.55;

const BLUE = new Color(0x6ec8ff);
const BLUSH = new Color(0xff8fa0);
const BURNING = new Color(0xe8391f);
const INK = new Color(PALETTE.ink);
const WATER = new Color(0xd6f3ff);
const SMELL = new Color(0xe4f0a8);
const HERBAL = new Color(0xa8e27c);
const HASTE = new Color(0xffd34d);
const TINTS = PLAYER_COLOURS.map((colour) => new Color(colour));
const ELBOW = BODY_BONES.find(({ name }) => name === 'foreArmR')!.at;
const PALM = new Vector3(-HAND.x - ELBOW[0], HAND.y - ELBOW[1], HAND.z - ELBOW[2]);
const ALONG_FOREARM = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), PALM.clone().normalize());
const BLOTS: readonly (readonly [bone: BodyBone, at: Point, size: number])[] = [['head', [0.16, 1.2, 0.26], 0.17], ['head', [-0.2, 1.34, 0.16], 0.2], ['chest', [0.06, 0.68, 0.17], 0.18]];

const turnsIn = (seconds: number, pace: number): number => (((seconds * pace) % 1) + 1) % 1;
const sized = (size: number | Triple): Vector3 => (typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size));

function placed(at: Triple, turn: Triple = [0, 0, 0], size: number | Triple = 1): Matrix4 {
  return new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn, 'YXZ')), sized(size));
}

function onBody({ model }: Body, bone: BodyBone, [x, y, z]: Point, turn: Triple = [0, 0, 0], size: number | Triple = 1): Matrix4 {
  const [restX, restY, restZ] = BODY_BONES.find(({ name }) => name === bone)!.at;
  return model.worldOf(bone).multiply(placed([x - restX, y - restY, z - restZ], turn, size));
}

export function easedFall(height: number | undefined, speed: number, ground: number, delta: number): { height: number; speed: number } {
  const isOnSlope = speed === 0 && height !== undefined && height - ground < SLOPE_STEP;
  if (height === undefined || ground >= height || isOnSlope) return { height: ground, speed: 0 };
  const faster = speed + SHELL_FALLS * delta;
  const next = height - faster * delta;
  return next <= ground ? { height: ground, speed: 0 } : { height: next, speed: faster };
}

export class TrickStage {
  readonly group = new Group();
  isStill = false;
  private readonly props: Props;
  private readonly marks = new FloorMarks();
  private readonly guests: Guest[] = [];
  private readonly openings = new Map<number, number>();
  private readonly shells = new Map<number, { height: number; speed: number }>();
  private readonly flown: Flown[] = [];
  private cloudAt: Vector3 | null = null;
  private seconds = 0;
  private delta = 0;

  constructor(
    private readonly level: Level,
    material: Material,
    private readonly vision: Vision,
    private readonly groundAt: GroundAt,
    private readonly lieAt: LieAt = (x, z) => lieOf(groundAt, x, z),
    private readonly own = 0,
  ) {
    this.group.name = 'tricks';
    this.props = new Props(material);
    this.group.add(this.props.mesh, this.marks.mesh);
  }

  private guestOf(index: number): Guest {
    return (this.guests[index] ??= { flame: 0, umbrella: null, gripper: null, bow: 0 });
  }

  react(event: SimEvent, _snapshot: Snapshot): void {
    if (event.type === 'basket' && event.player === this.own) this.openings.set(event.basket, 0);
    if (event.type === 'trick' && event.trick === 'polbo') this.guestOf(event.player).gripper = event.by;
    if (event.type !== 'umbrellaFlips') return;
    const { umbrella } = this.guestOf(event.player);
    if (umbrella) this.flown.push({ from: umbrella.clone(), seconds: 0, side: event.player % 2 ? -1 : 1 });
  }

  update({ state, places, bodies }: Snapshot, people: readonly (Body | null)[], seconds: number, delta: number): void {
    const { tricks } = state;
    if (tricks === null) return;
    this.seconds = this.isStill ? 0 : seconds;
    this.delta = delta;
    this.props.clear();
    this.marks.clear();
    places.forEach((place, index) => {
      const player = state.players[index];
      if (player.mode === 'out') return;
      if (player.item) this.float(player.item, place, index);
      this.dress(player, places, index, people);
      this.sayingSorry(place, index, tricks);
    });
    for (const { by } of tricks.slaps) this.raiseHand(people[by]);
    for (const threat of tricks.threats) this.threaten(threat, places, people);
    this.gather(tricks, places);
    for (const { x, z, ticksLeft } of tricks.puddles) {
      this.mark({ kind: 'puddle', x, z, size: CLOUD.puddleRadius * 1.15, share: smooth(0, 24, ticksLeft), phase: this.seconds * 0.7 });
    }
    for (const body of bodies) this.lay(body, places, state.players);
    this.findMe(state.players, tricks, places, bodies);
    for (const threat of tricks.threats) this.markTheFall(threat);
    for (const id of this.shells.keys()) if (!bodies.some((body) => body.id === id)) this.shells.delete(id);
    this.blowAway();
    if (state.tick >= 0) this.layBaskets(tricks);
    this.props.show();
    this.marks.show();
  }

  private findMe(players: readonly PlayerState[], { puddles }: Tricks, places: Snapshot['places'], bodies: readonly TrickBody[]): void {
    const { x, z, footing } = places[this.own];
    if (players[this.own].mode === 'out') return;
    const isBeside = (spot: Spot): boolean => Math.hypot(spot.x - x, spot.z - z) < BESIDE;
    const isCrowded = places.some((place, index) => index !== this.own && players[index].mode !== 'out' && isBeside(place));
    if (!isCrowded && ![...bodies, ...puddles].some(isBeside)) return;
    const size = tokenSize(TOKEN_SIZE, footing?.lift ?? 0);
    this.mark({ kind: 'own', x, z, size: size * TOKEN_ROOM, share: isCrowded ? OVER_THE_CROWD : OVER_THE_PEELS, phase: size, seat: this.own % 4, tint: TINTS[this.own % 4] });
  }

  private markTheFall(threat: Threat): void {
    const { trick, x, z } = threat;
    if (trick === 'chestnut' || trick === 'loaf') this.mark({ kind: 'target', x, z, size: TARGET_SIZE, share: comingShare(threat) });
  }

  private sees({ x, z }: Spot): boolean {
    return this.vision.sees(x, z, BODY_ROOM);
  }

  private put(id: ShapeId, spot: Spot, height: number, turn: Triple = [0, 0, 0], size: number | Triple = 1, tint?: Color): void {
    if (!this.sees(spot)) return;
    const { y, alongX, alongZ } = lieOf(this.groundAt, spot.x, spot.z);
    const lying = new Quaternion();
    if (height < LIES_BELOW) lying.setFromUnitVectors(UP, new Vector3(-alongX, 1, -alongZ).normalize());
    const turned = lying.multiply(new Quaternion().setFromEuler(new Euler(...turn, 'YXZ')));
    this.props.add(id, new Matrix4().compose(new Vector3(spot.x, y + height, spot.z), turned, sized(size)), tint);
  }

  private mark(mark: Omit<FloorMark, 'lie'>): void {
    if (this.sees(mark)) this.marks.add({ ...mark, lie: this.lieAt(mark.x, mark.z) });
  }

  private float(id: ShapeId, { x, z, height }: Placed, index: number): void {
    const bob = Math.sin(this.seconds * 2.6 + index) * 0.05;
    const turn = Math.sin(this.seconds * 1.4 + index) * 0.22;
    this.put(id, { x: x - HAND_ASIDE, z }, height + HAND_HEIGHT + bob, [TO_CAMERA, turn, 0], ITEM_SIZE);
  }

  private layBaskets({ baskets }: Tricks): void {
    baskets.forEach(({ cell, openedBy, ride }, index) => {
      const spot = ride ? placeOnSlide(this.level, this.level.slides[ride.slide], ride.along, ride.lane) : { x: centreX(this.level.size, cell), z: centreZ(this.level.size, cell) };
      const raised = this.lieAt(spot.x, spot.z).y - this.groundAt(spot.x, spot.z);
      const opening = this.openings.get(index);
      if (opening !== undefined) this.openings.set(index, opening + this.delta);
      const share = openedBy.includes(this.own) ? Math.min(1, (opening ?? OPENING_SECONDS) / OPENING_SECONDS) : 0;
      const hop = this.isStill ? 0 : Math.sin(share * Math.PI);
      const size = 1.15 - share * 0.2;
      this.mark({ kind: 'shadow', ...spot, size: 0.95, alpha: 0.8 });
      this.put('basket', spot, raised + hop * 0.35, [0, 0.3, 0], [size * (1 - hop * 0.1), size * (1 + hop * 0.2), size * (1 - hop * 0.1)]);
      const cloth = { x: spot.x + share * 0.62, z: spot.z + share * 0.22 };
      this.put('cloth', cloth, raised + mix(0.42 * size, 0.24, share) + hop * 0.8, [share * 0.5, 0.3 + share * 0.5, share * -0.6], size * (0.86 - share * 0.16));
    });
  }

  private dress(player: PlayerState, places: readonly Placed[], index: number, people: readonly (Body | null)[]): void {
    const { effects, facingX, facingZ } = player;
    const guest = this.guestOf(index);
    const body = people[index];
    const wanted = effects.flame === 0 ? 0 : effects.flame < LAST_SECOND ? 0.5 : 1;
    guest.flame += Math.max(-this.delta / RISE_SECONDS, Math.min(this.delta / RISE_SECONDS, wanted - guest.flame));
    guest.umbrella = null;
    if (!body) return;
    const place = places[index];
    const { x, z } = place;
    const heading = Math.atan2(facingX, facingZ);
    if (guest.flame > 0.01) this.light(guest.flame, body, place);
    if (effects.umbrella > 0) {
      const isMine = index === this.own;
      const wide = isMine ? 0.64 : 0.74;
      const opened = smooth(EFFECTS.umbrella.ticks, EFFECTS.umbrella.ticks - 10, effects.umbrella);
      guest.umbrella = onBody(body, 'chest', [0.06, isMine ? 1.62 : 1.42, isMine ? -0.62 : -0.5], [-0.62, 0, 0], [opened * wide, wide, opened * wide]);
      this.props.add('umbrella', guest.umbrella);
    }
    if (effects.garlic > 0) {
      this.props.add('collar', onBody(body, 'chest', [0, 0.76, 0.03]));
      this.mark({ kind: 'smell', x, z, size: 2.5, phase: this.isStill ? 0.2 : turnsIn(this.seconds, 0.45), tint: SMELL });
    }
    if (effects.herbs > 0) {
      this.blush(body, BLUSH, 0.12);
      this.mark({ kind: 'trail', x, z, size: 1.8, turn: heading, phase: this.seconds * 9, tint: HERBAL });
    }
    if (effects.pepper > 0) this.mark({ kind: 'trail', x, z, size: 1.8, turn: heading, share: 0, tint: HASTE });
    if (effects.inked > 0) for (const [bone, at, size] of BLOTS) this.props.add('dot', onBody(body, bone, at, [0, 0, 0], [size, size, size * 0.55]), INK);
    if (effects.wet > 0) this.splash(place);
    if (effects.scalded > 0) this.scald(body);
    if (effects.gripped > 0) this.grip(place, guest, body, places, people);
    else guest.gripper = null;
  }

  private sayingSorry(place: Placed, index: number, { threats }: Tricks): void {
    const guest = this.guestOf(index);
    if (threats.some(({ trick, by }) => trick === 'tinta' && by === index)) {
      guest.bow = BOW_SECONDS;
      return;
    }
    guest.bow = Math.max(0, guest.bow - this.delta);
    if (guest.bow > 0) this.apologise(place, 1 - guest.bow / BOW_SECONDS);
  }

  private light(level: number, body: Body, { x, z }: Spot): void {
    const pot: Point = [0, 0.78, 0.66];
    this.props.add('pot', onBody(body, 'root', pot, [0, 0, 0], 0.7));
    this.props.add('ladle', onBody(body, 'root', pot, [0, -Math.PI + this.seconds * Math.PI * 1.6, 0], 0.7));
    [[0, 1, 0], [-0.14, 0.7, 1.9], [0.14, 0.7, 3.6]].forEach(([aside, tall, late]) => {
      const sway = Math.sin(this.seconds * 5 + late);
      this.props.add('flame', onBody(body, 'root', [aside, 0.84, 0.64], [0, 0, sway * 0.14], [0.5, tall * level * (0.85 + sway * 0.06), 0.5]));
    });
    this.mark({ kind: 'flames', x, z, size: 1.1, alpha: Math.min(1, level * 2), phase: this.seconds * 0.35, tint: BLUE });
  }

  private blush(body: Body, tint: Color, size: number): void {
    for (const side of [-1, 1]) this.props.add('dot', onBody(body, 'head', [side * 0.2, 1.03, 0.215], [0, side * 0.7, 0], [size, size * 0.85, size * 0.6]), tint);
  }

  private flush(body: Body, share: number): void {
    this.blush(body, BURNING, 0.14 + share * 0.2);
    for (const side of [-1, 1]) {
      const steam = this.isStill ? 0.5 : turnsIn(this.seconds + side * 0.2, 1.6);
      this.props.add('dot', onBody(body, 'head', [side * (0.36 + steam * 0.2), 1.2 + steam * 0.22, 0], [0, 0, 0], 0.13 * share * (1.2 - steam)));
    }
  }

  private splash({ x, z, height }: Placed): void {
    for (let drop = 0; drop < FOOT_DROPS; drop++) {
      const turn = (drop / FOOT_DROPS) * Math.PI * 2 + 0.5;
      const hop = this.isStill ? 0.5 : turnsIn(this.seconds + drop * 0.23, 1.5);
      const out = 0.6 + hop * 0.35;
      this.put('dot', { x: x + Math.sin(turn) * out, z: z + Math.cos(turn) * out }, height + 0.35 + Math.sin(hop * Math.PI) * 0.7, [0, 0, 0], 0.2, WATER);
    }
  }

  private raiseHand(body: Body | null): void {
    if (!body) return;
    const swollen = 1.3 + body.antics.shareOf('slapping') * 0.7;
    const hand = body.model.worldOf('foreArmR').multiply(new Matrix4().compose(PALM, ALONG_FOREARM, sized(1)));
    this.props.add('hand', hand.clone().multiply(placed([0, 0.02, 0], [0, 0, 0], swollen)), new Color(body.skin));
    this.props.add('sleeve', hand);
  }

  private scald(body: Body): void {
    if (body.antics.scaldedBy === 'fire') {
      this.flush(body, 0.7);
      return;
    }
    if (body.antics.scaldedBy === 'loaf') {
      this.props.add('loaf', onBody(body, 'chest', [0, 0.92, 0.4], [0, 0, 0], 0.62));
      return;
    }
    const toss = this.isStill ? 0 : Math.sin(body.antics.secondsOf('juggling') * Math.PI * JUGGLES);
    this.props.add('chestnut', onBody(body, 'chest', [toss * -0.24, 0.84 + (1 - toss * toss) * 0.24, 0.42], [0, 0, toss * 2], 0.72));
  }

  private raxo(from: Vector3, to: Vector3, reach: number, curl: number): void {
    const along = to.clone().sub(from);
    const flat = Math.hypot(along.x, along.z);
    const clear = clearWay(this.level, from, along, flat);
    const long = Math.min(along.length() * Math.min(reach, flat > 0 ? clear / flat : 1), FARTHEST);
    const across = new Vector3(along.z, 0, -along.x).normalize();
    along.normalize();
    const pointAt = (far: number): Vector3 => {
      const share = far / Math.max(long, 0.01);
      const wave = Math.sin(share * 5 + this.seconds * 5) * curl * Math.sin(share * Math.PI);
      const spot = from.clone().addScaledVector(along, far).addScaledVector(across, wave);
      spot.y = Math.max(spot.y + Math.sin(share * Math.PI) * 0.45, this.groundAt(spot.x, spot.z) + 0.25);
      return spot;
    };
    for (let piece = 0; piece < ARM_PIECES; piece++) {
      const [start, end] = [pointAt((piece / ARM_PIECES) * long), pointAt(((piece + 1) / ARM_PIECES) * long)];
      const step = end.clone().sub(start);
      const thick = 1.3 - (piece / ARM_PIECES) * 0.5;
      const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), step.clone().normalize());
      const isLast = piece === ARM_PIECES - 1;
      this.props.add(isLast ? 'raxoTip' : 'raxo', new Matrix4().compose(start.lerp(end, 0.5), turn, new Vector3(thick, thick, (step.length() / 0.64) * (isLast ? 1.1 : 1.2))));
    }
  }

  private plateOf(body: Body | null, { x, z, height }: Placed): Vector3 {
    if (!body) return new Vector3(x, this.groundAt(x, z) + height + PLATE_HEIGHT, z);
    return new Vector3().setFromMatrixPosition(onBody(body, 'chest', [0, 0.78, 0.5]));
  }

  private serve(body: Body | null, place: Placed): void {
    const { x, y, z } = this.plateOf(body, place);
    this.props.add('polbo', placed([x, y, z], [0.25, this.seconds * 0.6, 0], 0.95));
  }

  private grip(place: Placed, { gripper }: Guest, body: Body, places: readonly Placed[], people: readonly (Body | null)[]): void {
    const turn = this.isStill ? 0 : Math.sin(this.seconds * 8) * 0.12;
    this.props.add('coil', onBody(body, 'root', [0, 0.5, 0], [0, turn, 0], [1.05, 1, 1.05]));
    this.props.add('toothpick', onBody(body, 'foreArmR', [-HAND.x, HAND.y - 0.1, HAND.z], [0.5, 0, 0.3], 0.8));
    if (gripper === null) return;
    const [giver, from] = [people[gripper], places[gripper]];
    this.serve(giver, from);
    this.raxo(this.plateOf(giver, from), new Vector3(place.x, this.groundAt(place.x, place.z) + 0.85, place.z), 1, this.isStill ? 0 : 0.18);
  }

  private threaten(threat: Threat, places: readonly Placed[], people: readonly (Body | null)[]): void {
    const { trick, by, victim, x, z } = threat;
    const share = comingShare(threat);
    const giver = people[by];
    const from = places[by];
    if (trick === 'chestnut' || trick === 'loaf') {
      const spot = { x: mix(from.x, x, share), z: mix(from.z, z, share) };
      const [start, end] = [this.groundAt(from.x, from.z) + from.height + THROW_FROM, this.groundAt(x, z) + 0.5];
      this.put(trick, spot, mix(start, end, share) + 4 * share * (1 - share) * THROW_RISE - this.groundAt(spot.x, spot.z), [this.isStill ? 0 : share * 9, 0, 0], 1.15);
    } else if (trick === 'fire' && giver) this.flush(giver, share);
    else if (trick === 'tinta' && giver) this.squirt(from, share);
    else if (trick === 'polbo') this.reachOut(giver, from, places[victim], share, threat.isDodged);
  }

  private squirt({ x, z, height }: Placed, share: number): void {
    const breath = smooth(0, 0.62, share);
    const blown = smooth(0.7, 0.8, share);
    const wide = 1.15 + breath * 0.6 - blown * 0.75;
    this.put('tinta', { x, z }, height + 2.7, [TO_CAMERA, 0, 0], [wide, 1.15 + breath * 0.15 + blown * 0.2, wide]);
    if (blown === 0) return;
    for (let drop = 0; drop < 5; drop++) {
      const turn = (drop / 5) * Math.PI * 2 + 0.4;
      const out = blown * 0.5 + smooth(0.8, 1, share) * 1.1;
      this.put('dot', { x: x + Math.sin(turn) * out, z: z + Math.cos(turn) * out }, height + 2.35 + Math.sin(share * Math.PI) * 0.3, [0, 0, 0], 0.26, INK);
    }
  }

  private apologise({ x, z, height }: Placed, share: number): void {
    const bow = Math.sin(Math.min(1, share * 1.25) * Math.PI);
    const size = 1.05 * smooth(1, 0.85, share);
    this.put('tinta', { x, z }, height + 2.65, [TO_CAMERA + bow * 1.1, 0, 0], size);
  }

  private reachOut(giver: Body | null, from: Placed, to: Placed, share: number, isDodged: boolean): void {
    const turn = Math.atan2(to.x - from.x, to.z - from.z);
    this.mark({ kind: 'raxo', x: to.x - Math.sin(turn) * 1.5, z: to.z - Math.cos(turn) * 1.5, size: 1.75, share: smooth(0, 0.7, share), phase: this.seconds * 6, turn, alpha: isDodged ? 0.35 : 1 });
    this.serve(giver, from);
    const aim = new Vector3(to.x, this.lieAt(to.x, to.z).y + (isDodged ? 0.1 : 0.6), to.z);
    const out = smooth(AIM_SHARE, 1, share);
    this.raxo(this.plateOf(giver, from), aim, (0.08 + out * 0.86) * (isDodged ? DODGED_REACH : 1), this.isStill ? 0 : 0.3);
  }

  private gather({ cloud, threats }: Tricks, places: readonly Placed[]): void {
    const coming = threats.find(({ trick }) => trick === 'orballo');
    const holder = coming?.victim ?? cloud?.holder;
    if (holder === undefined) {
      this.cloudAt = null;
      return;
    }
    const under = places[holder];
    const over = new Vector3(under.x, this.groundAt(under.x, under.z) + CLOUD_HEIGHT + (holder === this.own ? OWN_CLOUD_RISES : 0), under.z);
    if (coming) {
      const sent = places[coming.by];
      const away = Math.hypot(sent.x - under.x, sent.z - under.z);
      const far = CLOUD_FROM * (1 - smooth(0, 1, comingShare(coming)));
      const [stepX, stepZ] = away > 0.1 ? [(sent.x - under.x) / away, (sent.z - under.z) / away] : [1, 0];
      this.cloudAt = over.clone().add(new Vector3(stepX * far, 0, stepZ * far));
      this.cloudAt.y += (this.groundAt(sent.x, sent.z) - this.groundAt(under.x, under.z)) * Math.min(1, away > 0 ? far / away : 0);
    } else this.cloudAt = this.cloudAt ? this.cloudAt.lerp(over, Math.min(1, this.delta * CLOUD_EASE)) : over;
    const raised = coming ? 0 : under.height;
    this.rain(this.cloudAt.clone().setY(this.cloudAt.y + raised), !coming, cloud?.ticksLeft ?? Infinity);
  }

  private rain({ x, y, z }: Vector3, isRaining: boolean, ticksLeft: number): void {
    if (!this.sees({ x, z })) return;
    const fading = smooth(0, 18, ticksLeft);
    const bob = Math.sin(this.seconds * 2.6) * 0.07;
    this.mark({ kind: 'shadow', x, z, size: 1.3, alpha: 0.85 * fading });
    this.props.add('orballo', placed([x, y + bob, z], [TO_CAMERA, 0, bob * 0.6], [1.7 * fading, 1.55 * fading, 1.7 * fading]));
    if (!isRaining) return;
    for (let drop = 0; drop < RAIN_DROPS; drop++) {
      const turn = (drop / RAIN_DROPS) * Math.PI * 2;
      const fallen = this.isStill ? (drop * 0.37) % 1 : turnsIn(this.seconds + drop * 0.31, 1.3);
      this.props.add('drop', placed([x + Math.sin(turn) * 0.62, y - 0.5 - fallen * 2.4, z + Math.cos(turn) * 0.5], [0, 0, 0.08], fading));
    }
  }

  private lay(body: TrickBody, places: readonly Placed[], players: readonly PlayerState[]): void {
    const { trick, x, z, by } = body;
    if (trick === 'fire') this.breathe(body, places[by]);
    if (trick === 'platano') {
      const settled = smooth(0, 20, body.ticksLeft);
      this.mark({ kind: 'shadow', x, z, size: 0.75, alpha: 0.7 * settled });
      this.mark({ kind: 'owner', x, z, size: 0.95, share: by % 4, tint: TINTS[by % 4], alpha: settled });
      this.put('peel', { x, z }, 0.12, [0, body.id * 1.3, 0], 1.2 * settled);
    } else if (trick === 'vieira') this.roll(body, places[by], players[by]);
  }

  private breathe({ vx, vz, ticksLeft }: TrickBody, { x, z, height }: Placed): void {
    const spent = FIRE.ticks - ticksLeft;
    const level = Math.min(1, (spent + 1) / 9, ticksLeft / 9);
    if (level <= 0) return;
    const way = new Vector3(vx, 0, vz).normalize();
    const turn = Math.atan2(way.x, way.z);
    const mouth = this.groundAt(x, z) + height + 1.45;
    const long = clearWay(this.level, { x, z }, way, FIRE.reach);
    const shrunk = (long / FIRE.reach) * level;
    const farthest = long * level - LICK_LENGTH * 2.1 * shrunk;
    for (let lick = 0; lick < LICKS; lick++) {
      const share = lick / (LICKS - 1);
      const sway = Math.sin(this.seconds * 9 + lick * 1.7);
      const far = mix(0.4 * shrunk, farthest, share);
      const size = (0.75 + share * 1.35) * shrunk;
      const spot = { x: x + way.x * far, z: z + way.z * far };
      const above = Math.max(mouth - share * 0.55 - this.groundAt(spot.x, spot.z), 0.6);
      this.put('fire', spot, above + sway * 0.06 * share, [Math.PI / 2 - 0.12, turn, sway * 0.1], size);
    }
  }

  private roll(shell: TrickBody, thrower: Placed, { facingX, facingZ }: PlayerState): void {
    const { id, by, x, z, vx, vz, ticksLeft } = shell;
    const heading = Math.atan2(-vz, vx);
    if (spinLeft(shell) > 0) {
      const hand = { x: thrower.x - facingZ * 0.42, z: thrower.z + facingX * 0.42 };
      this.put('vieira', hand, thrower.height + 2.35, [TO_CAMERA * 0.6, 0, this.isStill ? 0 : ticksLeft * 0.5], 1.15);
      return;
    }
    const ground = this.groundAt(x, z);
    const known = this.shells.get(id);
    const fall = easedFall(known?.height, known?.speed ?? 0, ground, this.delta);
    this.shells.set(id, fall);
    const waving = smooth(WAVES_AT, WAVES_AT - 8, ticksLeft);
    const roll = this.isStill ? 0 : ticksLeft * SHELL_SPIN * (1 - waving);
    const wave = this.isStill ? 0 : Math.sin(ticksLeft * 0.28) * 0.45 * waving;
    this.mark({ kind: 'owner', x, z, size: 0.95, share: by % 4, tint: TINTS[by % 4] });
    this.put('vieira', { x, z }, fall.height - ground + 0.6, [TO_CAMERA * 0.7 * (vx < 0 ? -1 : 1), heading, roll + wave], 0.9 * smooth(0, 6, ticksLeft));
  }

  private blowAway(): void {
    for (const flight of [...this.flown]) {
      flight.seconds += this.delta;
      const share = flight.seconds / FLIGHT_SECONDS;
      if (share >= 1) {
        this.flown.splice(this.flown.indexOf(flight), 1);
        continue;
      }
      const flipped = mix(1, -1.05, smooth(0, FLIPS_WITHIN, share));
      const gone = smooth(FLIPS_WITHIN, 1, share);
      const wind = placed([flight.side * gone * 4.5, gone * 3.2, -gone * 1.5]);
      const spin = placed([0, 0, 0], [0, this.isStill ? 0 : gone * 5, 0], [1, flipped, 1]);
      this.props.add('umbrella', wind.multiply(flight.from).multiply(spin).scale(sized(1 - smooth(0.75, 1, share))));
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.props.dispose();
    this.marks.dispose();
  }
}
