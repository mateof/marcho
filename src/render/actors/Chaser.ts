import { Group } from 'three';
import { clipsOf, lookOf, type RoleId, trinketsOf } from '../../characters/cast';
import type { CharacterModel } from '../../characters/CharacterModel';
import { TrinketModels } from '../../characters/TrinketModels';
import { CHASER, TICK_RATE } from '../../sim/tuning';
import type { ChaserMode, Level, MatchState } from '../../sim/types';
import type { Vision } from '../core/Vision';
import type { Cloakroom } from '../hazards/Cloakroom';
import { StagedClip } from '../hazards/StagedClip';
import { levelExtras, type Placed, stateExtras, type WorldEvent } from '../neighbours';
import { showTrinkets } from '../shadelessTrinkets';

export const CHASER_SIZE = 1.35;
const PACK_SIZE = 3;
const BITE_SECONDS = 1.1;

interface Beast {
  role: RoleId;
  holder: Group;
  model: CharacterModel;
  staged: StagedClip;
  trinkets: TrinketModels;
}

const CLIPS: Record<string, string> = { asleep: 'idle', warning: 'warning', chasing: 'run', returning: 'giveUp', defeated: 'unravel', biting: 'bite', sitting: 'giveUp' };

export class Chaser {
  readonly group = new Group();
  private readonly beasts: Beast[];
  private readonly isPack: boolean;
  private seconds = 0;
  private mode: ChaserMode = 'asleep';
  private biting = 0;

  constructor(
    level: Level,
    cloakroom: Cloakroom,
    private readonly vision: Vision,
  ) {
    const kind = levelExtras(level).chaser ?? 'xabaril';
    this.isPack = kind === 'cans';
    this.beasts = Array.from({ length: this.isPack ? PACK_SIZE : 1 }, (_, index) => {
      const role = lookOf(kind, index);
      const model = cloakroom.single(role);
      const trinkets = new TrinketModels(cloakroom.material);
      const holder = new Group();
      holder.scale.setScalar(CHASER_SIZE);
      holder.add(model.mesh, trinkets.group);
      this.group.add(holder);
      return { role, model, trinkets, holder, staged: new StagedClip(model, clipsOf(role)) };
    });
  }

  react(event: WorldEvent): void {
    if (event.type === 'bite') this.biting = BITE_SECONDS;
    if (event.type === 'letGo' || event.type === 'dogSits') this.biting = 0;
  }

  clipName(isMoving: boolean): string {
    if (this.biting > 0) return 'bite';
    if (this.mode === 'returning' && isMoving) return this.isPack ? 'proud' : 'run';
    return CLIPS[this.mode] === 'unravel' && this.isPack ? 'eat' : CLIPS[this.mode];
  }

  update(state: MatchState, place: Placed, delta: number): void {
    const { chaser } = state;
    if (chaser.mode !== this.mode) {
      this.mode = chaser.mode;
      this.seconds = 0;
    }
    this.seconds += delta;
    this.biting = Math.max(0, this.biting - delta);
    const pack = stateExtras(state).pack ?? [];
    this.beasts.forEach(({ role, holder, staged, trinkets }, index) => {
      const spot = index === 0 ? place : (pack[index] ?? pack[index - 1] ?? place);
      const isGone = this.mode === 'defeated' && !this.isPack && this.seconds > 1.3;
      holder.visible = !isGone && this.vision.sees(spot.x, spot.z, 1.4);
      if (!holder.visible) return;
      holder.position.set(spot.x, 0, spot.z);
      holder.rotation.y = Math.atan2(spot.facingX, spot.facingZ);
      const name = this.clipName(this.mode === 'chasing' || this.mode === 'returning');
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
