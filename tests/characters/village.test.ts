import { Box3, type InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Animator, poseAt } from '../../src/characters/animation/Animator';
import { folkTrinketsAt } from '../../src/characters/animation/folkTrinkets';
import type { Pose } from '../../src/characters/animation/pose';
import { CAST, createFlock, familyOf, lookOf, ROLE_IDS, type Role, type RoleId } from '../../src/characters/cast';
import { boneMatrices as flockMatrices, rigidPieces } from '../../src/characters/Flock';
import { NEIGHBOUR_BONES } from '../../src/characters/rig';
import type { Sculpt } from '../../src/characters/Sculpt';
import { boneMatrices, crossings, posed, type PosedPiece } from './crossings';

const CORRIDOR = 2.6;
const PLAYER_WITH_HAT = 1.7;
const JUMP = 1;
const INSTANTS = Array.from({ length: 10 }, (_, index) => index / 10);

const roleOf = (id: RoleId): Role => CAST[id];

function withFaces(sculpt: Sculpt, faces: Pose['faces']): Sculpt {
  const moved = [...sculpt.data.positions];
  for (const [name, share] of Object.entries(faces)) for (const [index, delta] of sculpt.data.morphs.get(name) ?? []) delta.forEach((value, axis) => {
    moved[index * 3 + axis] += value * share;
  });
  return { ...sculpt, data: { ...sculpt.data, positions: moved } } as Sculpt;
}

function at(id: RoleId, clip: string, share: number): PosedPiece & { sculpt: Sculpt } {
  const role = roleOf(id);
  const pose = poseAt(role.clips[clip], role.clips[clip].seconds * share);
  const sculpt = withFaces(role.sculpt(), pose.faces);
  return { ...posed(sculpt, flockMatrices(role.bones, pose)), sculpt };
}

const part = ({ points, triangles, sculpt }: ReturnType<typeof at>, wanted: (bone: string) => boolean): PosedPiece => ({
  points,
  triangles: triangles.filter((corners) => corners.every((index) => sculpt.data.skins[index].every(([bone, weight]) => weight === 0 || wanted(bone)))),
});

const boxOf = ({ points, triangles }: PosedPiece): Box3 => {
  const box = new Box3();
  for (const [a, b, c] of triangles) {
    if (points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a])).length() > 1e-6) for (const index of [a, b, c]) box.expandByPoint(points[index]);
  }
  return box;
};

const momentsOf = (id: RoleId): { clip: string; share: number }[] => Object.keys(roleOf(id).clips).flatMap((clip) => INSTANTS.map((share) => ({ clip, share })));
const NEIGHBOURS_WITH_ARMS = ROLE_IDS.filter((id) => roleOf(id).bones === NEIGHBOUR_BONES || id === 'evaristo');
const NEW_ARRIVALS = ROLE_IDS.filter((id) => ['neighbour', 'beast', 'creature', 'flock'].includes(roleOf(id).family) && !['herminia', 'quico', 'polbo'].includes(id));

