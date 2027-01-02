import { clamp } from '../sim/math';

const RECENT = 40;
const FIRST_LEAD = 150;
const LONGEST_LEAD = 500;
const SPARE = 30;
const PLENTY = 80;
const LONGEST_RISE = 120;
const SETTLES_IN = 500;
const SHORTENS_BY = 2;
const QUIET_AFTER = 600;

export class RaceClock {
  private readonly delays: number[] = [];
  private lead = FIRST_LEAD;
  private raisedAt = -Infinity;
  private heardAt: number;

  constructor(
    private readonly tickMs: number,
    private readonly now: () => number,
  ) {
    this.heardAt = now();
  }

  get isQuiet(): boolean {
    return this.now() - this.heardAt > QUIET_AFTER;
  }

  get leadMs(): number {
    return this.lead;
  }

  hear(closed: number, slack: number | null): void {
    this.heardAt = this.now();
    this.delays.push(this.heardAt - closed * this.tickMs);
    if (this.delays.length > RECENT) this.delays.shift();
    if (slack === null) return;
    if (slack < 0 && this.heardAt - this.raisedAt > SETTLES_IN) {
      this.lead = Math.min(LONGEST_LEAD, this.lead + clamp(SPARE - slack, 0, LONGEST_RISE));
      this.raisedAt = this.heardAt;
    } else if (slack > PLENTY) this.lead = Math.max(0, this.lead - SHORTENS_BY);
  }

  tickToPlay(): number {
    if (this.delays.length === 0) return 0;
    return (this.now() - Math.min(...this.delays) + this.lead) / this.tickMs;
  }
}
