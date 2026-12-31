import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MESSAGES } from '../../src/i18n/messages';
import { InputHub } from '../../src/input/InputHub';
import { TouchControls } from '../../src/ui/TouchControls';
import { MEANINGS } from '../../src/ui/useMeanings';
import { type FakeElement, type FakePage, installFakePage, send } from '../support/fakeDom';

let page: FakePage;
let hub: InputHub;
let controls: TouchControls;
let root: FakeElement;

function finger(type: string, x: number, y: number, target: EventTarget = root.querySelector('.touch-zone') as EventTarget, pointerId = 1): void {
  send(type === 'pointerdown' ? target : page.window, type, { pointerId, pointerType: 'touch', clientX: x, clientY: y });
}

describe('TouchControls', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    page = installFakePage();
    hub = new InputHub();
    controls = new TouchControls(hub);
    root = controls.root as unknown as FakeElement;
    controls.arrange('one', false);
    controls.show(true);
  });

  it('runs with a swipe of one thumb and keeps running after lifting it', () => {
    finger('pointerdown', 100, 500);
    finger('pointermove', 130, 503);
    finger('pointerup', 130, 503);
    expect(hub.playInput()).toMatchObject({ x: 127, z: 0, jump: false });
  });

  it('jumps with a tap, without stopping', () => {
    hub.runner.swipe(0);
    finger('pointerdown', 100, 500);
    finger('pointerup', 103, 502);
    expect(hub.playInput()).toMatchObject({ x: 127, jump: true });
  });

  it('brakes when the thumb stays still and does not jump when it lifts', () => {
    hub.runner.swipe(0);
    finger('pointerdown', 100, 500);
    vi.advanceTimersByTime(200);
    expect(hub.playInput().x).toBe(0);
    finger('pointerup', 100, 500);
    expect(hub.playInput().jump).toBe(false);
  });

  it('turns twice with the same finger', () => {
    finger('pointerdown', 100, 500);
    finger('pointermove', 130, 500);
    finger('pointermove', 100, 500);
    expect(hub.playInput().x).toBe(-127);
  });

  it('moves with one thumb and jumps with the other', () => {
    controls.arrange('two', false);
    finger('pointerdown', 90, 300);
    finger('pointermove', 90, 240);
    finger('pointerdown', 700, 300, root.querySelector('.touch-jump') as EventTarget, 2);
    expect(hub.playInput()).toMatchObject({ x: 0, z: -127, jump: true });
    finger('pointerup', 90, 240);
    expect(hub.playInput()).toMatchObject({ x: 0, z: 0, jump: true });
  });

  it('lets everything go when it hides', () => {
    controls.arrange('two', false);
    finger('pointerdown', 90, 300);
    finger('pointermove', 150, 300);
    controls.show(false);
    hub.pulses.clear();
    expect(hub.playInput()).toEqual({ x: 0, z: 0, jump: false, act: false, item: false });
  });

  it('names the use button after what it does now', () => {
    controls.translate(MESSAGES.gl);
    controls.mean('greet', MESSAGES.gl);
    expect(root.querySelector('.touch-use')?.textContent).toBe('Saudar');
    expect(root.dataset.use).toBe('greet');
  });

  it('has a single button for everything, which says what it will do', () => {
    const use = root.querySelector('.touch-use')!;
    expect(root.querySelectorAll('.touch-button')).toHaveLength(2);
    for (const meaning of ['slap', 'vieira', 'queimada', 'itemWaits', 'nobodyInRange', 'badSpot', 'nobodyLeft'] as const) {
      controls.mean(meaning, MESSAGES.gl);
      expect(root.dataset.use).toBe(meaning);
      expect(use.textContent).toBe(MESSAGES.gl[MEANINGS[meaning].label]);
    }
    finger('pointerdown', 0, 0, use as unknown as EventTarget);
    expect(hub.playInput()).toMatchObject({ act: true, item: false });
  });
});
