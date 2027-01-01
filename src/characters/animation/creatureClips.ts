import { smooth, TAU } from '../math';
import { BOLADENADAL_CALM, BOLADENADAL_RADIUS, BOLADENADAL_TOP } from '../creatures/boladenadal';
import { NAVALLA_HEIGHT } from '../creatures/navalla';
import { type Clip, type Pose, stillPose, turned } from './pose';
import { blinks, held } from './timing';

const posed = (bones: Pose['bones'], faces: Pose['faces'], change: Partial<Pose> = {}): Pose => ({ ...stillPose(), bones, faces, ...change });

const centolaStanding: Clip = {
  seconds: 1.6,
  loops: true,
  at(now) {
    const phase = (now / 1.6) * TAU;
    return posed(
      { root: turned(0, 0, Math.sin(phase) * 0.03), clawL: turned(-0.5 + Math.sin(phase * 2) * 0.12), clawR: turned(-0.5 - Math.sin(phase * 2) * 0.12), wig: turned(Math.sin(phase) * 0.06, 0, Math.sin(phase * 2) * 0.08) },
      { stand: 1, blink: blinks(now, [0.5, 1.3]) },
    );
  },
};

const centolaWarning: Clip = {
  seconds: 0.5,
  loops: false,
  at(now) {
    const grow = smooth(0, 0.1, now);
    const shake = Math.sin(now * TAU * 8);
    return posed(
      { root: turned(0, 0, shake * grow * 0.05), clawL: turned(-0.5 - grow * 0.6), clawR: turned(-0.5 - grow * 0.6), wig: turned(0, 0, -shake * grow * 0.2) },
      { stand: 1 - grow * 0.14 - smooth(0, 0.5, now) * 0.06, tremble: grow * (0.5 + shake * 0.5), blink: grow * 0.45 },
    );
  },
};

const centolaSitting: Clip = {
  seconds: 1.6,
  loops: true,
  at(now) {
    const breath = Math.sin((now / 1.6) * TAU);
    return posed(
      { root: turned(0, 0, 0), clawL: turned(breath * 0.06, 0.1), clawR: turned(breath * 0.06, -0.1), wig: turned(breath * 0.04) },
      { stand: 0, blink: 0.35 + held(0.6, 1.3, now, 0.2) * 0.65 },
      { stretch: 1 + breath * 0.02 },
    );
  },
};

export const centolaClips = { idle: centolaStanding, warning: centolaWarning, sit: centolaSitting } satisfies Record<string, Clip>;

const march = (now: number, seconds: number, quick: number): { bones: Pose['bones']; hop: number } => {
  const phase = (now / seconds) * TAU * quick;
  return { bones: { legsA: turned(0, Math.sin(phase) * 0.16, Math.max(0, Math.cos(phase)) * 0.1), legsB: turned(0, -Math.sin(phase) * 0.16, Math.max(0, -Math.cos(phase)) * 0.1) }, hop: Math.abs(Math.sin(phase)) * 0.025 };
};

const claws = (up: number, sway: number): Pose['bones'] => ({ clawL: turned(-up * 1.75, sway, -up * 0.25), clawR: turned(-up * 1.75, sway, up * 0.25) });

export const NECORA_WARNS = 0.5;

const necoraMarch: Clip = {
  seconds: 1.1,
  loops: true,
  at(now) {
    const { bones, hop } = march(now, 1.1, 4);
    return posed({ ...bones, ...claws(0, Math.sin((now / 1.1) * TAU) * 0.1), root: turned(0, 0, Math.sin((now / 1.1) * TAU * 2) * 0.05) }, { blink: blinks(now, [0.7]), snap: 0.1 }, { shift: [0, hop, 0] });
  },
};

const necoraWarning: Clip = {
  seconds: NECORA_WARNS,
  loops: false,
  at(now) {
    const { bones } = march(now, NECORA_WARNS, 2);
    const click = 0.5 - Math.cos(now * TAU * 6) * 0.5;
    return posed({ ...bones, ...claws(smooth(0, 0.3, now) * 0.8 + click * 0.06, 0), root: turned(-0.16) }, { snap: click, blink: 0 }, { shift: [0, click * 0.03, 0] });
  },
};

const necoraRaised: Clip = {
  seconds: 0.9,
  loops: true,
  at(now) {
    const { bones, hop } = march(now, 0.9, 4);
    const click = 0.5 - Math.cos((now / 0.9) * TAU * 3) * 0.5;
    return posed({ ...bones, ...claws(1, 0), root: turned(-0.08, 0, Math.sin((now / 0.9) * TAU * 2) * 0.05) }, { snap: click, blink: 0 }, { shift: [0, hop, 0] });
  },
};

