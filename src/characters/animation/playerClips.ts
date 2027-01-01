import type { Outfit } from '../wardrobe/pieces';
import type { PersonId } from '../people';
import { mix, smooth, TAU } from '../math';
import { carried, type Clip, over, type Pose, reach, stillPose, turned } from './pose';
import { blinks, held, keyed } from './timing';

export const PLAYER_CLIPS = ['idle', 'run', 'jump', 'dizzy', 'cheer', 'gesture', 'slide', 'tuck'] as const;
export type PlayerClip = (typeof PLAYER_CLIPS)[number];

export const STEPS_PER_SECOND = 8;
export const JUMP_SECONDS = 0.55;
export const DIZZY_SECONDS = 1.2;

const STRIDE: Record<Outfit['body'], number> = { farmer: 0.8, witch: 0.42, neoprene: 0.95, miller: 0.42, fishwife: 0.72, piper: 0.95 };

const idle: Clip = {
  seconds: 4,
  loops: true,
  at(seconds) {
    const breath = Math.sin((seconds / 4) * TAU * 2);
    const sway = Math.sin((seconds / 4) * TAU);
    const glance = keyed([[0.7, 0], [0.95, 0.9], [1.7, 0.9], [2, -0.9], [2.8, -0.9], [3.1, 0]], seconds);
    return {
      ...stillPose(),
      bones: {
        hips: turned(0, 0, sway * 0.018),
        chest: turned(-0.015 + breath * 0.02, sway * 0.03, -sway * 0.012),
        head: turned(-0.2 - breath * 0.018, glance * 0.24, -sway * 0.03 + glance * 0.04),
        ...reach('L', [0.375 + breath * 0.004, 0.44 + breath * 0.008, 0.1]),
        ...reach('R', [0.32 + breath * 0.004, 0.44 + breath * 0.008, 0.1]),
        skirt: turned(breath * 0.012, 0, sway * 0.015),
        back: turned(breath * 0.015, 0, -sway * 0.02),
        held: turned(sway * 0.06, 0, sway * 0.05),
      },
      faces: { blink: blinks(seconds, [0.8, 1.86, 3.0]), lookX: glance * 0.7, browUp: Math.abs(glance) * 0.35 },
      stretch: 1 + breath * 0.008,
    };
  },
};

function run(stride: number): Clip {
  const seconds = 2 / STEPS_PER_SECOND;
  return {
    seconds,
    loops: true,
    at(now) {
      const phase = (now / seconds) * TAU;
      const late = phase - (0.08 / seconds) * TAU;
      const swing = Math.sin(phase);
      const leg = (offset: number): { thigh: number; shin: number } => ({
        thigh: -Math.sin(phase + offset) * stride - 0.12,
        shin: 0.25 + Math.max(0, Math.cos(phase + offset + Math.PI)) * stride * 1.35,
      });
      const left = leg(0);
      const right = leg(Math.PI);
      const arm = (forward: number): readonly [number, number, number] => [0.385 - Math.abs(forward) * 0.02, 0.6 + forward * 0.06, 0.12 + forward * 0.19];
      return {
        ...stillPose(),
        bones: {
          hips: turned(0.1, swing * 0.09, Math.cos(phase) * 0.035),
          chest: turned(0.075, -swing * 0.2, 0),
          head: turned(-0.32, swing * 0.09, Math.sin(late) * 0.035),
          ...reach('L', arm(-swing), [0.9, -0.5, -0.8]),
          ...reach('R', arm(swing), [0.9, -0.5, -0.8]),
          thighL: turned(left.thigh),
          shinL: turned(left.shin),
          thighR: turned(right.thigh),
          shinR: turned(right.shin),
          skirt: turned(0.05 + Math.sin(late * 2) * 0.035, 0, Math.sin(late) * 0.05),
          back: turned(0.2 + Math.sin(late * 2) * 0.07, 0, Math.sin(late) * 0.07),
          held: turned(0.2 + Math.sin(late * 2) * 0.18, 0, Math.sin(late) * 0.12),
        },
        faces: { effort: 0, browAngry: 0.35, browUp: 0.1 },
        shift: [0, 0.028 + Math.cos(phase * 2) * -0.026, 0],
        stretch: 1 + Math.cos(phase * 2) * -0.025,
      };
    },
  };
}

