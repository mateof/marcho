import { Group, type Material } from 'three';
import { Animator } from '../../characters/animation/Animator';
import { DIZZY_SECONDS, JUMP_SECONDS } from '../../characters/animation/playerClips';
import { STARTLE_SECONDS, startled, YAWN_SECONDS, yawning } from '../../characters/animation/sprint';
import type { Pose } from '../../characters/animation/pose';
import { clipsOf, createCharacter, type RoleId, trinketsOf } from '../../characters/cast';
import type { CharacterModel } from '../../characters/CharacterModel';
import { TrinketModels } from '../../characters/TrinketModels';
import type { Outfit } from '../../characters/wardrobe/pieces';
import { heightOf } from '../../sim/player';
import { hopHeightOf } from '../../sim/slides';
import { GULLS, PENALTY, PLAYER, TICK_RATE } from '../../sim/tuning';
import type { Level, MatchState, PlayerState, SimEvent } from '../../sim/types';
import { BODY_ROOM, type Vision } from '../core/Vision';
import { Mess } from '../lambona/Mess';
import { showTrinkets } from '../shadelessTrinkets';
import { clipOfPlayer } from './playerClip';
import { type Footing, LEVEL_GROUND, Tokens } from './Tokens';

export const PLAYER_SIZE = 1.5;
const TURN_SPEED = 14;
const GESTURE_SECONDS = 2.6;
const SUNK = 0.34;
const FINISH_STEP = 1.15;
const SPIN_SPEED = Math.PI * 5;
const RUSH_LEAN = 0.34;
const RUSH_STEPS = 2;
const SLIDING_LEAN = 0.12;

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

interface Actor {
  role: RoleId;
  model: CharacterModel;
  mess: Mess;
  animator: Animator<string>;
  trinkets: TrinketModels;
  heading: number;
  lean: number;
  gesture: number;
  sinceRushBegan: number;
  sinceRushEnded: number;
  isRushing: boolean;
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

export class Players {
  readonly group = new Group();
  readonly tokens: Tokens;
  private readonly actors: Actor[];

  constructor(
    entrants: readonly Entrant[],
    material: Material,
    private readonly level: Level,
    private readonly vision: Vision,
  ) {
    this.tokens = new Tokens(entrants.length);
    this.actors = entrants.map(({ role, outfit }) => {
      const model = createCharacter(role, material, outfit);
      const clips = clipsOf(role, outfit);
      const trinkets = new TrinketModels(material);
      const holder = new Group();
      holder.add(model.mesh, trinkets.group);
      holder.scale.setScalar(PLAYER_SIZE);
      holder.rotation.order = 'YXZ';
      model.mesh.receiveShadow = true;
      this.group.add(holder);
      const mess = new Mess(model);
      const actor = { role, model, mess, clips, trinkets, heading: 0, lean: 0, gesture: 0, sinceRushBegan: Infinity, sinceRushEnded: Infinity, isRushing: false };
      const show = (pose: Pose): void => {
        const posed = mess.posed(pose);
        if (actor.sinceRushBegan < STARTLE_SECONDS) model.show(startled(posed, actor.sinceRushBegan));
        else model.show(actor.sinceRushEnded < YAWN_SECONDS && !mess.isWiping ? yawning(posed, actor.sinceRushEnded) : posed);
      };
      return Object.assign(actor, { animator: new Animator({ show }, clips, 'idle') });
    });
    this.group.add(this.tokens.mesh);
  }

  react(event: SimEvent): void {
    if (event.type === 'gesture' || event.type === 'greet' || event.type === 'shout') this.actors[event.player].gesture = GESTURE_SECONDS;
  }

  update({ players }: MatchState, places: readonly Place[], delta: number): void {
    this.actors.forEach((actor, index) => {
      const player = players[index];
      const { x, z, height } = places[index];
      const { sinkTicks, isPatched, heldBy } = player;
      const holder = actor.model.mesh.parent as Group;
      this.feelRush(actor, player, delta);
      actor.gesture = Math.max(0, actor.gesture - delta);
      actor.mess.update(player, delta);
      const isVisible = index === 0 || this.vision.sees(x, z, BODY_ROOM);
      holder.visible = isVisible;
      const clip = heldBy !== null && player.mode === 'running' ? 'idle' : clipOfPlayer(player, actor.gesture > 0);
      actor.animator.play(clip);
      if (actor.animator.finished) actor.animator.play(clip, 0);
      if (!isVisible) return;
      const wanted = player.mode === 'out' ? 0 : Math.atan2(player.facingX, player.facingZ);
      const isDancing = heldBy !== null && this.level.hazards[heldBy].kind === 'balbina';
      actor.heading = isDancing ? actor.heading + SPIN_SPEED * delta : turnTowards(actor.heading, wanted, TURN_SPEED * delta);
      holder.position.set(x, height - Math.min(1, sinkTicks / 20) * SUNK, z);
      const isRushing = clip === 'run' && player.effects.rush > 0;
      actor.lean += ((isRushing ? RUSH_LEAN : player.slide ? SLIDING_LEAN : 0) - actor.lean) * Math.min(1, delta * TURN_SPEED);
      holder.rotation.y = actor.heading;
      holder.rotation.x = actor.lean;
      if (actor.model.isPatched !== isPatched) actor.model.isPatched = isPatched;
      const isSlowed = clip === 'run' && player.stainTicks > 0;
      actor.animator.update(delta * (isSlowed ? GULLS.stainedPace : isRushing ? RUSH_STEPS : (CLIP_PACE[clip] ?? 1)));
      const { loops, seconds } = actor.clips[clip];
      showTrinkets(actor.trinkets, trinketsOf(actor.role, clip, loops ? actor.animator.time % seconds : actor.animator.time));
    });
    this.tokens.update(
      places.map(({ x, z, height, footing = LEVEL_GROUND }, index) => ({
        x,
        z,
        height: height - footing.lift,
        footing,
        isShielded: players[index].shieldTicks > 0,
        isVisible: index === 0 || this.vision.sees(x, z, BODY_ROOM),
      })),
      PLAYER_SIZE * 0.62,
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

  dispose(): void {
    for (const { model, trinkets } of this.actors) {
      model.dispose();
      trinkets.dispose();
    }
    this.tokens.dispose();
    this.group.removeFromParent();
  }
}

export function placeOf(player: PlayerState, index: number): Place {
  const { x, z } = finishSpot(player, index);
  return { x, z, height: player.slide ? hopHeightOf(player.slide) : heightOf(player.airTicks) };
}