describe('village folk', () => {
  it.each(NEW_ARRIVALS)('%s rests, warns and acts', (id) => {
    const clips = Object.keys(roleOf(id).clips);
    const warning = id === 'avelino' ? 'stop' : 'warning';
    expect(clips).toContain('idle');
    expect(clips).toContain(warning);
    expect(clips.length).toBeGreaterThanOrEqual(3);
  });

  it.each(familyOf('beast'))('%s can run, bite the trousers, give up and be beaten', (id) => {
    expect(Object.keys(roleOf(id).clips)).toEqual(expect.arrayContaining(['run', 'bite', 'giveUp', id === 'xabaril' ? 'unravel' : 'eat']));
  });

  it.each(NEIGHBOURS_WITH_ARMS)('%s never puts a hand through the head', (id) => {
    for (const { clip, share } of momentsOf(id)) {
      const body = at(id, clip, share);
      const hands = part(body, (bone) => bone.startsWith('foreArm') || bone === 'held');
      expect(crossings(hands, part(body, (bone) => bone === 'head')), `${clip} ${share}`).toBe(0);
    }
  });

  it.each(familyOf('beast'))('%s keeps its paws out of its head', (id) => {
    for (const { clip, share } of momentsOf(id).filter((moment) => moment.clip !== 'unravel')) {
      const body = at(id, clip, share);
      const legs = part(body, (bone) => bone.startsWith('leg'));
      const paws = { ...legs, triangles: legs.triangles.filter((corners) => corners.every((index) => body.sculpt.data.positions[index * 3 + 1] < 0.25)) };
      expect(crossings(paws, part(body, (bone) => bone === 'head' || bone === 'jaw')), `${clip} ${share}`).toBe(0);
    }
  });

  it.each(NEW_ARRIVALS.filter((id) => !['navallas', 'berberechos'].includes(id)))('%s stays on the ground', (id) => {
    for (const { clip, share } of momentsOf(id)) expect(boxOf(at(id, clip, share)).min.y, `${clip} ${share}`).toBeGreaterThan(-0.09);
  });

  it('lets a player with a hat walk under the standing spider crab and stops them when it sits', () => {
    const under = (clip: string): Box3 => boxOf(part(at('centola', clip, 0.3), (bone) => bone === 'root'));
    expect(under('idle').min.y).toBeGreaterThan(PLAYER_WITH_HAT);
    expect(under('sit').min.y).toBeLessThan(0.3);
  });

  it('fills the corridor with the legs of the spider crab', () => {
    const { min, max } = boxOf(at('centola', 'sit', 0));
    expect(max.x - min.x).toBeGreaterThan(CORRIDOR * 0.8);
    expect(max.x - min.x).toBeLessThan(CORRIDOR);
  });

  it.each([
    ['remedios', 'peel', 0.6, 2.2],
    ['fuco', 'taut', 0.5, 2.4],
  ] as const)('%s crosses the corridor at a height that can be jumped', (id, clip, share, reach) => {
    const across = { ...at(id, clip, share) };
    const ahead = { ...across, triangles: part(across, (bone) => bone === 'stand').triangles.filter((corners) => corners.every((index) => across.points[index].z > 0.6 && across.points[index].z < 2.3)) };
    const box = boxOf(ahead);
    expect(boxOf(across).max.z).toBeGreaterThan(reach);
    expect(box.max.y).toBeLessThan(JUMP);
    expect(box.min.y).toBeGreaterThan(0.2);
  });

  it.each(['moncho', 'pintor'] as const)('%s carries the ladder low enough to jump and high enough to notice', (id) => {
    const ladder = (clip: string): Box3 => {
      const body = at(id, clip, 0);
      return boxOf({ ...body, triangles: body.triangles.filter((corners) => corners.every((index) => Math.abs(body.points[index].z) > 0.5)) });
    };
    expect(ladder('turnLow').max.y).toBeLessThan(JUMP * 0.75);
    expect(ladder('turnHigh').max.y).toBeGreaterThan(JUMP);
    expect(ladder('turnLow').max.z - ladder('turnLow').min.z).toBeLessThan(CORRIDOR);
  });

  it('leaves room for the van between the walls', () => {
    for (const { clip, share } of momentsOf('chelo')) {
      const { min, max } = boxOf(at('chelo', clip, share));
      expect(max.x - min.x).toBeLessThan(CORRIDOR * 0.8);
    }
  });

  it('leaves only the float when the boar unravels', () => {
    const { min, max } = boxOf(at('xabaril', 'unravel', 1));
    expect(max.y).toBeLessThan(0.3);
    expect(max.x - min.x).toBeGreaterThan(0.7);
    expect(folkTrinketsAt('xabaril', 'unravel', 0.8).filter(({ kind }) => kind === 'skein').length).toBeGreaterThan(4);
  });

  it.each([['cans', 'shout'], ['faisca', 'shout'], ['roque', 'shout'], ['chelo', 'shout'], ['evaristo', 'shout'], ['necoras', 'shout'], ['farol', 'shout'], ['saba', 'shout'], ['arqueologa', 'shout'], ['polbo', 'puff'], ['guerreiro', 'puff'], ['muino', 'puff'], ['sebesaurio', 'puff'], ['guia', 'shout'], ['tuna', 'note']] as const)('%s warns with a mark that can be seen without sound and is gone while idle', (id, kind) => {
    const { warning } = roleOf(id).clips;
    const marked = INSTANTS.filter((share) => folkTrinketsAt(id, 'warning', share * warning.seconds).some((trinket) => trinket.kind === kind && trinket.size > 0.05));
    expect(marked.length).toBeGreaterThanOrEqual(INSTANTS.length / 2);
    expect(folkTrinketsAt(id, 'idle', 0.4)).toEqual([]);
  });

  it.each(['peliqueiro', 'chelo', 'necoras', 'onda', 'refacho', 'moa', 'xabaril', 'evaristo', 'guerreiro', 'boladenadal', 'sebesaurio', 'cans', 'faisca', 'roque', 'guia', 'tuna', 'pandeireta', 'guitarra'] as const)('%s turns around its own middle because the maze moves it', (id) => {
    const { min, max } = boxOf(at(id, 'idle', 0));
    expect(Math.abs(min.x + max.x) / 2).toBeLessThan(0.2);
    expect(Math.abs(min.z + max.z) / 2).toBeLessThan(0.25);
    expect(Math.abs(min.y)).toBeLessThan(0.09);
  });

  it('draws the low beam where a jump clears it and the second one where it does not', () => {
    const beams = (clip: string): Box3 => {
      const body = at('lector', clip, 0);
      return boxOf({ ...body, triangles: body.triangles.filter((corners) => corners.some((index) => body.points[index].z < 0.6) && corners.some((index) => body.points[index].z > 1.8)) });
    };
    expect(beams('low').max.y).toBeLessThan(0.45);
    expect(beams('double').max.y).toBeGreaterThan(0.9);
    expect(beams('idle').isEmpty()).toBe(true);
  });

  it('raises a wave as wide as the corridor that fits between the walls', () => {
    const { min, max } = boxOf(at('onda', 'run', 0));
    expect(max.x - min.x).toBeGreaterThan(CORRIDOR * 0.9);
    expect(max.x - min.x).toBeLessThanOrEqual(CORRIDOR * 1.04);
    expect(boxOf(at('onda', 'idle', 0)).max.y).toBeLessThan(max.y * 0.5);
  });

  it('chooses the model of each look and goes round when there are more looks than models', () => {
    expect([0, 1].map((look) => lookOf('herminia', look))).toEqual(['herminia', 'avelino']);
    expect([0, 1, 2, 3].map((look) => lookOf('cans', look))).toEqual(['cans', 'faisca', 'roque', 'cans']);
    expect(lookOf('polbo', 1)).toBe('polbo');
  });

  it('hides the barnacles before the wave and buries the razor clams while they rest', () => {
    const height = (id: RoleId, clip: string): number => boxOf(at(id, clip, 0.5)).max.y;
    expect(height('percebes', 'hide')).toBeLessThan(height('percebes', 'idle') * 0.4);
    expect(height('navallas', 'idle')).toBeLessThan(0.05);
    expect(height('navallas', 'out')).toBeGreaterThan(0.7);
  });
});

