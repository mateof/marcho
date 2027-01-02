import { Group, type Material } from 'three';
import { Animator } from '../../characters/animation/Animator';
import { DIZZY_SECONDS, JUMP_SECONDS } from '../../characters/animation/playerClips';
import { STARTLE_SECONDS, startled, YAWN_SECONDS, yawning } from '../../characters/animation/sprint';
import type { Pose } from '../../characters/animation/pose';
import { clipsOf, createCharacter, isPlayer, type RoleId, trinketsOf } from '../../characters/cast';
import type { CharacterModel } from '../../characters/CharacterModel';
import { PEOPLE } from '../../characters/people';
import { TrinketModels } from '../../characters/TrinketModels';
import type { Outfit } from '../../characters/wardrobe/pieces';
import { heightOf } from '../../sim/player';
import { shieldLeft } from '../../sim/setbacks';
import { hopHeightOf } from '../../sim/slides';
import { GULLS, PENALTY, PLAYER, RELIEF, STREAM, TICK_RATE } from '../../sim/tuning';
import type { Level, MatchState, PlayerState, SimEvent } from '../../sim/types';
import { PALETTE } from '../core/palette';
import { BODY_ROOM, type Vision } from '../core/Vision';
import { Mess } from '../lambona/Mess';
import { type GroundAt, groundOf, lieOf } from '../maze/ground';
import { showTrinkets } from '../shadelessTrinkets';
import { Antics } from './Antics';
import { clipOfPlayer } from './playerClip';
import { COVERS_ORDER, Silhouette } from './Silhouette';
import { type Footing, Tokens } from './Tokens';

export const PLAYER_SIZE = 1.5;
export const TOKEN_SIZE = PLAYER_SIZE * 0.62;
const TURN_SPEED = 14;
const GESTURE_SECONDS = 2.6;
const SUNK = 0.34;
const FINISH_STEP = 1.15;
const SPIN_SPEED = Math.PI * 5;
const RUSH_LEAN = 0.34;
const RUSH_STEPS = 2;
const SLIDING_LEAN = 0.12;
const LEAN = 0.9;
const LEAN_SPEED = 9;
const SQUASH = { seconds: 0.14, share: 0.24 };
const SOAKED = { depth: 0.32, until: 0.4, hop: 0.45 };

export interface Entrant {
  role: RoleId;
  outfit?: Outfit;
}

export interface Place {
  x: number;
  z: number;
  height: number;
  footing?: Footing;
}

export interface Body {
  model: CharacterModel;
  antics: Antics;
  skin: number;
}

interface Actor {
  role: RoleId;
  model: CharacterModel;
  mess: Mess;
  antics: Antics;
  animator: Animator<string>;
  trinkets: TrinketModels;
  heading: number;
  lean: number;
  gesture: number;
  sinceRushBegan: number;
  sinceRushEnded: number;
  isRushing: boolean;
  squash: number;
  isFalling: boolean;
  clips: ReturnType<typeof clipsOf>;
}

const CLIP_PACE: Record<string, number> = {
  jump: JUMP_SECONDS / (PLAYER.jumpTicks / TICK_RATE),
  dizzy: DIZZY_SECONDS / (PENALTY.stunTicks / TICK_RATE),
};

const turnTowards = (from: number, to: number, step: number): number => {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-step, Math.min(step, gap));
};

export function finishSpot(player: PlayerState, index: number): { x: number; z: number } {
  if (player.mode !== 'out') return player;
  const outX = Math.abs(player.x) > Math.abs(player.z) ? Math.sign(player.x) : 0;
  const outZ = outX === 0 ? Math.sign(player.z) : 0;
  const aside = (index - 1.5) * FINISH_STEP;
  return { x: player.x + outX * 2.3 + outZ * aside, z: player.z + outZ * 2.3 + outX * aside };
}

