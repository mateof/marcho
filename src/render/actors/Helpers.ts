import { Group } from 'three';
import { CAST, clipsOf, trinketsOf } from '../../characters/cast';
import type { CharacterModel } from '../../characters/CharacterModel';
import { TrinketModels } from '../../characters/TrinketModels';
import { centreX, centreZ } from '../../sim/space';
import type { Helper, Level, MatchState, SimEvent } from '../../sim/types';
import { BODY_ROOM, type Vision } from '../core/Vision';
import type { Cloakroom } from '../hazards/Cloakroom';
import { StagedClip } from '../hazards/StagedClip';
import { groundOf } from '../maze/ground';
import type { Standing } from '../maze/WallLowering';
import { showTrinkets } from '../shadelessTrinkets';

const ASIDE = 0.98;
const SIZE = 1.2;
const ADVICE_SECONDS = 2.4;
const TURN_OF_ARM = { sure: -1.415, doubt: -0.662 };
const STEP_X = [1, 0, -1, 0];
const STEP_Z = [0, 1, 0, -1];

const shortestTurn = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

interface Actor extends Helper {
  holder: Group;
  model: CharacterModel;
  staged: StagedClip;
  trinkets: TrinketModels;
  clip: string;
  until: number;
  since: number;
  heading: number;
}

export class Helpers {
  readonly group = new Group();
  readonly actors: Actor[];

  constructor(
    private readonly level: Level,
    cloakroom: Cloakroom,
    private readonly vision: Vision,
  ) {
    const groundAt = groundOf(level);
    this.actors = level.helpers.map(({ kind, cell }) => {
      const model = cloakroom.single(kind);
      const trinkets = new TrinketModels(cloakroom.material);
      const holder = new Group();
      holder.scale.setScalar(SIZE);
      const [x, z] = [centreX(level.size, cell) - ASIDE, centreZ(level.size, cell) - ASIDE];
      holder.position.set(x, groundAt(x, z), z);
      holder.add(model.mesh, trinkets.group);
      this.group.add(holder);
      return { kind, cell, model, trinkets, holder, staged: new StagedClip(model, clipsOf(kind)), clip: 'idle', until: 0, since: 0, heading: 0 };
    });
  }

  react(event: SimEvent, seconds: number): void {
    if (event.type === 'truceStarts') this.act(event.helper, 'play', seconds, Infinity);
    if (event.type === 'truceEnds') this.act(event.helper, 'idle', seconds, 0);
    if (event.type !== 'advice') return;
    const advice = this.level.advice[event.advice];
    if (!advice) return;
    const clip = advice.isSure ? 'sure' : 'doubt';
    this.act(advice.helper, clip, seconds, seconds + ADVICE_SECONDS);
    this.actors[advice.helper].heading = Math.atan2(STEP_X[advice.points], STEP_Z[advice.points]) - TURN_OF_ARM[clip];
  }

  update({ players }: MatchState, seconds: number, delta: number): Standing[] {
    const bodies: Standing[] = [];
    for (const player of players) {
      const { adviceHeard } = player;
      const speaker = this.actors[this.level.advice[adviceHeard ?? -1]?.helper ?? -1];
      if (speaker) speaker.until = Math.max(speaker.until, seconds);
    }
    for (const actor of this.actors) {
      const { holder, staged, trinkets, kind } = actor;
      const { x, z } = holder.position;
      holder.visible = this.vision.sees(x, z, BODY_ROOM);
      if (!holder.visible) continue;
      if (seconds > actor.until && actor.clip !== 'idle') {
        actor.clip = 'idle';
        actor.heading = 0;
      }
      const name = actor.clip in CAST[kind].clips ? actor.clip : 'idle';
      const time = seconds - actor.since;
      const clip = staged.clip(name);
      staged.play(name, time, delta);
      holder.rotation.y += shortestTurn(actor.heading - holder.rotation.y) * Math.min(1, delta * 8);
      showTrinkets(trinkets, trinketsOf(kind, name, clip.loops ? time % clip.seconds : time));
      bodies.push({ x, z, reach: 1 });
    }
    return bodies;
  }

  private act(index: number, clip: string, seconds: number, until: number): void {
    const actor = this.actors[index];
    if (!actor) return;
    Object.assign(actor, { clip, until, since: seconds });
  }

  dispose(): void {
    for (const { model, trinkets } of this.actors) {
      model.dispose();
      trinkets.dispose();
    }
    this.group.removeFromParent();
  }
}