describe('neighbours of Redes', () => {
  const topOf = (id: RoleId, clip: string, share: number): number => boxOf(at(id, clip, share)).max.y;
  const spread = (id: RoleId, clip: string, share: number): number => {
    const { min, max } = boxOf(at(id, clip, share));
    return max.z - min.z;
  };

  it('floods the ground and pours down the wall before the tide comes', () => {
    expect(spread('marea', 'warning', 0.9)).toBeGreaterThan(spread('marea', 'idle', 0) * 1.4);
    expect(topOf('marea', 'warning', 0.9)).toBeGreaterThan(topOf('marea', 'idle', 0) * 1.4);
  });

  it('swells the bubbles of the wet paint before they burst', () => {
    expect(topOf('charcos', 'warning', 0.9)).toBeGreaterThan(topOf('charcos', 'idle', 0) * 2);
    expect(topOf('charcos', 'burst', 0.5)).toBeGreaterThan(topOf('charcos', 'warning', 0.9) * 2);
  });

  it('lets don Evaristo enjoy the bun instead of falling apart like the boar', () => {
    const { clips } = roleOf('evaristo');
    expect(Object.keys(clips)).toEqual(expect.arrayContaining(['idle', 'warning', 'run', 'giveUp', 'eat']));
    expect(Object.keys(clips)).not.toContain('unravel');
    expect(clips.eat.at(0.5).faces.prop).toBe(1);
    expect(clips.run.at(0.2).faces.prop).toBe(0);
  });

  it('opens the suitcase of don Evaristo while he warns', () => {
    const opening = (share: number): number => poseAt(roleOf('evaristo').clips.warning, share * roleOf('evaristo').clips.warning.seconds).bones.lid.angleTo(poseAt(roleOf('evaristo').clips.idle, 0).bones.lid);
    expect(opening(0)).toBeCloseTo(0);
    expect(opening(0.9)).toBeGreaterThan(1.5);
  });
});

