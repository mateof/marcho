import type { CharacterModel } from '../CharacterModel';
import { smooth } from '../math';
import { type Clip, mixPoses, type Pose } from './pose';

export function poseAt(clip: Clip, seconds: number): Pose {
  return clip.at(clip.loops ? seconds % clip.seconds : Math.min(seconds, clip.seconds));
}

export class Animator<Name extends string> {
  private current: Name;
  private seconds = 0;
  private from: Pose | null = null;
  private fade = 0;

  constructor(
    private readonly model: CharacterModel,
    private readonly clips: Record<Name, Clip>,
    first: Name,
  ) {
    this.current = first;
    this.show();
  }

  get playing(): Name {
    return this.current;
  }

  get time(): number {
    return this.seconds;
  }

  get finished(): boolean {
    const clip = this.clips[this.current];
    return !clip.loops && this.seconds >= clip.seconds;
  }

  play(name: Name, fade = 0.12): void {
    if (name === this.current && !this.finished) return;
    this.from = this.pose();
    this.fade = fade;
    this.current = name;
    this.seconds = 0;
  }

  update(delta: number): void {
    this.seconds += delta;
    if (this.seconds >= this.fade) this.from = null;
    this.show();
  }

  pose(): Pose {
    const pose = poseAt(this.clips[this.current], this.seconds);
    return this.from ? mixPoses(this.from, pose, smooth(0, this.fade, this.seconds)) : pose;
  }

  private show(): void {
    this.model.show(this.pose());
  }
}
