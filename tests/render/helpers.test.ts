import { DataTexture, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Helpers } from '../../src/render/actors/Helpers';
import { Cloakroom } from '../../src/render/hazards/Cloakroom';
import { Vision } from '../../src/render/core/Vision';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { STEP_X, STEP_Z } from '../../src/sim/maze/grid';
import type { Advice, Level } from '../../src/sim/types';

const HAND_AT_REST = new Vector3(-0.375, 0.455, 0.025);
const base = generateLevel('easy', 3);

function handOfQuico(points: Advice['points'], isSure: boolean): Vector3 {
  const level: Level = { ...base, helpers: [{ kind: 'quico', cell: base.exits[0].cell }], advice: [{ helper: 0, from: 0, points, isSure }] };
  const vision = new Vision(level.size);
  vision.openWide();
  const helpers = new Helpers(level, new Cloakroom(new MeshBasicMaterial({ map: new DataTexture() })), vision);
  const state = createMatch(level, { players: 1, round: 0 });
  helpers.react({ type: 'advice', player: 0, advice: 0 }, 0);
  for (let frame = 1; frame <= 36; frame++) helpers.update(state, frame / 30, 1 / 30);
  const { mesh, bones } = helpers.actors[0].model;
  helpers.group.updateMatrixWorld(true);
  const shoulder = bones.get('upperArmR')!.getWorldPosition(new Vector3());
  const forearm = mesh.skeleton.bones.indexOf(bones.get('foreArmR')!);
  const hand = HAND_AT_REST.clone().applyMatrix4(mesh.skeleton.boneInverses[forearm]).applyMatrix4(bones.get('foreArmR')!.matrixWorld);
  helpers.dispose();
  return hand.sub(shoulder).setY(0).normalize();
}

describe('Quico', () => {
  it.each([true, false].flatMap((isSure) => ([0, 1, 2, 3] as const).map((points) => ({ isSure, points }))))('points with his arm to the side of his advice, $points, sure: $isSure', ({ isSure, points }) => {
    const { x, z } = handOfQuico(points, isSure);
    expect(x * STEP_X[points] + z * STEP_Z[points]).toBeGreaterThan(0.97);
  });
});