describe('neighbours of A Coruña', () => {
  const poolOf = (clip: string, share: number): Box3 => {
    const body = at('farol', clip, share);
    return boxOf({ ...body, triangles: body.triangles.filter((corners) => corners.every((index) => body.points[index].y < 0.1)) });
  };
  const lightAt = (clip: string, seconds: number): number => poseAt(roleOf('farol').clips[clip], seconds).faces.light;

  it('opens the light of the lamp in three tenths of a second, once and without flickering', () => {
    for (const clip of ['idle', 'warning']) for (const share of INSTANTS) expect(lightAt(clip, share * roleOf('farol').clips[clip].seconds), clip).toBe(0);
    const shares = Array.from({ length: 73 }, (_, tick) => lightAt('watching', tick / 60));
    expect(shares[0]).toBe(0);
    shares.forEach((share, tick) => expect(share).toBeGreaterThanOrEqual(shares[Math.max(0, tick - 1)]));
    expect(shares[9]).toBeGreaterThan(0.4);
    expect(shares.slice(18).every((share) => share === 1)).toBe(true);
    expect(roleOf('farol').clips.watching.loops).toBe(false);
  });

  it('fills the corridor with the light of the lamp and never the walls', () => {
    const { min, max } = poolOf('watching', 0.6);
    expect(max.x - min.x).toBeGreaterThan(CORRIDOR * 0.85);
    expect(max.x - min.x).toBeLessThan(CORRIDOR);
  });

  it('lifts the papers of every little lamp before the gust comes, and always the way it blows', () => {
    const furthest = (clip: string, share: number): number => boxOf(part(at('vento', clip, share), (bone) => bone === 'bill' || bone === 'ticket')).max.z;
    expect(furthest('warning', 0.9)).toBeGreaterThan(furthest('idle', 0) + 0.1);
    expect(furthest('blow', 0.5)).toBeGreaterThan(furthest('warning', 0.9));
  });

  it('blows a gust as wide as the corridor that fits between the walls and starts as an eddy', () => {
    for (const share of INSTANTS) {
      const { min, max } = boxOf(at('refacho', 'run', share));
      expect(max.x - min.x, `${share}`).toBeGreaterThan(CORRIDOR * 0.85);
      expect(max.x - min.x, `${share}`).toBeLessThanOrEqual(CORRIDOR * 1.04);
    }
    expect(boxOf(at('refacho', 'idle', 0)).max.y).toBeLessThan(boxOf(at('refacho', 'run', 0)).max.y * 0.65);
  });
});

