import { type BufferGeometry, Color, Group, type Material, Mesh, Vector3 } from 'three';
import { TRINKET_KINDS, type Trinket, type TrinketKind } from './animation/trinkets';
import { TONES } from './tones';
import { fishAt } from './wardrobe/extras';
import { Sculpt } from './Sculpt';

const SHAPES: Record<TrinketKind, (sculpt: Sculpt) => void> = {
  skein(sculpt) {
    const light = new Color(0xffc27a);
    const dark = new Color(0xff6b3d);
    sculpt.blob([0, 0, 0], [0.085, 0.078, 0.085], 9, 6, { bone: 'root', glow: 0.35, shade: 0.4, color: ({ u, v }) => light.clone().lerp(dark, Math.round(u * 9 + v * 6) % 2) });
  },
  potato(sculpt) {
    sculpt.blob([0, 0, 0], [0.078, 0.058, 0.06], 8, 5, { bone: 'root', color: 0xe0ab62, shade: 0.6 });
    for (const [x, y, z] of [[0.03, 0.02, 0.052], [-0.035, -0.005, 0.054], [0.01, 0.048, -0.03]]) sculpt.blob([x, y, z], [0.009, 0.009, 0.007], 4, 2, { bone: 'root', color: TONES.wood });
  },
  moth(sculpt) {
    sculpt.blob([0, 0, 0], [0.012, 0.014, 0.05], 5, 3, { bone: 'root', color: 0xfff2c4 });
    for (const side of [-1, 1]) {
      const wing = (up: number, front: boolean) => (u: number, v: number): Vector3 => {
        const across = front === side > 0 ? v : 1 - v;
        const reach = across * 0.12;
        const deep = (u - 0.45) * (0.07 + across * 0.075);
        return new Vector3(side * reach * Math.cos(up), reach * Math.sin(up), deep + across * 0.015);
      };
      for (const front of [true, false]) sculpt.grid({ columns: 2, rows: 2, bone: 'root', glow: 0.12, shade: 0, color: ({ x }) => new Color(Math.abs(x) > 0.06 ? 0x5fe3c0 : 0xb79bff), at: wing(0.25, front), morphs: { flap: wing(1.15, front) } });
    }
  },
  puff(sculpt) {
    sculpt.grid({
      columns: 7,
      rows: 5,
      bone: 'root',
      color: TONES.white,
      glow: 0.2,
      shade: 0.3,
      at: (u, v) => {
        const turn = u * Math.PI * 2;
        const rise = (v - 0.5) * Math.PI;
        const ring = v === 0 || v === 1 ? 0 : Math.cos(rise);
        const lobe = 0.62 * (1 + ((Math.round(u * 7) % 7) % 2) * 0.16);
        return new Vector3(Math.cos(turn) * ring * lobe, Math.sin(rise) * 0.6, Math.sin(turn) * ring * lobe);
      },
    });
  },
  fish(sculpt) {
    fishAt(sculpt, 'root', [0, 0, 0], 0, 1.05, 0x6fa3d8);
    for (const side of [-1, 1]) sculpt.blob([0.012, -0.125, side * 0.034], [0.014, 0.014, 0.008], 5, 2, { bone: 'root', color: 0x140a1c });
  },
  note(sculpt) {
    sculpt.blob([0, 0, 0], [0.062, 0.05, 0.03], 7, 4, { bone: 'root', color: TONES.paleGold, glow: 0.35 });
    sculpt.box([0.05, 0.105, 0], [0.022, 0.21, 0.022], { bone: 'root', color: TONES.paleGold, glow: 0.35 });
    sculpt.box([0.09, 0.19, 0], [0.09, 0.045, 0.022], { bone: 'root', color: TONES.paleGold, glow: 0.35 });
  },
  shout(sculpt) {
    const bright = new Color(TONES.paleGold);
    const edge = new Color(0x5a2036);
    sculpt.grid({
      columns: 8,
      rows: 3,
      bone: 'root',
      glow: 0.4,
      shade: 0,
      color: ({ v }) => (v < 0.01 || v > 0.99 ? edge.clone() : bright.clone()),
      at: (u, v) => {
        const turn = (0.5 - u) * 1.5;
        const thick = 0.26 * Math.cos(turn * 1.7);
        const reach = 1 + (0.5 - v) * thick;
        return new Vector3(Math.sin(turn) * reach, (v - 0.5) * thick * -0.5, Math.cos(turn) * reach);
      },
    });
  },
  splash(sculpt) {
    const light = new Color(0xeafcff);
    const deep = new Color(0x2f9fd0);
    sculpt.grid({
      columns: 12,
      rows: 7,
      bone: 'root',
      glow: 0.08,
      shade: 0.3,
      color: ({ y, u }) => deep.clone().lerp(light, Math.min(1, Math.max(0, 0.35 - y * 3.2 + (Math.round(u * 12) % 2) * 0.35))),
      at: (u, v) => {
        const turn = u * Math.PI * 2;
        const rise = (v - 0.5) * Math.PI;
        const ring = v === 0 || v === 1 ? 0 : Math.cos(rise);
        const lobe = 1 + (Math.round(u * 12) % 2) * 0.3 * (1 - v);
        return new Vector3(Math.cos(turn) * ring * 0.38 * lobe, Math.sin(rise) * 0.2, Math.sin(turn) * ring * 0.38 * lobe);
      },
    });
  },
};

export class TrinketModels {
  readonly group = new Group();
  private readonly geometries = new Map<TrinketKind, BufferGeometry>();
  private readonly pool: Record<TrinketKind, Mesh[]> = { skein: [], potato: [], moth: [], splash: [], puff: [], fish: [], note: [], shout: [] };

  constructor(private readonly material: Material) {}

  show(trinkets: readonly Trinket[]): void {
    for (const kind of TRINKET_KINDS) {
      const wanted = trinkets.filter((trinket) => trinket.kind === kind && trinket.size > 0.01);
      const pool = this.pool[kind];
      while (pool.length < wanted.length) pool.push(this.add(kind));
      pool.forEach((mesh, index) => {
        const trinket = wanted[index];
        mesh.visible = trinket !== undefined;
        if (!trinket) return;
        mesh.position.set(...trinket.at);
        mesh.rotation.set(...trinket.turn);
        mesh.scale.set(trinket.size, trinket.size * (trinket.tall ?? 1), trinket.size);
        if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[0] = trinket.flap ?? 0;
      });
    }
  }

  dispose(): void {
    for (const geometry of this.geometries.values()) geometry.dispose();
    this.group.removeFromParent();
  }

  private add(kind: TrinketKind): Mesh {
    const mesh = new Mesh(this.geometry(kind), this.material);
    mesh.castShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  private geometry(kind: TrinketKind): BufferGeometry {
    const known = this.geometries.get(kind);
    if (known) return known;
    const sculpt = new Sculpt();
    SHAPES[kind](sculpt);
    const geometry = sculpt.build(['root'], ['flap']);
    this.geometries.set(kind, geometry);
    return geometry;
  }
}
