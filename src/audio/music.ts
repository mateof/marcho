export type Mood = 'silent' | 'menu' | 'race' | 'chase' | 'final';

export type Part = 'lead' | 'bass' | 'drum' | 'shaker' | 'chase' | 'bells';

export interface Note {
  part: Part;
  pitch: number;
  steps: number;
  volume: number;
}

export const STEPS_IN_BAR = 6;
const STEPS_A_SECOND: Record<Mood, number> = { silent: 5, menu: 4.6, race: 5.9, chase: 6.7, final: 7.1 };

const SEMITONES: Record<string, number> = { d: -2, e: 0, g: 3, a: 5, b: 7 };
const TONIC = 329.63;

const LEAD = [
  'e.g a.g', 'e.d e--', 'g.a b.a', 'g.e d--',
  'e.g a.b', 'd^.b a.g', 'a.g e.d', 'e--.b.',
  'b.d^ e^.d^', 'b.a b--', 'a.b d^.b', 'a.g a--',
  'g.a b.d^', 'e^.b a.g', 'a.g e.d', 'e--...',
].map(readBar);

const BASS = ['e', 'e', 'g', 'd', 'e', 'g', 'a', 'e', 'e', 'g', 'a', 'd', 'g', 'e', 'a', 'e'];

interface Sung {
  pitch: number;
  steps: number;
}

function readBar(text: string): (Sung | null)[] {
  const bar: (Sung | null)[] = [];
  let last: Sung | null = null;
  for (const [mark] of text.replaceAll(' ', '').matchAll(/[a-g]\^?|\.|-/g)) {
    if (mark === '.') bar.push(null);
    else if (mark === '-') {
      if (last) last.steps++;
      bar.push(null);
    } else {
      last = { pitch: frequencyOf(mark[0], mark.endsWith('^') ? 1 : 0), steps: 1 };
      bar.push(last);
    }
  }
  return bar;
}

function frequencyOf(name: string, octave: number): number {
  return TONIC * 2 ** (SEMITONES[name] / 12 + octave);
}

const ACCENTS = [1, 0.35, 0.6, 0.85, 0.35, 0.6];

export const BARS = LEAD.length;

export function stepSeconds(mood: Mood): number {
  return 1 / STEPS_A_SECOND[mood];
}

export function notesAt(step: number, mood: Mood): Note[] {
  if (mood === 'silent') return [];
  const bar = Math.floor(step / STEPS_IN_BAR) % BARS;
  const beat = step % STEPS_IN_BAR;
  const notes: Note[] = [];
  const sung = LEAD[bar][beat];
  if (sung) notes.push({ part: 'lead', pitch: sung.pitch, steps: sung.steps + 0.8, volume: mood === 'menu' ? 0.7 : 1 });
  const root = frequencyOf(BASS[bar], -2);
  if (beat === 0 || beat === 3) notes.push({ part: 'bass', pitch: beat === 0 ? root : root * 1.5, steps: 2.4, volume: 1 });
  if (mood === 'menu') return notes;
  notes.push({ part: 'shaker', pitch: 0, steps: 0.6, volume: ACCENTS[beat] });
  if (beat === 0 || beat === 3 || (bar % 4 === 3 && beat === 5)) notes.push({ part: 'drum', pitch: beat === 0 ? 88 : 132, steps: 1, volume: ACCENTS[beat] });
  if (mood === 'chase') notes.push({ part: 'chase', pitch: root * (beat % 2 ? 2 : 2.119), steps: 0.7, volume: 1 });
  if (mood === 'final' && beat % 3 === 0) notes.push({ part: 'bells', pitch: root * (beat === 0 ? 8 : 12), steps: 2, volume: 1 });
  return notes;
}