describe('neighbours of Castros', () => {
  const topOf = (id: RoleId, clip: string, share: number, bones?: (bone: string) => boolean): number => {
    const body = at(id, clip, share);
    return boxOf(bones ? part(body, bones) : body).max.y;
  };
  const faceOf = (id: RoleId, clip: string, name: string, share: number): number => poseAt(roleOf(id).clips[clip], share * roleOf(id).clips[clip].seconds).faces[name];

  it('makes the grain jump out of the sacks before the millstone comes', () => {
    expect(topOf('muino', 'warning', 0.5)).toBeGreaterThan(topOf('muino', 'idle', 0) * 1.25);
    expect(topOf('muino', 'jump', 0.25)).toBeGreaterThan(topOf('muino', 'warning', 0.5));
  });

  it('rolls a millstone as wide as the corridor that fits between the walls and rests flattened', () => {
    for (const share of INSTANTS) {
      const { min, max } = boxOf(at('moa', 'run', share));
      expect(max.x - min.x, `${share}`).toBeGreaterThan(CORRIDOR * 0.85);
      expect(max.x - min.x, `${share}`).toBeLessThanOrEqual(CORRIDOR * 1.04);
      expect(max.y, `${share}`).toBeGreaterThan(JUMP);
    }
    expect(topOf('moa', 'idle', 0)).toBeLessThan(topOf('moa', 'run', 0) * 0.65);
  });

  it('swells the bellows of the blacksmith for seven tenths of a second before a blaze too tall to jump', () => {
    const { warning } = roleOf('ferreiro').clips;
    expect(warning.seconds).toBe(0.7);
    const swollen = [0, 0.25, 0.5, 0.9].map((share) => faceOf('ferreiro', 'warning', 'prop', share));
    expect(swollen).toEqual([...swollen].sort((one, other) => one - other));
    expect(swollen[3]).toBeGreaterThan(0.9);
    expect(topOf('ferreiro', 'flame', 0.5, (bone) => bone === 'stand')).toBeGreaterThan(JUMP * 1.5);
    expect(topOf('ferreiro', 'idle', 0, (bone) => bone === 'stand')).toBeLessThan(JUMP);
  });

  it('shows the eye of the archaeologist in the lens only while she looks', () => {
    for (const share of INSTANTS) {
      expect(faceOf('arqueologa', 'idle', 'prop', share)).toBe(0);
      expect(faceOf('arqueologa', 'warning', 'prop', share)).toBe(0);
      expect(faceOf('arqueologa', 'watching', 'prop', share)).toBe(1);
    }
  });

  it('wakes the stone warrior with the warning and sits him down with the chestnut', () => {
    expect(faceOf('guerreiro', 'idle', 'blink', 0.5)).toBe(1);
    expect(faceOf('guerreiro', 'warning', 'blink', 0.9)).toBe(0);
    expect(Object.keys(roleOf('guerreiro').clips)).not.toContain('unravel');
    expect(faceOf('guerreiro', 'eat', 'prop', 0.5)).toBe(1);
    expect(faceOf('guerreiro', 'run', 'prop', 0.5)).toBe(0);
    expect(topOf('guerreiro', 'eat', 0.5)).toBeLessThan(topOf('guerreiro', 'idle', 0) - 0.2);
  });
});