export const necoraClips = { idle: necoraMarch, warning: necoraWarning, raise: necoraRaised } satisfies Record<string, Clip>;

const percebesGossip: Clip = {
  seconds: 2.4,
  loops: true,
  at(now) {
    const phase = (now / 2.4) * TAU;
    return posed({ tall: turned(Math.sin(phase) * 0.05, 0, Math.sin(phase * 2) * 0.12), short: turned(Math.cos(phase) * 0.04, 0, -Math.sin(phase * 2) * 0.1) }, { blink: blinks(now, [0.5, 1.7]), hide: 0 }, { stretch: 1 + Math.sin(phase * 2) * 0.02 });
  },
};

const percebesWarning: Clip = {
  seconds: 0.5,
  loops: false,
  at(now) {
    const jump = smooth(0, 0.1, now) * smooth(0.3, 0.18, now);
    const shake = Math.sin(now * TAU * 8) * held(0, 0.3, now, 0.05);
    return posed({ tall: turned(0, 0, shake * 0.12), short: turned(0, 0, -shake * 0.12) }, { blink: smooth(0.2, 0.32, now), hide: smooth(0.22, 0.46, now) }, { stretch: 1 + jump * 0.22 });
  },
};

const percebesHidden: Clip = {
  seconds: 0.8,
  loops: true,
  at(now) {
    const shiver = Math.sin((now / 0.8) * TAU * 6);
    return posed({ tall: turned(0, 0, shiver * 0.03), short: turned(0, 0, -shiver * 0.03) }, { blink: 1, hide: 1 }, { stretch: 1 + shiver * 0.015 });
  },
};

export const percebesClips = { idle: percebesGossip, warning: percebesWarning, hide: percebesHidden } satisfies Record<string, Clip>;

const berberechoIdle: Clip = {
  seconds: 2.4,
  loops: true,
  at(now) {
    const peek = held(0.6, 1.8, now, 0.3);
    return posed({ lid: turned(-0.06 - peek * 0.28) }, { blink: 1 - peek + blinks(now, [1.2]) * peek, squirt: 0 }, { stretch: 1 + Math.sin((now / 2.4) * TAU) * 0.015 });
  },
};

const berberechoWarning: Clip = {
  seconds: 0.6,
  loops: false,
  at(now) {
    const open = smooth(0, 0.16, now);
    return posed({ lid: turned(-0.06 - open * 1.05 - Math.sin(now * TAU * 6) * open * 0.05) }, { blink: 1 - open, squirt: smooth(0.1, 0.24, now) * (0.85 + Math.sin(now * TAU * 7) * 0.15) }, { stretch: 1 + open * 0.05 });
  },
};

const berberechoBite: Clip = {
  seconds: 0.5,
  loops: true,
  at(now) {
    const gape = 0.5 + Math.cos((now / 0.5) * TAU * 2) * 0.5;
    return posed({ lid: turned(-0.02 - gape * 1.0) }, { blink: 1 - gape * 0.6, squirt: 0 }, { shift: [0, (1 - gape) * 0.05, 0], stretch: 1 + gape * 0.06 });
  },
};

const mareaCalm: Clip = {
  seconds: 2.4,
  loops: true,
  at(now) {
    const phase = (now / 2.4) * TAU;
    return posed({ bucket: turned(Math.sin(phase) * 0.05, 0, Math.cos(phase) * 0.05) }, { rise: 0.08 + Math.sin(phase) * 0.08, pour: 0 });
  },
};

const mareaWarning: Clip = {
  seconds: 0.5,
  loops: false,
  at(now) {
    const flood = smooth(0, 0.5, now);
    const rattle = Math.sin(now * TAU * 6) * held(0, 0.5, now, 0.05);
    return posed({ bucket: turned(rattle * 0.12, 0, 0.05 + rattle * 0.16) }, { rise: 0.08 + flood * 0.6, pour: smooth(0, 0.16, now) }, { stretch: 1 + flood * 0.06 });
  },
};

const mareaFlood: Clip = {
  seconds: 1.2,
  loops: true,
  at(now) {
    const phase = (now / 1.2) * TAU;
    return posed({ bucket: turned(Math.sin(phase * 2) * 0.22, 0, Math.cos(phase) * 0.3) }, { rise: 0.9 + Math.sin(phase * 2) * 0.1, pour: 0.85 + Math.sin(phase * 2) * 0.15 }, { shift: [0, 0.04 + Math.sin(phase * 2) * 0.03, 0], stretch: 1.06 });
  },
};