function jump(stride: number): Clip {
  return {
    seconds: JUMP_SECONDS + 0.15,
    loops: false,
    at(now) {
      const crouch = keyed([[0, 0], [0.06, 1], [0.13, 0], [0.55, 0], [0.6, 0.85], [0.7, 0]], now);
      const air = keyed([[0.05, 0], [0.16, 1], [0.42, 1], [0.56, 0]], now);
      const fall = smooth(0.24, 0.42, now) * air;
      const tuck = air * Math.min(1, stride + 0.1);
      const wave = keyed([[0.05, 0.2], [0.18, 0.28], [0.4, -0.22], [0.6, 0.14], [0.7, 0]], now);
      const lift = mix(0.44, 0.76, air) + fall * 0.07;
      const spread = mix(0.375, 0.45, air);
      return {
        ...stillPose(),
        bones: {
          hips: turned(crouch * 0.12 - air * 0.04),
          chest: turned(crouch * 0.16 - air * 0.06),
          head: turned(-0.2 - crouch * 0.1 + fall * 0.12),
          ...reach('L', [spread, lift, 0.1]),
          ...reach('R', [spread, lift, 0.1]),
          thighL: turned(-tuck * 0.95 - crouch * 0.3),
          shinL: turned(tuck * 1.1 + crouch * 0.6),
          thighR: turned(tuck * 0.25 - crouch * 0.3),
          shinR: turned(tuck * 0.8 + crouch * 0.6),
          skirt: turned(-wave * 0.14, 0, 0),
          back: turned(Math.max(0, wave) * 0.35 + air * 0.12),
          held: turned(wave * 0.9),
        },
        faces: { laugh: air, wide: air * 0.35, browUp: air * 0.8, blink: crouch * 0.7 },
        stretch: 1 - crouch * 0.12 + keyed([[0.06, 0], [0.13, 0.1], [0.28, 0]], now),
      };
    },
  };
}

const dizzy: Clip = {
  seconds: DIZZY_SECONDS,
  loops: false,
  at(now) {
    const share = smooth(0, 0.12, now) * smooth(DIZZY_SECONDS, DIZZY_SECONDS - 0.2, now);
    const roll = now * TAU * 1.6;
    return {
      ...stillPose(),
      bones: {
        hips: turned(Math.sin(roll) * 0.09 * share, 0, Math.cos(roll) * 0.1 * share),
        chest: turned(Math.sin(roll - 0.5) * 0.08 * share, 0, Math.cos(roll - 0.5) * 0.09 * share),
        head: turned(-0.12 + Math.sin(roll - 1) * 0.13 * share, 0, Math.cos(roll - 1) * 0.17 * share),
        ...reach('L', [mix(0.375, 0.45, share), mix(0.44, 0.62 + Math.sin(roll) * 0.05, share), 0.1]),
        ...reach('R', [mix(0.32, 0.45, share), mix(0.44, 0.62 - Math.sin(roll) * 0.05, share), 0.1]),
        thighL: turned(-0.12 * share, 0, 0.08 * share),
        shinL: turned(0.22 * share),
        thighR: turned(-0.12 * share, 0, -0.08 * share),
        shinR: turned(0.22 * share),
        skirt: turned(0, 0, Math.cos(roll - 0.9) * 0.05 * share),
        back: turned(0.06 * share, 0, Math.cos(roll - 0.9) * 0.08 * share),
        held: turned(Math.sin(roll - 1) * 0.3 * share, 0, Math.cos(roll - 1) * 0.3 * share),
      },
      faces: { spiral: smooth(0, 0.05, now) * smooth(DIZZY_SECONDS, DIZZY_SECONDS - 0.06, now), wide: share, dizzy: share, browSad: share },
      shift: [Math.cos(roll) * 0.02 * share, -0.012 * share, 0],
      stretch: 1 - 0.03 * share,
    };
  },
};