describe('neighbours of Vigo', () => {
  const stringsOf = (clip: string, share: number): Box3 => {
    const body = at('luces', clip, share);
    return boxOf({ ...body, triangles: part(body, (bone) => bone === 'root').triangles.filter((corners) => corners.every((index) => body.points[index].z > 0.35 && body.points[index].z < 2.1)) });
  };
  const faceOf = (clip: string, name: string, share: number): number => {
    const { clips } = roleOf('luces');
    return poseAt(clips[clip], share * clips[clip].seconds).faces[name] ?? 0;
  };

  it('leaves the lights on the ground while they rest, hangs the first string where a jump clears it and the second where it does not', () => {
    for (const clip of ['idle', 'warning']) expect(stringsOf(clip, 0.9).max.y, clip).toBeLessThan(0.2);
    expect(stringsOf('low', 0.5).min.y).toBeGreaterThan(0.2);
    expect(stringsOf('low', 0.5).max.y).toBeLessThan(0.5);
    expect(stringsOf('double', 0.5).max.y).toBeGreaterThan(0.9);
  });

  it('lights the bulbs little by little while they warn and never lets them flicker', () => {
    const shares = INSTANTS.map((share) => faceOf('warning', 'dots', share));
    expect(shares[0]).toBe(0);
    shares.forEach((share, index) => expect(share).toBeGreaterThanOrEqual(shares[Math.max(0, index - 1)]));
    for (const clip of ['low', 'double']) for (const share of INSTANTS) expect([faceOf(clip, 'dots', share), faceOf(clip, 'low', share)], clip).toEqual([1, 1]);
  });

  it('rolls a bauble that fills most of the corridor, fits between the walls and grows while it warns', () => {
    for (const share of INSTANTS) {
      const { min, max } = boxOf(at('boladenadal', 'run', share));
      expect(max.x - min.x, `${share}`).toBeGreaterThan(CORRIDOR * 0.75);
      expect(max.x - min.x, `${share}`).toBeLessThan(CORRIDOR);
    }
    const heights = [['idle', 0], ['warning', 0.5], ['run', 0]].map(([clip, share]) => boxOf(at('boladenadal', clip as string, share as number)).max.y);
    expect(heights).toEqual([...heights].sort((one, other) => one - other));
    expect(heights[0]).toBeLessThan(heights[2] * 0.55);
  });

  it('rings the bells before the bauble comes and not while they rest', () => {
    const ring = (clip: string, share: number): number => poseAt(roleOf('bola').clips[clip], share * roleOf('bola').clips[clip].seconds).faces.ring;
    for (const share of INSTANTS) expect(ring('idle', share)).toBe(0);
    expect(ring('warning', 0.5)).toBe(1);
    expect(ring('jingle', 0.5)).toBe(1);
  });

  it('leaves a small hedge in the shape of a sheep when the hedgeosaur is beaten', () => {
    const [standing, beaten] = [boxOf(at('sebesaurio', 'idle', 0)), boxOf(at('sebesaurio', 'eat', 1))];
    expect(beaten.max.y).toBeLessThan(standing.max.y * 0.6);
    expect(beaten.max.y).toBeGreaterThan(0.5);
    expect(roleOf('sebesaurio').clips.eat.loops).toBe(false);
  });
});

describe('neighbours of Santiago', () => {
  it('spouts over most of the corridor and keeps the water to itself until then', () => {
    const wide = (clip: string, share: number): number => {
      const { min, max } = boxOf(at('gargola', clip, share));
      return (max.x - min.x) * 1.25;
    };
    expect(wide('flame', 0.5)).toBeGreaterThan(CORRIDOR * 0.85);
    expect(wide('flame', 0.5)).toBeLessThanOrEqual(CORRIDOR * 1.06);
    const jet = (clip: string, share: number): number => poseAt(roleOf('gargola').clips[clip], share * roleOf('gargola').clips[clip].seconds).faces.jet;
    for (const clip of ['idle', 'warning', 'burp']) for (const share of INSTANTS) expect(jet(clip, share), clip).toBe(0);
  });

  it('opens the umbrellas no higher than a jump and leaves them closed on the ground while they rest', () => {
    const [resting, open] = [boxOf(at('paraugas', 'idle', 0.5)), boxOf(at('paraugas', 'out', 0.5))];
    expect(open.max.y).toBeLessThan(0.66);
    expect(open.max.x - open.min.x).toBeGreaterThan(0.6);
    expect(resting.max.y).toBeLessThan(0.3);
  });

  it('takes the whole tour down the corridor without touching the walls', () => {
    for (const share of INSTANTS) {
      const { min, max } = boxOf(at('guia', 'run', share));
      expect((max.x - min.x) * 1.2, `${share}`).toBeLessThan(CORRIDOR);
    }
  });

  it('gives each minstrel a face or an instrument of his own', () => {
    const shapes = (['tuna', 'pandeireta', 'guitarra'] as const).map((id) => roleOf(id).sculpt().data.positions.join());
    expect(new Set(shapes).size).toBe(3);
  });
});