export const mareaClips = { idle: mareaCalm, warning: mareaWarning, flood: mareaFlood } satisfies Record<string, Clip>;

const charcosIdle: Clip = {
  seconds: 2.4,
  loops: true,
  at: (now) => posed({ root: turned(0) }, { bubbles: 0.12 + held(0.5, 1.9, now, 0.5) * 0.28, splash: 0 }),
};

const charcosWarning: Clip = {
  seconds: 0.6,
  loops: false,
  at: (now) => posed({ root: turned(0) }, { bubbles: 0.12 + smooth(0, 0.5, now) * 0.9 + Math.sin(now * TAU * 5) * 0.08 * held(0, 0.6, now, 0.1), splash: 0 }),
};

const charcosBurst: Clip = {
  seconds: 0.5,
  loops: true,
  at(now) {
    const burst = 0.5 - Math.cos((now / 0.5) * TAU) * 0.5;
    return posed({ root: turned(0) }, { bubbles: 1 - burst * 0.8, splash: burst });
  },
};

export const charcosClips = { idle: charcosIdle, warning: charcosWarning, burst: charcosBurst } satisfies Record<string, Clip>;

export const berberechoClips = { idle: berberechoIdle, warning: berberechoWarning, bite: berberechoBite } satisfies Record<string, Clip>;

const buried = -(NAVALLA_HEIGHT + 0.06);

const navallaIdle: Clip = { seconds: 1, loops: true, at: () => posed({ left: turned(0), right: turned(0) }, { blink: 1, bubbles: 0 }, { shift: [0, buried, 0] }) };

const navallaWarning: Clip = {
  seconds: 0.6,
  loops: false,
  at(now) {
    const fizz = smooth(0, 0.12, now) * (0.75 + Math.sin(now * TAU * 6) * 0.25);
    return posed({ left: turned(0), right: turned(0) }, { blink: 1, bubbles: fizz }, { shift: [0, buried + smooth(0, 0.6, now) * 0.1, 0] });
  },
};

const navallaOut: Clip = {
  seconds: 1,
  loops: false,
  at(now) {
    const rise = smooth(0, 0.47, now) * smooth(1, 0.47, now);
    const notice = smooth(0.28, 0.42, now);
    return posed({ left: turned(0, -notice * 1.1, notice * 0.1), right: turned(0, notice * 1.1, -notice * 0.1) }, { blink: smooth(0.12, 0, now) + smooth(0.58, 0.68, now), bubbles: smooth(0.1, 0, now) * 0.75 }, { shift: [0, (buried + (now < 0.47 ? 0.1 : 0)) * (1 - rise), 0] });
  },
};

export const navallaClips = { idle: navallaIdle, warning: navallaWarning, out: navallaOut } satisfies Record<string, Clip>;

const roasting = (now: number, seconds: number, lively: number): Pose['bones'] => Object.fromEntries([0, 1, 2, 3, 4].map((index) => [`pepper${index}`, turned(0, 0, Math.sin((now / seconds) * TAU * 2 + index * 1.7) * lively)]));

const pementosIdle: Clip = { seconds: 2, loops: true, at: (now) => posed(roasting(now, 2, 0.06), { blink: blinks(now, [0.6, 1.5]), hot: 0, flame: 0 }) };

const pementosWarning: Clip = {
  seconds: 0.7,
  loops: false,
  at(now) {
    const swell = smooth(0, 0.5, now);
    const shake = Math.sin(now * TAU * 9) * swell;
    return posed({ ...roasting(now, 0.7, 0.03), pepper0: turned(0, 0, shake * 0.22) }, { hot: 0.55 + swell * 0.45, blink: swell * 0.3, flame: 0 });
  },
};

const pementosFlame: Clip = {
  seconds: 0.6,
  loops: true,
  at(now) {
    const flicker = Math.sin((now / 0.6) * TAU * 3);
    return posed({ ...roasting(now, 0.6, 0.12), pepper0: turned(-0.05, 0, flicker * 0.05) }, { hot: 1, flame: 0.88 + flicker * 0.12, blink: 0.2 });
  },
};

