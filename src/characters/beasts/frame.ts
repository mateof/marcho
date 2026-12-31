import type { BoneSpec, Point } from '../rig';

export const BEAST_MORPHS = ['blink', 'wide', 'lookX', 'lookY', 'browUp', 'browAngry', 'browSad', 'browSkew', 'tongue', 'cloth', 'meal', 'glasses', 'gone'] as const;
export const LEGS = ['legFL', 'legFR', 'legBL', 'legBR'] as const;

export interface Frame {
  body: Point;
  neck: Point;
  jaw: Point;
  ears: Point;
  tail: Point;
  leg: { x: number; y: number; front: number; back: number };
}

export const beastBones = ({ body, neck, jaw, ears, tail, leg }: Frame): readonly BoneSpec[] => [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'ground', parent: null, at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: body },
  { name: 'head', parent: 'body', at: neck },
  { name: 'jaw', parent: 'head', at: jaw },
  { name: 'ears', parent: 'head', at: ears },
  { name: 'tail', parent: 'body', at: tail },
  { name: 'legFL', parent: 'body', at: [leg.x, leg.y, leg.front] },
  { name: 'legFR', parent: 'body', at: [-leg.x, leg.y, leg.front] },
  { name: 'legBL', parent: 'body', at: [leg.x, leg.y, leg.back] },
  { name: 'legBR', parent: 'body', at: [-leg.x, leg.y, leg.back] },
];

export function resized(frame: Frame, size: number): Frame {
  const by = ([x, y, z]: Point): Point => [x * size, y * size, z * size];
  const { leg } = frame;
  return { body: by(frame.body), neck: by(frame.neck), jaw: by(frame.jaw), ears: by(frame.ears), tail: by(frame.tail), leg: { x: leg.x * size, y: leg.y * size, front: leg.front * size, back: leg.back * size } };
}
