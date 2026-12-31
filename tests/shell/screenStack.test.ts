import { describe, expect, it } from 'vitest';
import { ScreenStack } from '../../src/shell/ScreenStack';

describe('ScreenStack', () => {
  it('comes back one screen at a time and never leaves the first one', () => {
    const stack = new ScreenStack<string>();
    stack.reset('pause');
    stack.push('settings');
    stack.push('gamepad');
    expect(stack.pop()).toBe('gamepad');
    expect(stack.current).toBe('settings');
    stack.pop();
    expect(stack.pop()).toBeNull();
    expect(stack.current).toBe('pause');
  });

  it('does not open the same screen twice', () => {
    const stack = new ScreenStack<string>();
    stack.reset('home');
    stack.push('race');
    stack.push('race');
    stack.pop();
    expect(stack.current).toBe('home');
  });
});
