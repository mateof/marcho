import { Group } from 'three';
import { coveringMuzzle } from '../../characters/animation/antics';
import { mixPoses, type Pose } from '../../characters/animation/pose';
import { clipsOf, lookOf, type RoleId, trinketsOf } from '../../characters/cast';
import type { CharacterModel } from '../../characters/CharacterModel';
import { TrinketModels } from '../../characters/TrinketModels';
import { GARLIC } from '../../sim/tricks/tables';
import { CHASER, TICK_RATE } from '../../sim/tuning';
import type { ChaserMode, Level, MatchState, PackMember, SimEvent } from '../../sim/types';
import { BODY_ROOM, type Vision } from '../core/Vision';
import type { Cloakroom } from '../hazards/Cloakroom';
import { StagedClip } from '../hazards/StagedClip';
import { guiseOf } from '../maps';
import { CLIFF, type GroundAt, groundOf } from '../maze/ground';
import { showTrinkets } from '../shadelessTrinkets';

export const CHASER_SIZE = 1.35;
const STILL_AFTER = 0.12;
const MOVED = 0.004;
const SPREAD = [
  { aside: 0, behind: 0 },
  { aside: -0.78, behind: 0.5 },
  { aside: 0.78, behind: 0.75 },
];
const BITE_REACH = 0.6;
const BITE_ASIDE = 0.8;

const SMELLS_BEYOND = 1.5;
const COVER_SECONDS = 0.2;

interface Beast {
  role: RoleId;
  holder: Group;
  model: CharacterModel;
  staged: StagedClip;
  trinkets: TrinketModels;
  aside: { x: number; z: number };
  spot: { x: number; z: number };
  still: number;
}

const LEADER_CLIPS: Record<ChaserMode, string> = { asleep: 'idle', warning: 'warning', chasing: 'giveUp', returning: 'idle', defeated: 'unravel', biting: 'bite', sitting: 'giveUp' };

export function clipOfBeast({ mode, isMoving, isDog, isLeader, hasTrophy }: { mode: ChaserMode; isMoving: boolean; isDog: boolean; isLeader: boolean; hasTrophy: boolean }): string {
  if (!isLeader) return isMoving ? 'run' : mode === 'warning' ? 'warning' : 'idle';
  if (mode === 'chasing' && isMoving) return 'run';
  if (mode === 'returning' && isMoving) return isDog && hasTrophy ? 'proud' : 'run';
  return mode === 'defeated' && isDog ? 'eat' : LEADER_CLIPS[mode];
}

const spreadOf = (index: number, facingX: number, facingZ: number): { x: number; z: number } => {
  const { aside, behind } = SPREAD[index];
  return { x: -facingZ * aside - facingX * behind, z: facingX * aside - facingZ * behind };
};

const besideTheBitten = (facingZ: number): { x: number; z: number } => ({ x: Math.abs(facingZ) * BITE_ASIDE, z: facingZ * BITE_REACH });

export class Chaser {
  readonly group = new Group();
  private readonly beasts: Beast[];
  private readonly isDog: boolean;
  private readonly enjoysBuns: boolean;
  private readonly groundAt: GroundAt;
  private seconds = 0;
  private mode: ChaserMode = 'asleep';
  private hasTrophy = false;
  private covering = 0;

  constructor(
    level: Level,
    cloakroom: Cloakroom,
    private readonly vision: Vision,
  ) {
    this.groundAt = groundOf(level);
    const guise = guiseOf(level.map, level.chaser);
    const leader = guise?.role ?? level.chaser;
    this.isDog = level.chaser === 'cans';
    this.enjoysBuns = 'eat' in clipsOf(leader);
    this.beasts = Array.from({ length: this.isDog ? SPREAD.length : 1 }, (_, index) => {
      const role = lookOf(leader, index);
      const model = cloakroom.single(role);
      const trinkets = new TrinketModels(cloakroom.material);
      const holder = new Group();
      holder.scale.setScalar(guise?.size ?? CHASER_SIZE);
      holder.add(model.mesh, trinkets.group);
      this.group.add(holder);
      return { role, model, trinkets, holder, staged: new StagedClip({ show: (pose) => model.show(this.covered(pose, model)) }, clipsOf(role)), aside: { x: 0, z: 0 }, spot: { x: 0, z: 0 }, still: 0 };
    });
  }

  react(event: SimEvent): void {
    if (event.type === 'letGo') this.hasTrophy = true;
  }

  private covered(pose: Pose, { bones }: CharacterModel): Pose {
    return this.covering > 0 ? mixPoses(pose, coveringMuzzle(pose, bones.has('foreArmR')), this.covering) : pose;
  }

  update({ chaser, players }: MatchState, places: readonly PackMember[], delta: number): void {
    if (chaser.mode !== this.mode) {
      this.mode = chaser.mode;
      this.seconds = 0;
    }
    if (this.mode !== 'returning') this.hasTrophy = false;
    this.seconds += delta;
    const ease = Math.min(1, delta * 7);
    const smells = players.some(({ x, z, effects }) => effects.garlic > 0 && Math.hypot(x - chaser.x, z - chaser.z) < GARLIC.keepsAway + SMELLS_BEYOND);
    this.covering = Math.min(1, Math.max(0, this.covering + (smells ? delta : -delta) / COVER_SECONDS));
    this.beasts.forEach((beast, index) => {
      const { role, holder, staged, trinkets, aside, spot } = beast;
      const { x, z, facingX, facingZ } = places[index];
      const isBiting = this.mode === 'biting' && index === 0;
      const wanted = isBiting ? besideTheBitten(facingZ) : spreadOf(index, facingX, facingZ);
      aside.x += (wanted.x - aside.x) * ease;
      aside.z += (wanted.z - aside.z) * ease;
      const hasMoved = Math.abs(x - spot.x) + Math.abs(z - spot.z) > MOVED;
      beast.still = hasMoved ? 0 : beast.still + delta;
      Object.assign(spot, { x, z });
      const isGone = this.mode === 'defeated' && !this.enjoysBuns && this.seconds > 1.3;
      holder.visible = !isGone && this.vision.sees(x, z, BODY_ROOM);
      if (!holder.visible) return;
      const [under, middle] = [this.groundAt(x + aside.x, z + aside.z), this.groundAt(x, z)];
      holder.position.set(x + aside.x, Math.abs(under - middle) > CLIFF ? middle : under, z + aside.z);
      holder.rotation.y = isBiting ? Math.atan2(facingX * BITE_REACH - aside.x, facingZ * BITE_REACH - aside.z) : Math.atan2(facingX, facingZ);
      const mood = clipOfBeast({ mode: this.mode, isMoving: beast.still < STILL_AFTER, isDog: this.isDog, isLeader: index === 0, hasTrophy: this.hasTrophy });
      const name = this.mode === 'defeated' && this.enjoysBuns ? 'eat' : mood;
      const clip = staged.clip(name);
      const pace = name === 'warning' ? clip.seconds / (CHASER.warnTicks / TICK_RATE) : 1;
      const time = this.seconds * pace + (clip.loops && name !== 'warning' ? index * 0.21 : 0);
      staged.play(name, time, delta);
      showTrinkets(trinkets, trinketsOf(role, name, clip.loops ? time % clip.seconds : time));
    });
  }

  dispose(): void {
    for (const { model, trinkets } of this.beasts) {
      model.dispose();
      trinkets.dispose();
    }
    this.group.removeFromParent();
  }
}