const pementosBurp: Clip = {
  seconds: 0.9,
  loops: false,
  at(now) {
    const shrink = smooth(0.25, 0.7, now);
    return posed({ ...roasting(now, 0.9, 0.04), pepper0: turned(-0.12 * smooth(0, 0.2, now) * (1 - shrink)) }, { hot: 1 - shrink * 0.999, flame: 0, blink: smooth(0.1, 0.25, now) * smooth(0.9, 0.7, now) });
  },
};

export const pementosClips = { idle: pementosIdle, warning: pementosWarning, flame: pementosFlame, burp: pementosBurp } satisfies Record<string, Clip>;

export const LECTOR_WARNS = 0.9;

const lectorPose = (now: number, seconds: number, faces: Pose['faces'], nod = 0): Pose => posed({ head: turned(nod, Math.sin((now / seconds) * TAU) * 0.05) }, faces);

const lectorIdle: Clip = { seconds: 2.4, loops: true, at: (now) => lectorPose(now, 2.4, { blink: 0.45 + blinks(now, [0.7, 1.9]) * 0.55 }, 0.12) };

const lectorWarning: Clip = {
  seconds: LECTOR_WARNS,
  loops: false,
  at(now) {
    const pulse = 0.75 + Math.sin((now / LECTOR_WARNS) * TAU * 2.5) * 0.25;
    return lectorPose(now, LECTOR_WARNS, { blink: 0, dots: smooth(0, 0.15, now) * pulse }, 0.12 - smooth(0, 0.2, now) * 0.2);
  },
};

const scanning = (high: boolean): Clip => ({
  seconds: 0.6,
  loops: true,
  at: (now) => lectorPose(now, 0.6, { blink: 0.2 + Math.sin((now / 0.6) * TAU) * 0.1, low: 1, ...(high ? { high: 1 } : {}) }),
});

export const lectorClips = { idle: lectorIdle, warning: lectorWarning, low: scanning(false), double: scanning(true) } satisfies Record<string, Clip>;

export const ONDA_WARNS = 1.2;

const roll = (now: number, seconds: number, calm: number, lively: number): Pose => {
  const phase = (now / seconds) * TAU;
  return posed({ root: turned(Math.sin(phase) * 0.05 * lively), foam: turned(Math.sin(phase * 2) * 0.07 * lively, 0, Math.cos(phase) * 0.02 * lively) }, { calm, blink: blinks(now, [seconds * 0.5]) }, { stretch: 1 + Math.sin(phase * 2) * 0.03 * lively });
};

const ondaIdle: Clip = { seconds: 2, loops: true, at: (now) => roll(now, 2, 1, 0.5) };

const ondaWarning: Clip = { seconds: ONDA_WARNS, loops: false, at: (now) => roll(now, ONDA_WARNS, 1 - smooth(0, ONDA_WARNS * 0.9, now), 0.5 + now / ONDA_WARNS / 2) };

const ondaRun: Clip = { seconds: 0.7, loops: true, at: (now) => roll(now, 0.7, 0, 1) };

export const ondaClips = { idle: ondaIdle, warning: ondaWarning, run: ondaRun } satisfies Record<string, Clip>;

const VENTO_WARNS = 1.2;

const flapping = (now: number, seconds: number, lift: number, lively: number): Pose => {
  const phase = (now / seconds) * TAU;
  return posed(
    {
      lamp: turned(lift * 0.22 + Math.sin(phase * 2) * 0.05 * lively, 0, Math.sin(phase) * 0.05 * lively),
      bill: turned(-lift * 1.45 + Math.sin(phase * 3) * 0.16 * lively, 0, Math.sin(phase * 2) * 0.08 * lively),
      ticket: turned(-lift * 1.3 + Math.cos(phase * 3) * 0.2 * lively, 0, Math.cos(phase * 2) * 0.1 * lively),
    },
    { lift },
  );
};

const ventoIdle: Clip = { seconds: 2.4, loops: true, at: (now) => flapping(now, 2.4, 0.06, 0.35) };

const ventoWarning: Clip = { seconds: VENTO_WARNS, loops: false, at: (now) => flapping(now, VENTO_WARNS / 3, 0.06 + smooth(0, 0.9, now) * 0.55, 0.35 + smooth(0, 0.3, now) * 0.65) };

const ventoBlow: Clip = { seconds: 0.6, loops: true, at: (now) => flapping(now, 0.6, 1, 1) };

export const ventoClips = { idle: ventoIdle, warning: ventoWarning, blow: ventoBlow } satisfies Record<string, Clip>;