const slide: Clip = {
  seconds: 1,
  loops: true,
  at(now) {
    const sway = Math.sin(now * TAU * 2);
    const bob = Math.sin(now * TAU * 4);
    return {
      ...stillPose(),
      bones: {
        hips: turned(-0.12, 0, sway * 0.04),
        chest: turned(-0.06, 0, -sway * 0.05),
        head: turned(-0.28, sway * 0.1, sway * 0.05),
        ...reach('L', [0.42 + sway * 0.04, 1.12 + bob * 0.03, 0.06]),
        ...reach('R', [0.42 - sway * 0.04, 1.12 - bob * 0.03, 0.06]),
        thighL: turned(-1.42, 0, 0.14),
        shinL: turned(0.12 + bob * 0.05),
        thighR: turned(-1.42, 0, -0.14),
        shinR: turned(0.12 - bob * 0.05),
        skirt: turned(-0.5),
        back: turned(0.2 + bob * 0.08),
        held: turned(sway * 0.2),
      },
      faces: { laugh: 1, browUp: 0.9, wide: 0.35 },
      shift: [0, -0.2, 0],
    };
  },
};

const tuck: Clip = {
  seconds: 1,
  loops: true,
  at(now) {
    const shiver = Math.sin(now * TAU * 5);
    return {
      ...stillPose(),
      bones: {
        hips: turned(0.1),
        chest: turned(0.42, 0, shiver * 0.02),
        head: turned(-0.55, 0, shiver * 0.02),
        ...reach('L', [0.16, 0.5, 0.42]),
        ...reach('R', [0.16, 0.5, 0.42]),
        thighL: turned(-1.75, 0, 0.05),
        shinL: turned(0.95),
        thighR: turned(-1.75, 0, -0.05),
        shinR: turned(0.95),
        skirt: turned(-0.5),
        back: turned(0.4 + shiver * 0.04),
        held: turned(0.2),
      },
      faces: { effort: 0.7, browAngry: 0.6 },
      shift: [0, -0.2, 0],
    };
  },
};

const hop = (now: number, beats: number): number => Math.abs(Math.sin(now * Math.PI * beats));

export const JUGGLE_SECONDS = 2.6;
export const JUGGLE_BEAT = 0.42;

const maruxaCheer: Clip = {
  seconds: 4,
  loops: true,
  at(now) {
    const juggling = held(0, JUGGLE_SECONDS + 0.1, now, 0.25);
    const eating = held(JUGGLE_SECONDS, 3.97, now, 0.3);
    const beat = (now / JUGGLE_BEAT) * Math.PI;
    const toss = (offset: number): number => Math.sin(beat + offset) * 0.045 * juggling;
    const chew = Math.sin(now * TAU * 4) * smooth(3, 3.1, now) * eating;
    return over(idle.at(0), {
      bones: {
        hips: turned(0, 0, Math.sin(beat) * 0.04 * juggling),
        chest: turned(-0.05 * juggling, 0, -Math.sin(beat) * 0.03 * juggling),
        head: turned(-0.2 - juggling * 0.08 + eating * 0.24 + chew * 0.02, 0, chew * 0.05 + Math.sin(beat) * 0.03 * juggling),
        ...reach('L', [mix(0.375, 0.24, juggling), mix(0.44, 0.66, juggling) + toss(0), mix(0.1, 0.27, juggling)]),
        ...reach('R', [mix(0.32, 0.24, juggling) - eating * 0.24, mix(0.44, 0.66, juggling) + toss(Math.PI) + eating * 0.5, mix(0.1, 0.27, juggling) + eating * 0.23]),
        skirt: turned(0, 0, Math.sin(beat - 0.6) * 0.05 * juggling),
      },
      faces: { laugh: juggling, lookY: juggling, browUp: juggling, prop: smooth(JUGGLE_SECONDS, JUGGLE_SECONDS + 0.12, now) * smooth(3.7, 3.55, now), effort: eating * smooth(3, 3.1, now) * (0.5 + chew * 0.5) * 0.7, blink: smooth(3.1, 3.2, now) * eating },
      shift: [0, hop(now, 1 / JUGGLE_BEAT) * 0.02 * juggling, 0],
    });
  },
};

