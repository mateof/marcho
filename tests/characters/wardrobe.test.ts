import { describe, expect, it } from 'vitest';
import { poseAt } from '../../src/characters/animation/Animator';
import { playerClips } from '../../src/characters/animation/playerClips';
import { sculptPerson } from '../../src/characters/CharacterModel';
import { SIDES, hand } from '../../src/characters/limbs';
import { PEOPLE, PERSON_IDS } from '../../src/characters/people';
import { BODY_BONES } from '../../src/characters/rig';
import { Sculpt } from '../../src/characters/Sculpt';
import { BODY_PIECES } from '../../src/characters/wardrobe/bodies';
import { EXTRA_PIECES } from '../../src/characters/wardrobe/extras';
import { HEAD_PIECES } from '../../src/characters/wardrobe/heads';
import { BODIES, EXTRAS, HEADS, SHOES, THREADS } from '../../src/characters/wardrobe/pieces';
import { boneMatrices, crossings, posed, type PosedPiece } from './crossings';
import { outfits } from './outfits';

const built = (shape: (sculpt: Sculpt) => void): Sculpt => {
  const sculpt = new Sculpt();
  shape(sculpt);
  return sculpt;
};

const SHARED = ['idle', 'run', 'jump', 'dizzy'] as const;
const OWN = ['cheer', 'gesture'] as const;
const INSTANTS = [0, 0.2, 0.4, 0.6, 0.8];
const LONG_CLIP_INSTANTS = Array.from({ length: 12 }, (_, index) => index / 12);
const moments = [
  ...SHARED.flatMap((name) => INSTANTS.map((share) => ({ who: PERSON_IDS[0], name, share }))),
  ...PERSON_IDS.flatMap((who) => OWN.flatMap((name) => LONG_CLIP_INSTANTS.map((share) => ({ who, name, share })))),
];
const everyFit = BODIES.flatMap((body) => EXTRAS.map((extra) => ({ body, extra })));

function matricesFor(body: (typeof BODIES)[number], { who, name, share }: (typeof moments)[number]): ReturnType<typeof boneMatrices> {
  const clip = playerClips(who, body)[name];
  return boneMatrices(BODY_BONES, poseAt(clip, clip.seconds * share));
}

const only = (sculpt: Sculpt, { points, triangles }: PosedPiece, wanted: (bone: string) => boolean): PosedPiece => ({
  points,
  triangles: triangles.filter((corners) => corners.every((index) => sculpt.data.skins[index].every(([bone]) => wanted(bone)))),
});

const carriedOnly = (body: (typeof BODIES)[number], extra: (typeof EXTRAS)[number]): Sculpt => built((sculpt) => EXTRA_PIECES[extra](sculpt, BODY_PIECES[body], false));

describe('interchangeable wardrobe', () => {
  it('offers every player all the combinations of the five pieces', () => {
    expect(outfits()).toHaveLength(HEADS.length * BODIES.length * EXTRAS.length * SHOES.length * THREADS.length);
    PERSON_IDS.forEach((id, first) => {
      for (const outfit of outfits().filter((_, index) => index % 61 === first)) expect(sculptPerson(id, outfit).triangles).toBeGreaterThan(1000);
    });
  });

  it.each(everyFit)('keeps $extra clear of every hat over the $body body', ({ body, extra }) => {
    const load = carriedOnly(body, extra);
    const hats = HEADS.map((head) => [head, built((sculpt) => HEAD_PIECES[head](sculpt, PEOPLE.maruxa.hair))] as const);
    for (const moment of moments) {
      const matrices = matricesFor(body, moment);
      const carried = posed(load, matrices);
      for (const [head, piece] of hats) {
        const hat = posed(piece, matrices);
        expect(crossings(carried, hat), `${head} ${moment.who} ${moment.name} ${moment.share}`).toBe(0);
      }
    }
  });

  it.each(everyFit)('keeps the hanging part of $extra clear of the head over the $body body', ({ body, extra }) => {
    const piece = carriedOnly(body, extra);
    const heads = PERSON_IDS.map((id) => [id, built((sculpt) => PEOPLE[id].head(sculpt))] as const);
    for (const moment of moments) {
      const matrices = matricesFor(body, moment);
      const carried = only(piece, posed(piece, matrices), (bone) => bone !== 'chest' && bone !== 'hips');
      for (const [id, shape] of heads) {
        const head = posed(shape, matrices);
        expect(crossings(carried, head), `${id} ${moment.who} ${moment.name} ${moment.share}`).toBe(0);
      }
    }
  });

  it.each(BODIES)('keeps the hands and what hangs from them out of the %s body', (body) => {
    for (const moment of moments) {
      const matrices = matricesFor(body, moment);
      const clothes = built((sculpt) => BODY_PIECES[body].build(sculpt, 0));
      const trunk = only(clothes, posed(clothes, matrices), (bone) => !bone.includes('Arm'));
      for (const side of SIDES) expect(crossings(posed(built((sculpt) => hand(sculpt, side, 0)), matrices), trunk), `hand ${moment.who} ${moment.name} ${moment.share}`).toBe(0);
      expect(crossings(posed(carriedOnly(body, 'lantern'), matrices), trunk), `lantern ${moment.who} ${moment.name} ${moment.share}`).toBe(0);
    }
  });

  it.each(everyFit.filter(({ extra }) => extra !== 'lantern'))('keeps $extra off the arms and the clothes of the $body body', ({ body, extra }) => {
    for (const moment of moments) {
      const matrices = matricesFor(body, moment);
      const piece = carriedOnly(body, extra);
      const load = only(piece, posed(piece, matrices), (bone) => bone === 'back');
      const clothes = posed(built((sculpt) => BODY_PIECES[body].build(sculpt, 0)), matrices);
      expect(crossings(load, clothes), `${moment.who} ${moment.name} ${moment.share}`).toBe(0);
    }
  });
});
