export interface ToneOptions {
  from: number;
  to?: number;
  length: number;
  volume: number;
  type?: OscillatorType;
  delay?: number;
  pan?: number;
  until?: AbortSignal;
}

export interface HissOptions {
  from: number;
  to: number;
  length: number;
  volume: number;
  q?: number;
  type?: BiquadFilterType;
  delay?: number;
  pan?: number;
}

export interface Instrument {
  tone(options: ToneOptions): void;
  hiss(options: HissOptions): void;
}