const gust = (now: number, seconds: number, calm: number, turns: number): Pose => {
  const phase = (now / seconds) * TAU;
  const lively = 1 - calm * 0.7;
  return posed(
    {
      root: turned(Math.sin(phase) * 0.06 * lively),
      swirl: turned(phase * turns),
      papers: turned(phase * turns),
      hat: turned(Math.sin(phase) * 0.5 * lively, phase, Math.cos(phase) * 0.35 * lively),
      umbrella: turned(0.5 * lively + Math.sin(phase) * 0.35 * lively, -phase, -0.3 * lively),
    },
    { calm, blink: blinks(now, [seconds * 0.5]) },
    { shift: [0, (1 + Math.sin(phase * 2)) * 0.02 * lively - calm * 0.4, 0] },
  );
};

const refachoIdle: Clip = { seconds: 2.4, loops: true, at: (now) => gust(now, 2.4, 1, 1) };

const refachoWarning: Clip = { seconds: VENTO_WARNS, loops: false, at: (now) => gust(now, VENTO_WARNS, 1 - smooth(0, VENTO_WARNS * 0.9, now), 2) };

const refachoRun: Clip = { seconds: 0.8, loops: true, at: (now) => gust(now, 0.8, 0, 1) };

export const refachoClips = { idle: refachoIdle, warning: refachoWarning, run: refachoRun } satisfies Record<string, Clip>;

const FAROL_OPENS = 0.3;

const farolIdle: Clip = {
  seconds: 2.4,
  loops: true,
  at(now) {
    const breath = Math.sin((now / 2.4) * TAU);
    return posed({ head: turned(0.16 + breath * 0.04, 0, 0.1), cap: turned(0.12 + breath * 0.03) }, { blink: 1, light: 0 }, { stretch: 1 + breath * 0.008 });
  },
};

const farolWarning: Clip = {
  seconds: 0.7,
  loops: false,
  at(now) {
    const wake = smooth(0, 0.5, now);
    const rattle = Math.sin(now * TAU * 7) * held(0.05, 0.65, now, 0.12);
    return posed({ head: turned(0.16 * (1 - wake), rattle * 0.08, 0.1 * (1 - wake) + rattle * 0.05), cap: turned(0.12 - wake * 0.3, 0, rattle * 0.1) }, { blink: 1 - wake * 0.55, light: 0 }, { stretch: 1 + wake * 0.03 });
  },
};

const farolWatching: Clip = {
  seconds: 1.2,
  loops: false,
  at(now) {
    const open = smooth(0, FAROL_OPENS, now);
    return posed({ head: turned(-0.04 * open, Math.sin((now / 1.2) * TAU) * 0.22, 0), cap: turned(-0.18 - open * 0.12) }, { blink: 0.45 * (1 - open), light: open }, { stretch: 1.03 });
  },
};

export const farolClips = { idle: farolIdle, warning: farolWarning, watching: farolWatching } satisfies Record<string, Clip>;

const sabaAired: Clip = {
  seconds: 2.4,
  loops: true,
  at(now) {
    const phase = (now / 2.4) * TAU;
    return posed({ linen: turned(Math.sin(phase * 2) * 0.12, 0, Math.sin(phase) * 0.012), pegs: turned(Math.sin(phase * 2) * 0.05) }, { lift: 0.94 + Math.sin(phase) * 0.06, blink: blinks(now, [0.9]) });
  },
};

const sabaWarning: Clip = {
  seconds: 0.5,
  loops: false,
  at(now) {
    const creak = Math.sin(now * TAU * 8) * smooth(0, 0.08, now);
    return posed({ linen: turned(creak * 0.1, 0, creak * 0.025), pegs: turned(creak * 0.32, 0, creak * 0.03) }, { lift: 1 - smooth(0, 0.5, now) * 0.1, blink: 0 });
  },
};

const sabaDropped: Clip = {
  seconds: 1.6,
  loops: true,
  at(now) {
    const phase = (now / 1.6) * TAU;
    return posed({ linen: turned(Math.sin(phase) * 0.025), pegs: turned(0) }, { lift: 0, blink: 0.35 + held(0.6, 1.3, now, 0.2) * 0.65 });
  },
};

export const sabaClips = { idle: sabaAired, warning: sabaWarning, drop: sabaDropped } satisfies Record<string, Clip>;

const nasasFolded: Clip = {
  seconds: 2,
  loops: true,
  at: (now) => posed({ lid: turned(0) }, { fold: 0.97 + Math.sin((now / 2) * TAU) * 0.03, blink: 1 }),
};