function paceOf({ fall, stainTicks, effects }: PlayerState, clip: string): number {
  if (fall) return (JUMP_SECONDS * TICK_RATE) / (fall.into === 'drop' ? RELIEF.fallTicks : STREAM.outTicks);
  if (clip === 'run' && stainTicks > 0) return GULLS.stainedPace;
  return clip === 'run' && effects.rush > 0 ? RUSH_STEPS : (CLIP_PACE[clip] ?? 1);
}

export class Players {
  readonly group = new Group();
  readonly tokens: Tokens;
  isStill = false;
  private readonly actors: Actor[];
  private readonly silhouette: Silhouette;
  private readonly groundAt: GroundAt;

  constructor(
    entrants: readonly Entrant[],
    material: Material,
    private readonly level: Level,
    private readonly vision: Vision,
    private readonly own = 0,
  ) {
    this.groundAt = groundOf(level);
    this.tokens = new Tokens(entrants.length, own);
    this.actors = entrants.map(({ role, outfit }, index) => {
      const model = createCharacter(role, material, outfit);
      const clips = clipsOf(role, outfit);
      const trinkets = new TrinketModels(material);
      const holder = new Group();
      holder.add(model.mesh, trinkets.group);
      holder.scale.setScalar(PLAYER_SIZE);
      holder.rotation.order = 'YXZ';
      model.mesh.receiveShadow = true;
      if (index !== own) model.mesh.renderOrder = COVERS_ORDER;
      this.group.add(holder);
      const mess = new Mess(model);
      const antics = new Antics(index);
      const actor = { role, model, mess, antics, clips, trinkets, heading: 0, lean: 0, gesture: 0, sinceRushBegan: Infinity, sinceRushEnded: Infinity, isRushing: false, squash: 0, isFalling: false };
      const show = (pose: Pose): void => {
        const posed = antics.posed(mess.posed(pose));
        if (actor.sinceRushBegan < STARTLE_SECONDS) model.show(startled(posed, actor.sinceRushBegan));
        else model.show(actor.sinceRushEnded < YAWN_SECONDS && !mess.isWiping ? yawning(posed, actor.sinceRushEnded) : posed);
      };
      return Object.assign(actor, { animator: new Animator({ show }, clips, 'idle') });
    });
    this.silhouette = new Silhouette(this.actors[own].model, own);
    this.group.add(this.tokens.mesh);
  }

  react(event: SimEvent): void {
    for (const { antics } of this.actors) antics.react(event);
    if (event.type === 'gesture' || event.type === 'greet' || event.type === 'shout') this.actors[event.player].gesture = GESTURE_SECONDS;
  }

