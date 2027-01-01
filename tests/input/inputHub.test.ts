import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InputHub } from '../../src/input/InputHub';
import { type FakePage, installFakePage, send } from '../support/fakeDom';
import { fakePad } from '../support/fakePads';

let page: FakePage;
let hub: InputHub;

describe('InputHub', () => {
  beforeEach(() => {
    page = installFakePage();
    hub = new InputHub();
    hub.playing = true;
  });

  it('forgets the keys when the window loses the focus', () => {
    send(page.window, 'keydown', { code: 'ArrowRight' });
    expect(hub.playInput().x).toBe(127);
    send(page.window, 'blur');
    expect(hub.playInput().x).toBe(0);
  });

  it('jumps even if the key is down for less than a frame', () => {
    send(page.window, 'keydown', { code: 'Space' });
    send(page.window, 'keyup', { code: 'Space' });
    expect(hub.playInput().jump).toBe(true);
  });

  it('ignores the buttons that were already down until they are released', () => {
    const pad = fakePad();
    page.gamepads = [pad];
    pad.hold(0);
    pad.hold(2);
    hub.menuCommands();
    hub.release();
    expect(hub.playInput()).toMatchObject({ jump: false, act: false });
    pad.hold(0, false);
    hub.menuCommands();
    expect(hub.playInput().jump).toBe(false);
    pad.hold(0);
    hub.menuCommands();
    expect(hub.playInput()).toMatchObject({ jump: true, act: false });
  });

  it('uses the item with Q or with Y, without using the other hand', () => {
    send(page.window, 'keydown', { code: 'KeyQ' });
    expect(hub.playInput()).toMatchObject({ item: true, act: false });
    send(page.window, 'keyup', { code: 'KeyQ' });
    hub.pulses.clear();
    expect(hub.playInput().item).toBe(false);
    const pad = fakePad();
    page.gamepads = [pad];
    hub.menuCommands();
    pad.hold(3);
    hub.menuCommands();
    expect(hub.playInput()).toMatchObject({ item: true, act: false });
  });

  it('ignores a key that keeps repeating from before', () => {
    hub.release();
    send(page.window, 'keydown', { code: 'Space', repeat: true });
    expect(hub.playInput().jump).toBe(false);
    send(page.window, 'keydown', { code: 'ArrowRight', repeat: true });
    expect(hub.playInput().x).toBe(127);
  });

  it('leaves the keys to the page in the menus', () => {
    hub.playing = false;
    const press = Object.assign(new Event('keydown', { cancelable: true }), { code: 'Space' });
    page.window.dispatchEvent(press);
    expect(press.defaultPrevented).toBe(false);
  });

  it('gives each menu command once while the button is held', () => {
    const pad = fakePad();
    page.gamepads = [pad];
    hub.menuCommands();
    pad.hold(0);
    expect(hub.menuCommands()).toEqual(['accept']);
    expect(hub.menuCommands()).toEqual([]);
  });

  it('tells when the gamepad in use is lost', () => {
    const lost = vi.fn();
    hub.onGamepadLost = lost;
    const pad = fakePad();
    page.gamepads = [pad];
    hub.menuCommands();
    pad.hold(0);
    hub.menuCommands();
    expect(hub.inUse).toBe('gamepad');
    page.gamepads = [null];
    send(page.window, 'gamepaddisconnected', { gamepad: pad });
    hub.menuCommands();
    expect(lost).toHaveBeenCalledOnce();
  });
});