const nasasWarning: Clip = {
  seconds: 0.6,
  loops: false,
  at(now) {
    const open = smooth(0, 0.35, now);
    return posed({ lid: turned(-open * 0.75 - Math.sin(now * TAU * 7) * open * 0.08) }, { fold: 1 - open * 0.55, blink: 1 - smooth(0, 0.15, now) });
  },
};

const nasasSnap: Clip = {
  seconds: 1,
  loops: false,
  at(now) {
    const shut = smooth(0.78, 1, now);
    const gape = (0.5 + Math.cos(now * TAU * 3) * 0.5) * (1 - shut);
    return posed({ lid: turned(-gape * 0.8) }, { fold: 0.45 * smooth(0.12, 0, now) + shut, blink: shut }, { shift: [0, (1 - gape) * (1 - shut) * 0.04, 0] });
  },
};

export const nasasClips = { idle: nasasFolded, warning: nasasWarning, snap: nasasSnap } satisfies Record<string, Clip>;

const BOLA_WARNS = 1.2;

const jingling = (now: number, seconds: number, lively: number, ring: number): Pose => {
  const phase = (now / seconds) * TAU;
  return posed({ root: turned(0, 0, Math.sin(phase * 2) * 0.03 * lively), bell: turned(Math.sin(phase * 2) * 0.2 * lively, 0, Math.sin(phase * 3) * 0.6 * lively), bow: turned(0, 0, Math.cos(phase * 3) * 0.12 * lively) }, { ring });
};

const bolaIdle: Clip = { seconds: 2.4, loops: true, at: (now) => jingling(now, 2.4, 0.12, 0) };

const bolaWarning: Clip = { seconds: BOLA_WARNS, loops: false, at: (now) => jingling(now, BOLA_WARNS / 2, 0.3 + smooth(0, 0.3, now) * 0.7, smooth(0, 0.3, now)) };

const bolaJingle: Clip = { seconds: 0.6, loops: true, at: (now) => jingling(now, 0.6, 1, 1) };

export const bolaClips = { idle: bolaIdle, warning: bolaWarning, jingle: bolaJingle } satisfies Record<string, Clip>;

const rolling = (turn: number, calm: number, blink: number): Pose => {
  const size = 1 - calm * (1 - BOLADENADAL_CALM);
  const bump = Math.max(0, BOLADENADAL_TOP * Math.cos(turn - Math.PI) - BOLADENADAL_RADIUS) * size;
  return posed({ ball: turned(turn) }, { calm, blink }, { shift: [0, bump - BOLADENADAL_RADIUS * (1 - size), 0] });
};

const boladenadalIdle: Clip = { seconds: 2.4, loops: true, at: (now) => rolling(Math.sin((now / 2.4) * TAU) * 0.12, 1, blinks(now, [1.2])) };

const boladenadalWarning: Clip = {
  seconds: BOLA_WARNS,
  loops: false,
  at: (now) => rolling(Math.sin((now / BOLA_WARNS) * TAU * 2) * 0.16, 1 - smooth(0, BOLA_WARNS * 0.9, now), 0),
};

const boladenadalRun: Clip = { seconds: 1.4, loops: true, at: (now) => rolling((now / 1.4) * TAU, 0, 0) };

export const boladenadalClips = { idle: boladenadalIdle, warning: boladenadalWarning, run: boladenadalRun } satisfies Record<string, Clip>;

const glowing = (now: number, seconds: number, faces: Pose['faces'], nod: number): Pose => posed({ head: turned(nod, Math.sin((now / seconds) * TAU) * 0.08, Math.sin((now / seconds) * TAU) * 0.04) }, faces);

const lucesIdle: Clip = { seconds: 2.4, loops: true, at: (now) => glowing(now, 2.4, { blink: 0.5 + blinks(now, [0.7, 1.9]) * 0.5, dots: 0 }, 0.1) };

const lucesWarning: Clip = { seconds: LECTOR_WARNS, loops: false, at: (now) => glowing(now, LECTOR_WARNS, { blink: 0.5 * (1 - smooth(0, 0.2, now)), dots: smooth(0, LECTOR_WARNS * 0.9, now) }, 0.1 - smooth(0, 0.3, now) * 0.16) };

const stretched = (high: boolean): Clip => ({ seconds: 1.2, loops: true, at: (now) => glowing(now, 1.2, { blink: 0.1, dots: 1, low: 1, ...(high ? { high: 1 } : {}) }, -0.06) });

export const lucesClips = { idle: lucesIdle, warning: lucesWarning, low: stretched(false), double: stretched(true) } satisfies Record<string, Clip>;