const dorindaCheer: Clip = {
  seconds: 3.2,
  loops: true,
  at(now) {
    const spin = smooth(0.35, 1.35, now);
    const flourish = held(0.1, 3.05, now, 0.3);
    const whirl = Math.sin(Math.PI * smooth(0.35, 1.5, now));
    const pride = held(1.4, 3.05, now, 0.25);
    return over(idle.at(0), {
      bones: {
        root: turned(0, spin * TAU, 0),
        chest: turned(-0.08 * flourish, 0, 0),
        head: turned(-0.2 - pride * 0.1, 0, pride * 0.12),
        ...reach('L', [mix(0.375, 0.5, flourish), mix(0.44, 0.76, flourish), 0.12]),
        ...reach('R', [mix(0.32, 0.5, flourish), mix(0.44, 0.76, flourish) + pride * 0.07, 0.12]),
        thighL: turned(-0.35 * whirl),
        shinL: turned(0.7 * whirl),
        skirt: turned(0, 0, 0),
        back: turned(whirl * 0.42 + flourish * 0.05),
        held: turned(whirl * 0.2, 0, whirl * 0.75),
      },
      faces: { laugh: pride, browUp: pride * 0.6, blink: held(1.45, 2.1, now, 0.12) * 0.9, browSkew: flourish - pride },
      shift: [0, whirl * 0.07, 0],
    });
  },
};

export const WAVE_HITS = 1.5;

const susoCheer: Clip = {
  seconds: 3.6,
  loops: true,
  at(now) {
    const proud = held(0.05, WAVE_HITS + 0.06, now, 0.3);
    const soaked = held(WAVE_HITS - 0.1, 3.5, now, 0.26);
    const shiver = Math.sin(now * TAU * 7) * soaked * smooth(3.3, 2.2, now);
    const pump = Math.sin(now * TAU * 2.4) * 0.03 * proud;
    return over(idle.at(0), {
      bones: {
        hips: turned(soaked * 0.05, 0, shiver * 0.015),
        chest: turned(-0.16 * proud + soaked * 0.14, shiver * 0.03, 0),
        head: turned(-0.2 - proud * 0.1 + soaked * 0.16, shiver * 0.05, 0),
        ...reach('L', [mix(0.375, 0.44, Math.max(proud, soaked)), mix(0.44, 0.57, proud) - soaked * 0.02, 0.1 - proud * 0.04]),
        ...reach('R', [mix(0.32, 0.46, proud) - soaked * 0.02, mix(0.44, 0.97, proud) + pump + soaked * 0.09, mix(0.1, 0.16, proud) + soaked * 0.16], [0.9, -0.4, 0]),
        thighL: turned(-soaked * 0.25),
        shinL: turned(soaked * 0.45),
        thighR: turned(-soaked * 0.25),
        shinR: turned(soaked * 0.45),
        back: turned(proud * 0.05 + soaked * 0.06),
      },
      faces: { laugh: proud, browUp: proud * 0.6, prop: smooth(0, 0.14, now) * smooth(3.5, 3.36, now), scare: soaked * smooth(2.1, 1.9, now), wide: soaked * smooth(2.1, 1.9, now), effort: soaked * smooth(2, 2.2, now), blink: soaked * smooth(2, 2.2, now) * 0.55, browSad: soaked },
      shift: [0, -soaked * 0.02 + hop(now, 2.4) * 0.03 * proud, 0],
      stretch: 1 - soaked * 0.06,
    });
  },
};

const weighPotato: Clip = {
  seconds: 2.6,
  loops: true,
  at(now) {
    const out = held(0.1, 2.5, now, 0.28);
    const weigh = Math.sin(now * TAU * 1.6) * held(0.5, 1.9, now, 0.2);
    const verdict = held(1.7, 2.45, now, 0.2);
    return over(idle.at(0), {
      bones: {
        chest: turned(0, -0.08 * out, weigh * 0.02),
        head: turned(-0.2 + out * 0.2, -0.24 * out, 0.1 * out + verdict * -0.14),
        ...reach('R', [mix(0.32, 0.22, out), mix(0.44, 0.63, out) + weigh * 0.04, mix(0.1, 0.3, out)]),
        ...reach('L', [mix(0.375, 0.4, out), mix(0.44, 0.52, out), mix(0.1, 0.06, out)], [1, -0.2, -0.3]),
      },
      faces: { prop: smooth(0.05, 0.3, now) * smooth(2.55, 2.35, now), lookX: -0.5 * out, lookY: (0.2 - 0.9) * out * (1 - verdict), browSkew: out * (1 - verdict), browUp: verdict, laugh: verdict },
    });
  },
};

