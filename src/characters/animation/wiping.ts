import { mix, smooth } from '../math';
import { mixPoses, over, type Pose, reach, turned } from './pose';

export const SHAKE_OUT_SECONDS = 0.5;
export const WIPES_FROM = 0.12;
export const SHOULDER_FROM = 0.58;
const SCRUBS = 26;
const FLICKS = 3;

export const scrubAt = (seconds: number): number => Math.sin(seconds * SCRUBS);
export const flickAt = (seconds: number): number => Math.sin((seconds / SHAKE_OUT_SECONDS) * Math.PI * 2 * FLICKS);

export function wiping(pose: Pose, share: number, seconds: number): Pose {
  const scrub = scrubAt(seconds);
  const across = smooth(SHOULDER_FROM - 0.06, SHOULDER_FROM + 0.06, share);
  const wiped = over(pose, {
    bones: {
      ...reach('R', [mix(0.3 + scrub * 0.05, -0.1 + scrub * 0.05, across), mix(1.05 + scrub * 0.03, 0.74 + scrub * 0.05, across), mix(0.12, 0.27, across)], [1, -0.3, 0]),
      head: turned(mix(-0.05, -0.12, across), mix(0, 0.3, across), mix(-0.2, 0.1, across) + scrub * 0.03),
    },
    faces: { browSad: 0.8, browAngry: 0, effort: 0.6 },
  });
  return mixPoses(pose, wiped, smooth(WIPES_FROM - 0.08, WIPES_FROM, share));
}

export function shakingOut(pose: Pose, seconds: number): Pose {
  const share = smooth(0, 0.08, seconds) * smooth(SHAKE_OUT_SECONDS, SHAKE_OUT_SECONDS - 0.1, seconds);
  const flick = flickAt(seconds);
  return mixPoses(pose, over(pose, { bones: reach('R', [0.52, 0.72 + flick * 0.1, 0.14]), faces: { laugh: 0.7, browUp: 0.5 } }), share);
}
