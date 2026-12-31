import { beforeEach, describe, expect, it } from 'vitest';
import { inputFromBindings, PAD_ACTIONS } from '../../src/input/bindings';
import { GamepadSetup } from '../../src/input/GamepadSetup';
import { type FakePad, rawDeck } from '../support/fakePads';

const FRAME = 1 / 60;
let pad: FakePad;
let setup: GamepadSetup;

function wait(seconds: number): void {
  for (let frame = 0; frame < Math.round(seconds * 60); frame++) setup.update(pad, FRAME);
}

function lean(axis: number, value: number): void {
  pad.axes[axis] = value;
  wait(0.3);
  pad.axes[axis] = 0;
  wait(0.3);
}

function tap(button: number): void {
  pad.hold(button);
  wait(0.2);
  pad.hold(button, false);
  wait(0.3);
}

describe('GamepadSetup', () => {
  beforeEach(() => {
    pad = rawDeck();
    setup = new GamepadSetup();
    wait(0.5);
  });

  it('asks for every action in order and plays with the answers', () => {
    expect(setup.action).toBe(PAD_ACTIONS[0]);
    lean(1, -1);
    lean(1, 1);
    lean(0, -1);
    lean(0, 1);
    for (const button of [3, 5, 6, 11, 3, 4]) tap(button);
    expect(setup.action).toBeNull();
    pad.axes[0] = 1;
    pad.hold(3);
    expect(inputFromBindings(setup.bindings, pad, new Set())).toMatchObject({ x: 127, z: 0, jump: true, act: false });
  });

  it('does not take the same button for two actions of the race', () => {
    for (let step = 0; step < 4; step++) setup.skip();
    wait(0.3);
    tap(3);
    tap(3);
    expect(setup.action).toBe('act');
    expect(setup.conflict).toBe('jump');
  });

  it('starts again on request', () => {
    tap(3);
    setup.repeat();
    expect(setup.action).toBe(PAD_ACTIONS[0]);
  });
});
