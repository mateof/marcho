import { type Posable, poseAt } from '../../characters/animation/Animator';
import { type Clip, mixPoses, type Pose } from '../../characters/animation/pose';
import { smooth } from '../../characters/math';

const FADE = 0.12;
const FLICKERING_LIGHTS = ['dots', 'flame'] as const;

export function fittedTime(clip: Clip, progress: number, stageSeconds: number): number {
  const share = Math.min(progress, 0.9999);
  if (!clip.loops) return share * clip.seconds;
  return share * clip.seconds * Math.max(1, Math.round(stageSeconds / clip.seconds));
}

export function withSteadyLights(pose: Pose): Pose {
  const faces = { ...pose.faces };
  for (const light of FLICKERING_LIGHTS) if (faces[light]) faces[light] = Math.min(1, faces[light] * 2);
  return { ...pose, faces };
}

export class StagedClip {
  private current = '';
  private from: Pose | null = null;
  private shown: Pose | null = null;
  private since = 0;

  constructor(
    private readonly model: Posable,
    private readonly clips: Record<string, Clip>,
    private readonly fade = FADE,
  ) {}

  get playing(): string {
    return this.current;
  }

  clip(name: string): Clip {
    const clip = this.clips[name];
    if (!clip) throw new Error(`There is no clip called ${name}`);
    return clip;
  }

  play(name: string, seconds: number, delta: number): void {
    if (name !== this.current) {
      this.from = this.shown;
      this.since = 0;
      this.current = name;
    }
    this.since += delta;
    const pose = withSteadyLights(poseAt(this.clip(name), seconds));
    if (this.since >= this.fade) this.from = null;
    this.shown = this.from ? mixPoses(this.from, pose, smooth(0, this.fade, this.since)) : pose;
    this.model.show(this.shown);
  }
}