describe('flock', () => {
  const material = new MeshBasicMaterial();

  it.each(familyOf('flock'))('%s can be drawn many times with one draw per bone', (id) => {
    const role = roleOf(id);
    const pieces = rigidPieces(role.sculpt(), role.bones, role.morphs);
    const triangles = [...pieces.values()].reduce((sum, piece) => sum + (piece.index?.count ?? 0) / 3, 0);
    expect(pieces.size).toBeLessThanOrEqual(5);
    expect(triangles).toBe(role.sculpt().triangles);
    const flock = createFlock(id, material, 40);
    expect(flock.group.children).toHaveLength(pieces.size);
    expect(flock.members).toHaveLength(40);
    flock.dispose();
  });

  it('refuses a creature whose skin is shared between bones', () => {
    const { bones, morphs, sculpt } = roleOf('maruxa');
    expect(() => rigidPieces(sculpt(), bones, morphs)).toThrow('single bone');
  });

  it('places and hides each member on its own', () => {
    const flock = createFlock('necoras', material, 2);
    const [first] = flock.members;
    const matrix = new Matrix4();
    const where = (index: number): Vector3 => {
      (flock.group.children[0] as InstancedMesh).getMatrixAt(index, matrix);
      return new Vector3().setFromMatrixPosition(matrix);
    };
    const size = (index: number): number => {
      (flock.group.children[0] as InstancedMesh).getMatrixAt(index, matrix);
      return matrix.getMaxScaleOnAxis();
    };
    first.place({ x: 3, z: -2 });
    new Animator(first, CAST.necoras.clips, 'idle').update(0.2);
    expect(where(0).x).toBeCloseTo(3, 0);
    expect(where(0).z).toBeCloseTo(-2, 0);
    expect([size(0) > 0.9, size(1)]).toEqual([true, 0]);
    first.hide();
    expect(size(0)).toBe(0);
    flock.dispose();
  });

  it('moves the instances like the skeleton does', () => {
    const { bones, clips } = roleOf('necoras');
    const pose = { ...clips.raise.at(0.2), shift: [0, 0, 0] as const, stretch: 1 };
    const [mine, theirs] = [flockMatrices(bones, pose), boneMatrices(bones, pose)];
    for (const { name } of bones) mine.get(name)?.elements.forEach((value, index) => expect(value).toBeCloseTo(theirs.get(name)?.elements[index] ?? Number.NaN));
  });
});

describe('neighbours of Corme', () => {
  const linenOf = (clip: string, share: number): Box3 => boxOf(part(at('saba', clip, share), (bone) => bone === 'linen'));
  const topOf = (clip: string, share: number): number => boxOf(at('nasas', clip, share)).max.y;

  it('holds the sheet above the hats until it falls', () => {
    for (const clip of ['idle', 'warning']) for (const share of INSTANTS) expect(linenOf(clip, share).min.y, `${clip} ${share}`).toBeGreaterThan(PLAYER_WITH_HAT * 0.9);
  });

  it('shuts the corridor with the sheet from wall to wall, and too high to jump', () => {
    for (const share of INSTANTS) {
      const { min, max } = linenOf('drop', share);
      expect(max.x - min.x).toBeGreaterThan(CORRIDOR * 0.75);
      expect(max.x - min.x).toBeLessThan(CORRIDOR);
      expect(min.y).toBeLessThan(0.15);
      expect(max.y).toBeGreaterThan(JUMP * 2);
    }
  });

  it('keeps the traps flat while they rest and opens them before they snap, always below a jump', () => {
    for (const share of INSTANTS) expect(topOf('idle', share)).toBeLessThan(0.35);
    expect(topOf('warning', 0.9)).toBeGreaterThan(topOf('idle', 0) * 1.4);
    for (const share of INSTANTS) expect(topOf('snap', share), String(share)).toBeLessThan(JUMP);
  });
});