const askLantern: Clip = {
  seconds: 3,
  loops: true,
  at(now) {
    const raise = held(0.1, 2.9, now, 0.3);
    const refusal = Math.sin(now * TAU * 2.2) * held(0.9, 1.8, now, 0.15);
    const offended = held(1.5, 2.85, now, 0.18);
    return over(idle.at(0), {
      bones: {
        chest: turned(0, 0.06 * raise, 0),
        head: turned(-0.2 + raise * 0.1 - offended * 0.05, (0.38 - offended * 0.72) * raise, 0.06 * raise - offended * 0.12),
        ...reach('L', [mix(0.375, 0.36, raise), mix(0.44, 0.78, raise), mix(0.1, 0.27, raise)], [1, -0.7, -0.3]),
        ...reach('R', [mix(0.32, 0.29, raise), mix(0.44, 0.55, raise), mix(0.1, 0.07, raise)], [1, -0.2, -0.3]),
        held: turned(0, refusal * 0.7 - 0.25 * raise, refusal * 0.16),
      },
      faces: { prop: smooth(0.05, 0.3, now) * smooth(2.95, 2.75, now), lookX: (0.8 - offended * 0.9) * raise, browSkew: raise * (1 - offended), browAngry: offended, blink: offended * 0.55, scare: held(1.2, 1.65, now, 0.1) * 0.6 },
    });
  },
};

const watchWave: Clip = {
  seconds: 2.8,
  loops: true,
  at(now) {
    const look = held(0.1, 1.6, now, 0.25);
    const duck = held(1.45, 2.7, now, 0.18);
    const peek = held(2, 2.45, now, 0.12);
    const scan = Math.sin((now - 0.2) * TAU * 0.7) * look;
    return over(idle.at(0), {
      bones: {
        hips: turned(duck * 0.22),
        chest: turned(duck * 0.3 - look * 0.05, scan * 0.12, 0),
        head: turned(-0.2 - duck * 0.08 - peek * 0.1, scan * 0.5, 0),
        ...reach('R', [mix(0.32, 0.27, look) - duck * 0.03, mix(0.44, 1.05, look) + duck * 0.28, mix(0.1, 0.27, look) + duck * 0.18], [1, -0.3, 0]),
        ...reach('L', [mix(0.375, 0.4, look) - duck * 0.03, 0.44 + look * 0.1 + duck * 0.28, 0.1 - look * 0.03 + duck * 0.18], [1, -0.3, 0]),
        thighL: turned(-duck * 0.95),
        shinL: turned(duck * 1.2),
        thighR: turned(-duck * 0.95),
        shinR: turned(duck * 1.2),
        back: turned(duck * -0.1),
      },
      faces: { lookX: scan * 0.8, browAngry: look * 0.5, scare: duck * (1 - peek), wide: duck * peek, blink: duck * (1 - peek) * 0.9, browSad: duck, browUp: peek * 0.6 },
      shift: [0, -duck * 0.115, 0],
      stretch: 1 - duck * 0.05,
    });
  },
};

const carminaCheer: Clip = {
  seconds: 3.2,
  loops: true,
  at(now) {
    const dance = held(0.05, 3.1, now, 0.25);
    const beat = now * TAU * 1.25;
    const step = Math.sin(beat);
    const spin = smooth(1.65, 2.75, now);
    const whirl = Math.sin(Math.PI * spin);
    return over(idle.at(0), {
      bones: {
        root: turned(0, spin * TAU, 0),
        hips: turned(0, step * 0.12 * dance, step * 0.05 * dance),
        chest: turned(-0.05 * dance, -step * 0.1 * dance, -step * 0.04 * dance),
        head: turned(-0.2, step * 0.12 * dance, step * 0.08 * dance),
        ...reach('L', [mix(0.375, 0.53, dance), mix(0.44, 0.9, dance) + step * 0.03 * dance, mix(0.1, 0.12, dance)]),
        ...reach('R', [mix(0.32, 0.47, dance), mix(0.44, 0.98, dance) - step * 0.03 * dance, mix(0.1, 0.12, dance)]),
        thighL: turned(-Math.max(0, step) * 0.6 * dance),
        shinL: turned(Math.max(0, step) * 0.5 * dance),
        thighR: turned(-Math.max(0, -step) * 0.6 * dance),
        shinR: turned(Math.max(0, -step) * 0.5 * dance),
        skirt: turned(0, 0, step * 0.09 * dance),
        back: turned(whirl * 0.18 + 0.03 * dance),
        held: turned(whirl * 0.2, 0, whirl * 0.5),
      },
      faces: { laugh: dance, browUp: dance * 0.6, blink: held(1.8, 2.6, now, 0.12) * 0.8 },
      shift: [0, Math.abs(step) * 0.07 * dance, 0],
    });
  },
};