  update(state: MatchState, places: readonly Place[], delta: number): void {
    const { players } = state;
    this.actors.forEach((actor, index) => {
      const player = players[index];
      const { x, z, height } = places[index];
      const { sinkTicks, isPatched, heldBy } = player;
      const holder = actor.model.mesh.parent as Group;
      this.feelRush(actor, player, delta);
      actor.gesture = Math.max(0, actor.gesture - delta);
      actor.mess.update(player, delta);
      actor.antics.isStill = this.isStill;
      actor.antics.update(state, delta);
      actor.squash = actor.isFalling && player.fall === null ? SQUASH.seconds : Math.max(0, actor.squash - delta);
      actor.isFalling = player.fall?.into === 'drop';
      const isVisible = index === this.own || this.vision.sees(x, z, BODY_ROOM);
      holder.visible = isVisible;
      const clip = heldBy !== null && player.mode === 'running' ? 'idle' : clipOfPlayer(player, actor.gesture > 0);
      actor.animator.play(clip);
      if (actor.animator.finished) actor.animator.play(clip, 0);
      if (!isVisible) return;
      const wanted = player.mode === 'out' ? 0 : Math.atan2(player.facingX, player.facingZ);
      const isDancing = heldBy !== null && this.level.hazards[heldBy].kind === 'balbina';
      actor.heading = isDancing ? actor.heading + SPIN_SPEED * delta : turnTowards(actor.heading, wanted, TURN_SPEED * delta);
      const { y, alongX, alongZ } = lieOf(this.groundAt, x, z);
      const climb = height > 0 || player.mode === 'out' ? 0 : alongX * Math.sin(actor.heading) + alongZ * Math.cos(actor.heading);
      const isRushing = clip === 'run' && player.effects.rush > 0;
      const leaning = climb * LEAN + (isRushing ? RUSH_LEAN : player.slide ? SLIDING_LEAN : 0);
      actor.lean += (leaning - actor.lean) * Math.min(1, delta * LEAN_SPEED);
      holder.position.set(x, y + height - Math.min(1, sinkTicks / 20) * SUNK, z);
      holder.rotation.set(actor.lean, actor.heading, 0, 'YXZ');
      holder.scale.y = PLAYER_SIZE * (1 - SQUASH.share * Math.sin((actor.squash / SQUASH.seconds) * Math.PI));
      if (actor.model.isPatched !== isPatched) actor.model.isPatched = isPatched;
      actor.animator.update(delta * paceOf(player, clip));
      const { lift, turn } = actor.antics.hat();
      actor.model.liftHat(lift, turn);
      const { loops, seconds } = actor.clips[clip];
      showTrinkets(actor.trinkets, trinketsOf(actor.role, clip, loops ? actor.animator.time % seconds : actor.animator.time));
    });
    this.tokens.update(
      places.map(({ x, z, height, footing }, index) => ({
        x,
        z,
        height: height - (footing?.lift ?? 0),
        lie: footing ?? lieOf(this.groundAt, x, z),
        lift: footing?.lift ?? 0,
        isShielded: shieldLeft(players[index]) > 0,
        isVisible: index === this.own || this.vision.sees(x, z, BODY_ROOM),
      })),
      TOKEN_SIZE,
    );
  }

  private feelRush(actor: Actor, { effects, mode }: PlayerState, delta: number): void {
    const isRushing = effects.rush > 0;
    actor.sinceRushBegan = isRushing && !actor.isRushing ? 0 : actor.sinceRushBegan + delta;
    actor.sinceRushEnded = !isRushing && actor.isRushing && mode === 'running' ? 0 : actor.sinceRushEnded + delta;
    if (isRushing || mode !== 'running') actor.sinceRushEnded = Infinity;
    actor.isRushing = isRushing;
  }

  messes(): (Mess | null)[] {
    return this.actors.map(({ model, mess }) => (model.mesh.parent?.visible ? mess : null));
  }

  bodies(): (Body | null)[] {
    return this.actors.map(({ role, model, antics }) => (model.mesh.parent?.visible ? { model, antics, skin: isPlayer(role) ? PEOPLE[role].skin : PALETTE.cal } : null));
  }

  dispose(): void {
    this.silhouette.dispose();
    for (const { model, trinkets } of this.actors) {
      model.dispose();
      trinkets.dispose();
    }
    this.tokens.dispose();
    this.group.removeFromParent();
  }
}

function fallHeight({ into, ticksLeft, jumpHeight = 0 }: NonNullable<PlayerState['fall']>): number {
  const left = ticksLeft / RELIEF.fallTicks;
  if (into === 'drop') return RELIEF.dropLevels * RELIEF.levelHeight * (1 - (1 - left) ** 2) + jumpHeight * left;
  const share = 1 - ticksLeft / STREAM.outTicks;
  if (share < SOAKED.until) return -SOAKED.depth;
  const out = (share - SOAKED.until) / (1 - SOAKED.until);
  return Math.sin(out * Math.PI) * SOAKED.hop - SOAKED.depth * (1 - out);
}

export function placeOf(player: PlayerState, index: number): Place {
  const { x, z } = finishSpot(player, index);
  return { x, z, height: player.fall ? fallHeight(player.fall) : player.slide ? hopHeightOf(player.slide) : heightOf(player.airTicks) };
}
