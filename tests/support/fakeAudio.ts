import { vi } from 'vitest';

export class FakeParam {
  wanted = 0;

  setTargetAtTime(value: number): void {
    this.wanted = value;
  }

  setValueAtTime(): void {}

  exponentialRampToValueAtTime(): void {}

  linearRampToValueAtTime(): void {}
}

export class FakeAudioContext {
  static startsAs = 'running';
  static refusesToStart = false;
  static created: FakeAudioContext[] = [];
  state = FakeAudioContext.startsAs;
  currentTime = 0;
  sampleRate = 100;
  destination = {};
  notes = 0;
  cut = 0;

  constructor() {
    FakeAudioContext.created.push(this);
  }

  createBuffer(): object {
    return { getChannelData: () => new Float32Array(4) };
  }

  async resume(): Promise<void> {
    if (FakeAudioContext.refusesToStart) return new Promise(() => {});
    this.state = 'running';
  }

  async suspend(): Promise<void> {
    this.state = 'suspended';
  }
}

class FakeNode {
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly pan = new FakeParam();
  readonly Q = new FakeParam();

  constructor(private readonly context: FakeAudioContext) {}

  connect<T>(next: T): T {
    return next;
  }

  start(): void {
    this.context.notes += 1;
  }

  stop(at?: number): void {
    if (at === undefined) this.context.cut += 1;
  }

  disconnect(): void {}
}

export function installFakeAudio(): void {
  FakeAudioContext.created = [];
  FakeAudioContext.startsAs = 'running';
  FakeAudioContext.refusesToStart = false;
  vi.stubGlobal('AudioContext', FakeAudioContext);
  for (const name of [
    'AudioBufferSourceNode',
    'BiquadFilterNode',
    'DynamicsCompressorNode',
    'GainNode',
    'OscillatorNode',
    'StereoPannerNode',
    'WaveShaperNode',
  ]) {
    vi.stubGlobal(name, FakeNode);
  }
}