export const KISS_SECONDS = 1.95;

const puraCheer: Clip = {
  seconds: 3.4,
  loops: true,
  at(now) {
    const ready = held(0.05, 0.62, now, 0.18);
    const thrown = smooth(0.5, 0.66, now) * smooth(KISS_SECONDS + 0.1, KISS_SECONDS - 0.12, now);
    const kissed = held(KISS_SECONDS - 0.05, 3.25, now, 0.14);
    return over(idle.at(0), {
      bones: {
        chest: turned(ready * 0.1 - thrown * 0.13, -0.1 * kissed, 0.05 * kissed),
        head: turned(-0.2 - thrown * 0.18 + kissed * 0.08, -0.12 * kissed, 0.2 * kissed),
        ...reach('R', [0.32 + thrown * 0.12 - ready * 0.02, 0.44 + thrown * 0.52 + ready * 0.12, 0.1 + ready * 0.14 + thrown * 0.05]),
        ...reach('L', [0.375 + kissed * 0.06, 0.44 + kissed * 0.36 + thrown * 0.1, 0.1 + kissed * 0.08]),
        thighL: turned(-kissed * 0.1),
        shinL: turned(kissed * 0.75),
      },
      faces: { prop: smooth(0, 0.14, now) * smooth(0.66, 0.58, now), wide: thrown * 0.6, lookY: thrown, laugh: kissed, blink: kissed * 0.92, browUp: Math.max(thrown, kissed) * 0.7 },
      stretch: 1 - ready * 0.04 + thrown * 0.02,
    });
  },
};

export const NOTE_BEAT = 0.4;

export const playing = (now: number, share: number): Partial<Pose> => {
  const beat = Math.sin((now / NOTE_BEAT) * Math.PI);
  return {
    bones: {
      hips: turned(0, 0, beat * 0.03 * share),
      chest: turned(-0.05 * share, 0, -beat * 0.025 * share),
      head: turned(-0.2 + 0.1 * share, 0.06 * share, beat * 0.06 * share),
      ...reach('L', [mix(0.375, 0.34, share), mix(0.44, 0.66, share) + beat * 0.012 * share, mix(0.1, 0.27, share)]),
      ...reach('R', [mix(0.32, 0.1, share), mix(0.44, 0.52, share) - beat * 0.01 * share, mix(0.1, 0.36, share)], [1, -0.5, -0.3]),
    },
  };
};

const anxoCheer: Clip = {
  seconds: 3.2,
  loops: true,
  at(now) {
    const share = held(0.05, 3.1, now, 0.25);
    const { bones } = playing(now, share);
    const kick = Math.sin((now / NOTE_BEAT) * Math.PI);
    return over(idle.at(0), {
      bones: { ...bones, thighR: turned(-Math.max(0, kick) * 0.75 * share), shinR: turned(Math.max(0, kick) * 0.65 * share), thighL: turned(-Math.max(0, -kick) * 0.75 * share), shinL: turned(Math.max(0, -kick) * 0.65 * share) },
      faces: { prop: smooth(0, 0.2, now) * smooth(3.2, 3, now), effort: 0, scare: share * 0.35, blink: share * 0.85, browUp: share * 0.8 },
      shift: [0, Math.abs(kick) * 0.06 * share, 0],
    });
  },
};

export const CLAPS = [0.55, 0.95, 1.35] as const;

