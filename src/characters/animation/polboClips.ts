import { Quaternion, Vector3 } from 'three';
import { ARM_TURNS } from '../creatures/polbo';
import { type Clip, type Pose, stillPose, TAU, turned } from './pose';
import { smooth } from '../math';

export const POLBO_CLIPS = ['asleep', 'warning', 'watching'] as const;
export type PolboClip = (typeof POLBO_CLIPS)[number];

const arms = (raise: (index: number) => number, twist: (index: number) => number): Pose['bones'] =>
  Object.fromEntries(
    ARM_TURNS.map((turn, index) => {
      const lift = new Quaternion().setFromAxisAngle(new Vector3(-Math.cos(turn), 0, Math.sin(turn)), raise(index));
      return [`arm${index}`, turned(0, twist(index), 0).multiply(lift)];
    }),
  );

const asleep: Clip = {
  seconds: 1.6,
  loops: true,
  at(now) {
    const breath = Math.sin((now / 1.6) * TAU);
    return {
      ...stillPose(),
      bones: {
        head: turned(0.03 + breath * 0.025, 0.04, 0.13),
        crown: turned(-0.1 - breath * 0.05, 0, 0.1),
        cover: turned(breath * 0.02, 0, 0.02),
        ...arms((index) => Math.max(0, Math.sin((now / 1.6) * TAU - index)) * 0.035, (index) => Math.sin((now / 1.6) * TAU + index * 1.7) * 0.025),
      },
      faces: { blink: 1, scare: 0.18 + breath * 0.1, browSad: 0.5 },
      shift: [0, breath * 0.006, 0],
      stretch: 1 + breath * 0.018,
    };
  },
};

const warning: Clip = {
  seconds: 0.7,
  loops: false,
  at(now) {
    const grow = smooth(0, 0.6, now);
    const shake = Math.sin(now * TAU * 9) * grow;
    return {
      ...stillPose(),
      bones: {
        head: turned(0.03 - grow * 0.08, 0.04 + shake * 0.02, 0.13 * (1 - grow)),
        crown: turned(-0.1 + grow * 0.1, shake * 0.03, 0.1 * (1 - grow)),
        cover: turned(grow * 0.08, 0, 0.02 + grow * 0.22 + shake * 0.02),
        ...arms((index) => grow * 0.12 + shake * 0.02 * (index % 2 ? 1 : -1), () => 0),
      },
      faces: { blink: 1 - grow * 0.42 + shake * 0.1, prop: smooth(0, 0.12, now) * (0.8 + Math.sin(now * TAU * 4) * 0.2), scare: 0.18 * (1 - grow), browSkew: grow, browSad: 0.5 * (1 - grow) },
      stretch: 1 + shake * 0.008,
    };
  },
};

const watching: Clip = {
  seconds: 1.2,
  loops: true,
  at(now) {
    const pop = 1 + Math.exp(-(((now - 0.08) / 0.06) ** 2)) * 0.07;
    const search = Math.sin((now / 1.2) * TAU);
    return {
      ...stillPose(),
      bones: {
        head: turned(-0.12, search * 0.16, 0),
        crown: turned(0.05, search * 0.06, 0),
        cover: turned(-0.05, 0.2, 0.78 + search * 0.03),
        ...arms((index) => 0.24 + Math.sin((now / 1.2) * TAU + index * 2) * 0.05, (index) => Math.sin((now / 1.2) * TAU + index) * 0.05),
      },
      faces: { wide: 1, lookX: search * 0.8, browAngry: 0.8 },
      shift: [0, 0.03, 0],
      stretch: pop,
    };
  },
};

export const polboClips: Record<PolboClip, Clip> = { asleep, warning, watching };
