import { FaceSculptor, type FaceSpec } from '../face';
import { dressedArm, leg, SIDES, torso } from '../limbs';
import type { Paint, Sculpt } from '../Sculpt';
import { foot } from '../wardrobe/shoes';

interface CastroFolk {
  skin: number;
  blush: number;
  nose: number;
  iris: number;
  brow: number;
  tilt: number;
  jaw: number;
  shirt: Paint;
  trousers: Paint;
  shoes: Paint;
  lash?: number;
}

export function castroFolk(sculpt: Sculpt, { skin, blush, nose, iris, brow, tilt, jaw, shirt, trousers, shoes, lash = 0 }: CastroFolk): void {
  const face: FaceSpec = {
    skin,
    blush,
    jaw,
    eye: { x: 0.34, y: 0.03, width: 0.22, height: 0.24, iris, lid: 0.68, lash },
    brow: { color: brow, y: 0.4, length: 0.43, thickness: 0.045, arch: 0.05, tilt },
    nose: { width: 0.05, height: 0.05, depth: 0.065, y: -0.15 },
    smile: { width: 0.24, curve: 0.06, skew: 0.02, y: -0.48, color: 0x7a2430 },
  };
  new FaceSculptor(sculpt, face).head().nose(nose).mouths('even');
  torso(sculpt, shirt, { lift: 0.018 });
  for (const side of SIDES) {
    dressedArm(sculpt, side, { sleeve: [0.08, 0.095, 0.082], cloth: shirt, wrist: [0.066, 0.062, 0.054, 0.046, 0.02], skin, pose: 'fist' });
    leg(sculpt, side, [[0.42, 0.1], [0.26, 0.09], [0.09, 0.074]], trousers);
    foot(sculpt, side, [[-0.08, 0.046, 0, 0], [-0.07, 0.046, 0.06, 0.046], [0.14, 0.04, 0.07, 0.04], [0.165, 0.036, 0, 0]], shoes);
  }
}
