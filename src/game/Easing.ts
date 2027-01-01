import type { Snapshot } from '../render/WorldView';

const LASTS = 0.04;
const FARTHEST = 3;
const NOTHING_LEFT = 0.001;

interface Spot {
  x: number;
  z: number;
  height?: number;
}

type Gap = Required<Spot>;

function spotsOf({ places, chaser, pack, movers, bodies }: Snapshot): Map<string, Spot> {
  return new Map<string, Spot>([
    ...places.map((place, seat) => [`place ${seat}`, place] as const),
    ['chaser', chaser],
    ...pack.map((dog, index) => [`dog ${index}`, dog] as const),
    ...movers.map((mover) => [`mover ${mover.hazard}`, mover] as const),
    ...bodies.map((body) => [`body ${body.id}`, body] as const),
  ]);
}

export class Easing {
  private gaps = new Map<string, Gap>();

  note(shown: Snapshot, real: Snapshot): void {
    const wanted = spotsOf(real);
    this.gaps = new Map();
    for (const [name, spot] of spotsOf(shown)) {
      const target = wanted.get(name);
      if (!target) continue;
      const gap = { x: spot.x - target.x, z: spot.z - target.z, height: (spot.height ?? 0) - (target.height ?? 0) };
      const size = Math.abs(gap.x) + Math.abs(gap.z) + Math.abs(gap.height);
      if (size > NOTHING_LEFT && Math.hypot(gap.x, gap.z) < FARTHEST) this.gaps.set(name, gap);
    }
  }

  fade(seconds: number): void {
    const share = Math.exp(-seconds / LASTS);
    for (const [name, { x, z, height }] of this.gaps) {
      if (Math.abs(x) + Math.abs(z) + Math.abs(height) < NOTHING_LEFT) this.gaps.delete(name);
      else this.gaps.set(name, { x: x * share, z: z * share, height: height * share });
    }
  }

  ease(snapshot: Snapshot): Snapshot {
    if (this.gaps.size === 0) return snapshot;
    const move = <Body extends Spot>(name: string, body: Body): Body => {
      const gap = this.gaps.get(name);
      if (!gap) return body;
      const moved = { ...body, x: body.x + gap.x, z: body.z + gap.z };
      return body.height === undefined ? moved : { ...moved, height: body.height + gap.height };
    };
    return {
      ...snapshot,
      places: snapshot.places.map((place, seat) => move(`place ${seat}`, place)),
      chaser: move('chaser', snapshot.chaser),
      pack: snapshot.pack.map((dog, index) => move(`dog ${index}`, dog)),
      movers: snapshot.movers.map((mover) => move(`mover ${mover.hazard}`, mover)),
      bodies: snapshot.bodies.map((body) => move(`body ${body.id}`, body)),
    };
  }
}
