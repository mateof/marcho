import type { SimEvent } from '../sim/types';

const SAME_WITHIN = 30;

interface Sound {
  what: string;
  tick: number;
}

function take(sounds: Sound[], what: string, tick: number): Sound | null {
  const found = sounds.findIndex((sound) => sound.what === what && Math.abs(sound.tick - tick) <= SAME_WITHIN);
  return found < 0 ? null : sounds.splice(found, 1)[0];
}

export function isForetold(event: SimEvent, own: number): boolean {
  if (event.type === 'go') return true;
  return 'player' in event && event.player === own && !('by' in event) && event.type !== 'finish';
}

export class Heard {
  private readonly heard: Sound[] = [];
  private toRepeat: Sound[] = [];

  rewind(): void {
    this.toRepeat = [...this.heard];
  }

  isNewlyForetold(event: SimEvent, tick: number): boolean {
    const what = JSON.stringify(event);
    const repeated = take(this.toRepeat, what, tick);
    if (repeated) repeated.tick = tick;
    else this.heard.push({ what, tick });
    return !repeated;
  }

  isNewlyConfirmed(event: SimEvent, tick: number): boolean {
    return take(this.heard, JSON.stringify(event), tick) === null;
  }

  forget(tick: number): void {
    const kept = this.heard.filter((sound) => sound.tick >= tick - SAME_WITHIN);
    this.heard.splice(0, this.heard.length, ...kept);
  }
}
