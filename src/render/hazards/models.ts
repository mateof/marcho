import { Group, type Material, Mesh } from 'three';
import { MONCHO_TURNS } from '../../characters/animation/villagerClips';
import { clipsOf, lookOf, type RoleId, trinketsOf } from '../../characters/cast';
import { HAZARD_VARIANTS, type HazardPose } from '../../sim/hazards';
import { MAZE, TICK_RATE } from '../../sim/tuning';
import type { Hazard, PackMember } from '../../sim/types';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import { ShapeBuilder } from '../core/ShapeBuilder';
import type { KindLook } from '../roles';
import { stageTicks } from './clock';
import type { Cloakroom } from './Cloakroom';
import { fittedTime, StagedClip } from './StagedClip';
import { TrinketHeap } from './TrinketHeap';

export interface HazardFrame {
  pose: HazardPose;
  seconds: number;
  delta: number;
  gesture: string | null;
  mover?: PackMember;
}

export interface HazardModel {
  readonly group: Group;
  readonly rides: boolean;
  readonly body: { along: number; across: number };
  readonly reach: number;
  update(frame: HazardFrame): void;
  dispose(): void;
}

export interface ModelKit {
  cloakroom: Cloakroom;
  toy: Material;
}

const WAVE_RUN = 3.2;
const LADDER_MIDDLE = 1;
const WALK_EASE = 12;
const LADDER_PIVOT = -MAZE.corridor / 2;
const LADDER_WALL = -0.95;
const BODY_REACH = 1.6;

export function swingSpot({ stage, progress, turn }: HazardPose): { along: number; across: number } {
  if (stage === 'active') {
    const angle = turn * Math.PI * 2;
    return { along: Math.cos(angle) * LADDER_MIDDLE, across: Math.max(LADDER_WALL, LADDER_PIVOT + Math.sin(angle) * LADDER_MIDDLE) };
  }
  const back = stage === 'idle' ? Math.min(1, progress * 1.25) : 1;
  return { along: (back * back * (3 - 2 * back) * 2 - 1) * LADDER_MIDDLE, across: LADDER_WALL };
}

const facingTurn = ({ faces }: KindLook, { axis }: Hazard): number => {
  if (faces === 'camera') return 0;
  if (faces === 'across') return axis === 'x' ? 0 : Math.PI / 2;
  return axis === 'x' ? Math.PI / 2 : 0;
};

const clipFor = (look: KindLook, hazard: Hazard, { stage }: HazardPose): string => {
  if (stage === 'warning') return look.warning;
  if (stage === 'idle') return look.idle;
  return look.activeHigh && !HAZARD_VARIANTS[hazard.variant].jumpable ? look.activeHigh : look.active;
};

export function throwOf({ throws }: Pick<KindLook, 'throws'>, { stage, turn }: Pick<HazardPose, 'stage' | 'turn'>): -1 | 0 | 1 {
  if (!throws) return 0;
  if (throws === 'forwards') return 1;
  return turn < 0.5 === (stage === 'active') ? 1 : -1;
}

function castModel(look: KindLook, hazard: Hazard, { cloakroom }: ModelKit): HazardModel {
  const role: RoleId = lookOf(look.role, hazard.look);
  const group = new Group();
  const across = look.across ?? 0;
  const isAlongX = hazard.axis === 'x';
  const trinkets = new TrinketHeap(cloakroom.material);
  const clips = clipsOf(role);
  const seat = new Group();
  seat.rotation.y = facingTurn(look, hazard);
  seat.scale.setScalar(look.size ?? 1);
  seat.position.set(isAlongX ? 0 : across, 0, isAlongX ? across : 0);
  group.add(seat);
  seat.add(trinkets.group);
  const singles: StagedClip[] = [];
  let release: () => void;
  if (look.troupe) {
    const flock = cloakroom.flock(role, look.troupe.count);
    look.troupe.spots.forEach(([along, side, turn], index) => {
      const member = flock.members[index];
      const [x, z] = look.faces === 'corridor' ? [side, along] : isAlongX ? [along, side] : [side, along];
      member.place({ x, z, turn });
      singles.push(new StagedClip(member, clips, look.fade));
    });
    for (const piece of flock.group.children) piece.castShadow = false;
    seat.add(flock.group);
    release = () => flock.dispose();
  } else {
    const model = cloakroom.single(role);
    seat.add(model.mesh);
    singles.push(new StagedClip(model, clips, look.fade));
    release = () => model.dispose();
  }
  const wave = look.roller ? createWave(look.roller, cloakroom, hazard) : null;
  if (wave) group.add(wave.seat);
  return {
    group,
    rides: look.rides ?? false,
    body: { along: 0, across },
    reach: Math.max(BODY_REACH, look.roller ? WAVE_RUN + 1 : 0, ...(look.troupe?.spots.map(([along]) => Math.abs(along) + 0.6) ?? [])),
    update({ pose, seconds, delta, gesture, mover }) {
      wave?.update(pose, seconds, delta, mover);
      if (look.turns) {
        const { along, across: aside } = swingSpot(pose);
        const [x, z] = isAlongX ? [along, aside] : [aside, along];
        const ease = pose.stage === 'active' ? 1 : Math.min(1, delta * WALK_EASE);
        seat.position.x += (x - seat.position.x) * ease;
        seat.position.z += (z - seat.position.z) * ease;
        if (pose.stage === 'active') {
          const name = clipFor(look, hazard, pose);
          const time = (isAlongX ? pose.turn : 1 - pose.turn) * MONCHO_TURNS;
          singles[0].play(name, time, delta);
          trinkets.show(trinketsOf(role, name, time));
          return;
        }
      }
      const name = gesture && gesture in clips ? gesture : clipFor(look, hazard, pose);
      const clip = singles[0].clip(name);
      const progress = look.throws === 'bothWays' && pose.stage === 'active' && throwOf(look, pose) < 0 ? 1 - pose.progress : pose.progress;
      const fitted = pose.stage === 'idle' || name === gesture ? null : fittedTime(clip, progress, stageTicks(hazard, pose.stage) / TICK_RATE);
      singles.forEach((single, index) => single.play(name, fitted ?? seconds + index * 0.37, delta));
      const time = fitted ?? seconds;
      trinkets.show(trinketsOf(role, name, clip.loops ? time % clip.seconds : time));
    },
    dispose() {
      release();
      wave?.dispose();
      trinkets.dispose();
      group.removeFromParent();
    },
  };
}

