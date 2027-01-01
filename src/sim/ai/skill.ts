import type { Difficulty, RouteKind } from '../types';

export interface BotSkill {
  recall: number;
  reactionTicks: number;
  timingError: number;
  caution: number;
  distraction: number;
  wrongTurn: number;
  hesitationTicks: number;
  stroll: number;
  departureTicks: readonly [soonest: number, latest: number];
  dodges: number;
  slaps: number;
  preference: Record<RouteKind, number>;
}

export const SKILLS: Record<Difficulty, BotSkill> = {
  easy: {
    recall: 0.15,
    reactionTicks: 24,
    timingError: 18,
    caution: 4,
    distraction: 0.3,
    wrongTurn: 0.5,
    hesitationTicks: 170,
    stroll: 0.62,
    departureTicks: [180, 480],
    dodges: 0.3,
    slaps: 0.2,
    preference: { long: 0.7, middle: 0.1, short: 0.1 },
  },
  normal: {
    recall: 0.35,
    reactionTicks: 16,
    timingError: 12,
    caution: 4,
    distraction: 0.14,
    wrongTurn: 0.4,
    hesitationTicks: 150,
    stroll: 0.8,
    departureTicks: [20, 120],
    dodges: 0.6,
    slaps: 0.4,
    preference: { long: 0.25, middle: 0.25, short: 0.25 },
  },
  hard: {
    recall: 0.75,
    reactionTicks: 10,
    timingError: 5,
    caution: 3,
    distraction: 0.02,
    wrongTurn: 0.08,
    hesitationTicks: 40,
    stroll: 0.78,
    departureTicks: [10, 60],
    dodges: 0.9,
    slaps: 0.6,
    preference: { long: 0.1, middle: 0.1, short: 0.7 },
  },
};

function blinded(skill: BotSkill): BotSkill {
  return { ...skill, reactionTicks: skill.reactionTicks + 10, timingError: skill.timingError * 2, dodges: skill.dodges / 2 };
}

export const BLINDED: Record<Difficulty, BotSkill> = { easy: blinded(SKILLS.easy), normal: blinded(SKILLS.normal), hard: blinded(SKILLS.hard) };
