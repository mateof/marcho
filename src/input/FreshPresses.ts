const PRESS_KEYS = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown']);

export class FreshPresses {
  private readonly fresh = new Set<string>();

  forget(): void {
    this.fresh.clear();
  }

  isStale(event: KeyboardEvent, tooSoon: boolean): boolean {
    if (!PRESS_KEYS.has(event.code)) return false;
    if (event.type === 'keyup') return !this.fresh.delete(event.code);
    if (!event.repeat && !tooSoon) this.fresh.add(event.code);
    return !this.fresh.has(event.code);
  }
}
