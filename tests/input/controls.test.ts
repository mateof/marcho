import { describe, expect, it } from 'vitest';
import { inputFromBindings, parseBindings } from '../../src/input/bindings';
import { commandsFromGamepad, inputFromActions, inputFromGamepad, KEY_ACTIONS, leaned, mergeInputs } from '../../src/input/controls';
import { gamepadFamily, labelsInUse } from '../../src/input/gamepadNames';
import { INPUT_RANGE } from '../../src/sim/tuning';
import { DECK_ID, fakePad } from '../support/fakePads';

const still = { x: 0, z: 0, jump: false, act: false, item: false };

describe('keyboard', () => {
  it('runs north with the arrow or with W', () => {
    for (const code of ['ArrowUp', 'KeyW']) expect(inputFromActions(new Set([KEY_ACTIONS[code]]))).toEqual({ ...still, z: -INPUT_RANGE });
  });

  it('does not run faster in diagonal', () => {
    const { x, z } = inputFromActions(new Set(['up', 'right']));
    expect(Math.hypot(x, z)).toBeLessThanOrEqual(INPUT_RANGE + 1);
    expect(x).toBe(-z);
  });

  it('stands still with two opposite keys', () => {
    expect(inputFromActions(new Set(['left', 'right']))).toEqual(still);
  });
});

describe('gamepad', () => {
  it('ignores a stick that only trembles', () => {
    expect(leaned(0.1, -0.12)).toEqual({ x: 0, z: 0 });
  });

  it('runs with the stick and with the cross, and jumps with A or RB', () => {
    const pad = fakePad({ axes: [1, 0, 0, 0] });
    expect(inputFromGamepad(pad)).toEqual({ ...still, x: INPUT_RANGE });
    pad.hold(13);
    pad.hold(5);
    expect(inputFromGamepad(pad)).toEqual({ ...still, z: INPUT_RANGE, jump: true });
  });

  it('uses the item with Y, whatever each gamepad calls it, and still pauses with B', () => {
    const pad = fakePad();
    pad.hold(3);
    expect(inputFromGamepad(pad)).toEqual({ ...still, item: true });
    pad.hold(3, false);
    pad.hold(1);
    expect(inputFromGamepad(pad)).toEqual(still);
    expect(labelsInUse('deck', null, 'item')).toEqual([{ text: 'Y' }]);
  });

  it('keeps a gamepad that was set up before there were items', () => {
    const pad = fakePad();
    pad.hold(3);
    const old = parseBindings({ jump: { kind: 'button', index: 0 }, act: { kind: 'button', index: 2 } });
    expect(Object.keys(old)).toEqual(['jump', 'act']);
    expect(inputFromBindings(old, pad, new Set())).toMatchObject({ jump: false, act: false, item: false });
  });

  it('moves through the menus with the stick', () => {
    expect(commandsFromGamepad(fakePad({ axes: [0, 1, 0, 0] }))).toEqual(['down']);
  });

  it('knows a Steam Deck and names its buttons', () => {
    expect(gamepadFamily(DECK_ID)).toBe('deck');
    expect(labelsInUse('deck', null, 'jump')).toEqual([{ text: 'A' }, { text: 'R1' }]);
    expect(labelsInUse('deck', {}, 'jump')).toEqual([]);
  });

  it('plays with its own bindings and drops the broken ones', () => {
    const bindings = parseBindings({ jump: { kind: 'button', index: 3 }, act: { kind: 'magic' }, right: { kind: 'axis', index: 0, rest: 0, far: 1 } });
    expect(Object.keys(bindings).sort()).toEqual(['jump', 'right']);
    const pad = fakePad({ axes: [1, 0, 0, 0] });
    pad.hold(3);
    expect(inputFromBindings(bindings, pad, new Set())).toMatchObject({ x: INPUT_RANGE, jump: true, act: false });
  });
});

describe('several controls at once', () => {
  it('follows the one that leans more and any press', () => {
    expect(mergeInputs({ ...still, x: 40, jump: true }, { ...still, z: 127, act: true })).toEqual({ x: 0, z: 127, jump: true, act: true, item: false });
  });
});
