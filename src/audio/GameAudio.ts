import { type Mood, type Note, notesAt, stepSeconds } from './music';
import type { HissOptions, Instrument, ToneOptions } from './sounds';

const NOISE_SECONDS = 2;
const AHEAD_SECONDS = 0.18;
const CLEAN_LEVEL = 0.8;
const QUIET = 0.0008;

interface Graph {
  context: AudioContext;
  effects: GainNode;
  music: GainNode;
  noise: AudioBuffer;
}

function noiseBuffer(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function ceilingCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) {
    const level = i / 512 - 1;
    const over = Math.max(0, Math.abs(level) - CLEAN_LEVEL);
    curve[i] = Math.sign(level) * (Math.min(Math.abs(level), CLEAN_LEVEL) + over * 0.7);
  }
  return curve;
}

export function wakeSoundHardware(): void {
  navigator.mediaDevices?.enumerateDevices().catch((error: unknown) => console.warn('The sound hardware could not be woken early', error));
}

export class GameAudio implements Instrument {
  private graph: Graph | null = null;
  private effectsVolume = 0.8;
  private musicVolume = 0.5;
  private isMuted = false;
  private hasFailed = false;
  private isAway = false;
  private isAwake = true;
  private mood: Mood = 'silent';
  private step = 0;
  private nextAt = 0;

  unlock(): void {
    if (this.hasFailed) return;
    if (!this.graph) {
      try {
        this.graph = this.build();
      } catch (error) {
        this.hasFailed = true;
        console.warn('The sound could not start', error);
        return;
      }
      this.setLevels(this.effectsVolume, this.musicVolume, this.isMuted);
    }
    this.settle();
  }

  setAway(away: boolean): void {
    this.isAway = away;
    this.settle();
  }

  setLevels(effects: number, music: number, muted: boolean): void {
    this.effectsVolume = effects;
    this.musicVolume = music;
    this.isMuted = muted;
    if (!this.graph) return;
    const now = this.graph.context.currentTime;
    this.graph.effects.gain.setTargetAtTime(effects ** 1.5, now, 0.04);
    this.graph.music.gain.setTargetAtTime(music ** 1.5 * 0.7, now, 0.04);
    this.settle();
  }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    if (this.mood === 'silent' || this.mood === 'menu') this.step = 0;
    this.mood = mood;
  }

  update(): void {
    if (!this.graph || !this.isPlaying) return;
    const { currentTime } = this.graph.context;
    if (this.nextAt < currentTime) this.nextAt = currentTime + 0.02;
    const length = stepSeconds(this.mood);
    while (this.nextAt < currentTime + AHEAD_SECONDS) {
      for (const note of notesAt(this.step, this.mood)) this.playNote(note, this.nextAt - currentTime, length);
      this.nextAt += length;
      this.step++;
    }
  }

  tone(options: ToneOptions): void {
    this.playTone(options, 'effects');
  }

  hiss(options: HissOptions): void {
    this.playHiss(options, 'effects');
  }

  private playNote({ part, pitch, steps, volume }: Note, delay: number, stepLength: number): void {
    const length = steps * stepLength;
    const tone = (options: Pick<ToneOptions, 'volume'> & Partial<ToneOptions>): void =>
      this.playTone({ from: pitch, length, delay, ...options }, 'music');
    switch (part) {
      case 'lead':
        tone({ volume: volume * 0.17, type: 'triangle' });
        tone({ from: pitch * 2.004, volume: volume * 0.045, type: 'square' });
        break;
      case 'bass':
        tone({ volume: volume * 0.26, type: 'triangle' });
        break;
      case 'drum':
        tone({ to: pitch * 0.5, length: 0.16, volume: volume * 0.42, type: 'sine' });
        break;
      case 'shaker':
        this.playHiss({ from: 6200, to: 5200, length: 0.06, volume: volume * 0.12, q: 1.6, delay }, 'music');
        break;
      case 'chase':
        tone({ volume: volume * 0.09, type: 'sawtooth' });
        break;
      case 'bells':
        tone({ volume: volume * 0.06, type: 'sine' });
        break;
    }
  }

  private get isAudible(): boolean {
    return this.graph !== null && !this.isAway && !this.isMuted;
  }

  private get isPlaying(): boolean {
    return this.isAudible && this.graph?.context.state === 'running';
  }

  private settle(): void {
    if (!this.graph) return;
    const { context } = this.graph;
    if (this.isAudible) {
      if (this.isAwake && context.state === 'running') return;
      this.isAwake = true;
      context.resume().catch((error: unknown) => console.warn('The sound could not resume', error));
    } else if (this.isAwake) {
      this.isAwake = false;
      context.suspend().catch((error: unknown) => console.warn('The sound could not stop', error));
    }
  }

  private build(): Graph {
    const context = new AudioContext({ latencyHint: 'interactive' });
    const limiter = new DynamicsCompressorNode(context, { threshold: -14, ratio: 8, attack: 0.004, release: 0.16 });
    const ceiling = new WaveShaperNode(context, { curve: ceilingCurve() });
    limiter.connect(ceiling).connect(context.destination);
    const effects = new GainNode(context, { gain: 0 });
    const music = new GainNode(context, { gain: 0 });
    effects.connect(limiter);
    music.connect(limiter);
    return { context, effects, music, noise: noiseBuffer(context) };
  }

  private playTone({ from, to = from, length, volume, type = 'triangle', delay = 0, pan = 0, until }: ToneOptions, bus: 'effects' | 'music'): void {
    if (!this.graph || !this.isPlaying || volume <= QUIET) return;
    const { context } = this.graph;
    const start = context.currentTime + Math.max(0, delay);
    const oscillator = new OscillatorNode(context, { type, frequency: from });
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(QUIET, start + length);
    this.send(oscillator.connect(gain), pan, bus);
    oscillator.onended = () => gain.disconnect();
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
    until?.addEventListener('abort', () => oscillator.stop(), { once: true });
  }

  private playHiss({ from, to, length, volume, q = 0.9, type = 'bandpass', delay = 0, pan = 0 }: HissOptions, bus: 'effects' | 'music'): void {
    if (!this.graph || !this.isPlaying || volume <= QUIET) return;
    const { context, noise } = this.graph;
    const start = context.currentTime + Math.max(0, delay);
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: length > NOISE_SECONDS / 2 });
    const filter = new BiquadFilterNode(context, { type, frequency: from, Q: q });
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + length);
    const gain = new GainNode(context, { gain: volume });
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(QUIET, start + length);
    source.connect(filter);
    this.send(filter.connect(gain), pan, bus);
    source.onended = () => gain.disconnect();
    source.start(start, Math.random(), length + 0.05);
  }

  private send(sound: AudioNode, pan: number, bus: 'effects' | 'music'): void {
    if (!this.graph) return;
    const target = this.graph[bus];
    if (pan === 0) sound.connect(target);
    else sound.connect(new StereoPannerNode(this.graph.context, { pan })).connect(target);
  }
}
