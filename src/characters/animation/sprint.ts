import { smooth } from '../math';
import { mixPoses, over, type Pose, reach, turned } from './pose';

export const STARTLE_SECONDS = 0.45;
export const YAWN_SECONDS = 1.1;

export function startled(pose: Pose, seconds: number): Pose {
  const share = smooth(0, 0.06, seconds) * smooth(STARTLE_SECONDS, STARTLE_SECONDS - 0.12, seconds);
  return mixPoses(pose, over(pose, { faces: { wide: 1, browUp: 1, blink: 0, browAngry: 0 } }), share);
}

export function yawning(pose: Pose, seconds: number): Pose {
  const share = smooth(0, 0.22, seconds) * smooth(YAWN_SECONDS, YAWN_SECONDS - 0.25, seconds);
  const yawn = over(pose, {
    bones: { head: turned(-0.55, 0.12, 0.1), chest: turned(-0.12), ...reach('R', [0.06, 0.92, 0.42], [1, -0.4, 0]), ...reach('L', [0.5, 0.98, -0.02]) },
    faces: { scare: 1, blink: 1, browUp: 1, browAngry: 0, effort: 0, laugh: 0 },
  });
  return mixPoses(pose, yawn, share);
}