const dustFlour: Clip = {
  seconds: 2.6,
  loops: true,
  at(now) {
    const out = held(0.1, 2.5, now, 0.25);
    const clap = Math.max(...CLAPS.map((moment) => Math.exp(-(((now - moment) / 0.07) ** 2))));
    const sneeze = held(1.7, 2.35, now, 0.14);
    return over(idle.at(0), {
      bones: {
        chest: turned(0.05 * out + sneeze * 0.12, 0, 0),
        head: turned(-0.2 + 0.18 * out - held(1.6, 1.9, now, 0.12) * 0.2 + sneeze * 0.14, 0, 0.06 * out),
        ...reach('L', [mix(0.375, 0.2, out) - clap * 0.1, mix(0.44, 0.63, out), mix(0.1, 0.32, out)]),
        ...reach('R', [mix(0.32, 0.2, out) - clap * 0.1, mix(0.44, 0.65, out), mix(0.1, 0.32, out)]),
      },
      faces: { lookY: -0.8 * out * (1 - sneeze), laugh: smooth(0.2, 0.5, out) * (1 - sneeze), blink: Math.max(clap * 0.6, sneeze), scare: sneeze, browUp: out * 0.4, browSad: sneeze },
    });
  },
};

const callPrice: Clip = {
  seconds: 2.8,
  loops: true,
  at(now) {
    const call = held(0.1, 2.65, now, 0.24);
    const sing = Math.sin(now * TAU * 1.4) * call;
    return over(idle.at(0), {
      bones: {
        chest: turned(-0.12 * call, 0.12 * call, 0),
        head: turned(-0.2 - 0.12 * call, 0.3 * sing, 0.05 * sing),
        ...reach('R', [mix(0.32, 0.3, call), mix(0.44, 0.93, call), mix(0.1, 0.31, call)], [1, -0.6, -0.2]),
        ...reach('L', [mix(0.375, 0.42, call), mix(0.44, 0.56, call) + sing * 0.03, mix(0.1, 0.14, call)]),
      },
      faces: { laugh: call, browUp: call * 0.8, blink: Math.max(0, -sing) * 0.7 },
      stretch: 1 + Math.abs(sing) * 0.015,
    });
  },
};

export const SQUEAK_SECONDS = 1.15;

const puffBag: Clip = {
  seconds: 2.6,
  loops: true,
  at(now) {
    const share = held(0.05, 2.5, now, 0.28);
    const blow = held(0.45, SQUEAK_SECONDS, now, 0.2);
    const caught = held(SQUEAK_SECONDS, 2.3, now, 0.12);
    const { bones } = playing(0, share);
    return over(idle.at(0), {
      bones: { ...bones, head: turned(-0.2 + 0.12 * share, caught * Math.sin(now * TAU * 0.9) * 0.3, 0) },
      faces: { prop: smooth(0, 0.22, now) * smooth(2.6, 2.4, now), scare: blow * 0.5, wide: caught, browUp: caught, browAngry: blow * 0.6, dizzy: caught, lookX: caught * Math.sin(now * TAU * 0.9) },
      stretch: 1 + blow * 0.02,
    });
  },
};

const CHEERS: Record<PersonId, Clip> = { maruxa: maruxaCheer, dorinda: dorindaCheer, suso: susoCheer, carmina: carminaCheer, pura: puraCheer, anxo: anxoCheer };
const GESTURES: Record<PersonId, Clip> = { maruxa: weighPotato, dorinda: askLantern, suso: watchWave, carmina: dustFlour, pura: callPrice, anxo: puffBag };

const hanging = (clip: Clip): Clip => ({
  ...clip,
  at(seconds) {
    const pose: Pose = clip.at(seconds);
    const { upperArmL, foreArmL, held: swing = turned(0) } = pose.bones;
    return { ...pose, bones: { ...pose.bones, ...carried({ upperArmL, foreArmL }, swing) } };
  },
});

export function playerClips(person: PersonId, body: Outfit['body']): Record<PlayerClip, Clip> {
  return {
    idle: hanging(idle),
    run: hanging(run(STRIDE[body])),
    jump: hanging(jump(STRIDE[body])),
    dizzy: hanging(dizzy),
    cheer: hanging(CHEERS[person]),
    gesture: hanging(GESTURES[person]),
    slide: hanging(slide),
    tuck: hanging(tuck),
  };
}