interface Wave {
  seat: Group;
  update(pose: HazardPose, seconds: number, delta: number, mover?: PackMember): void;
  dispose(): void;
}

function createWave(roller: RoleId, cloakroom: Cloakroom, { axis }: Hazard): Wave {
  const model = cloakroom.single(roller);
  const clips = clipsOf(roller);
  const clip = new StagedClip(model, clips);
  const seat = new Group();
  seat.add(model.mesh);
  seat.rotation.y = axis === 'x' ? Math.PI / 2 : 0;
  return {
    seat,
    update({ stage, progress }, seconds, delta, mover) {
      const name = stage === 'active' ? 'run' : stage;
      clip.play(name, stage === 'warning' ? progress * clips.warning.seconds : seconds, delta);
      const { x, z } = seat.parent!.position;
      const rolled = mover ? (axis === 'x' ? mover.x - x : mover.z - z) : (progress * 2 - 1) * WAVE_RUN;
      const along = stage === 'active' ? rolled : -WAVE_RUN;
      seat.position.set(axis === 'x' ? along : 0, 0, axis === 'x' ? 0 : along);
      seat.scale.setScalar(stage === 'active' ? Math.min(1, (1 - progress) * 8) : stage === 'idle' ? Math.min(1, progress * 5) : 1);
    },
    dispose: () => model.dispose(),
  };
}

function unknownModel({ toy }: ModelKit): HazardModel {
  const owned = new Owned();
  const group = new Group();
  const crate = new ShapeBuilder().box([1.7, 0.7, 1.7], PALETTE.panel, { at: [0, 0.35, 0] }, 0.1).box([1.8, 0.16, 1.8], PALETTE.maize, { at: [0, 0.36, 0] }, 0.03);
  const jack = new ShapeBuilder().cylinder(0.5, 0.62, 1.1, 10, PALETTE.danger, { at: [0, 0.55, 0] }).cylinder(0.57, 0.6, 0.22, 10, PALETTE.cal, { at: [0, 0.5, 0] });
  for (const side of [-1, 1]) jack.ball(0.17, PALETTE.cal, { at: [side * 0.22, 0.98, 0.46] }, 8, 6).ball(0.08, PALETTE.ink, { at: [side * 0.22, 1, 0.61] }, 6, 5);
  for (let index = 0; index < 5; index++) jack.cone(0.12, 0.36, 5, PALETTE.cal, { at: [Math.cos(index * 1.257) * 0.32, 1.22, Math.sin(index * 1.257) * 0.32] });
  const base = new Mesh(owned.keep(crate.build()), toy);
  const spring = new Mesh(owned.keep(jack.build()), toy);
  base.castShadow = true;
  spring.castShadow = true;
  group.add(base, spring);
  return {
    group,
    rides: true,
    body: { along: 0, across: 0 },
    reach: BODY_REACH,
    update({ pose: { stage, progress } }) {
      const up = stage === 'active' ? 1 : stage === 'warning' ? 0.2 + progress * 0.25 : Math.max(0, 1 - progress * 6);
      spring.position.y = -0.5 + up * 1.15;
      group.rotation.z = stage === 'warning' ? Math.sin(progress * Math.PI * 8) * 0.05 : 0;
    },
    dispose() {
      owned.dispose();
      group.removeFromParent();
    },
  };
}

export function createHazardModel(hazard: Hazard, kit: ModelKit, look: KindLook | null): HazardModel {
  return look ? castModel(look, hazard, kit) : unknownModel(kit);
}
