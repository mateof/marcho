import type { ConnectedPad } from '../../src/input/Gamepads';

export interface FakePad extends ConnectedPad {
  connected: boolean;
  axes: number[];
  buttons: { pressed: boolean; value: number }[];
  hold(index: number, down?: boolean): void;
}

export function fakePad(details: Partial<Pick<FakePad, 'id' | 'index' | 'mapping' | 'axes'>> & { buttonCount?: number } = {}): FakePad {
  const { id = 'Xbox 360 Controller', index = 0, mapping = 'standard', axes = [0, 0, 0, 0], buttonCount = 17 } = details;
  return {
    id,
    index,
    mapping,
    axes: [...axes],
    connected: true,
    buttons: Array.from({ length: buttonCount }, () => ({ pressed: false, value: 0 })),
    hold(button, down = true) {
      this.buttons[button] = { pressed: down, value: down ? 1 : 0 };
    },
  };
}

export const DECK_ID = '28de-1205-Steam Deck';

export function rawDeck(index = 0): FakePad {
  return fakePad({ id: DECK_ID, index, mapping: '', axes: Array.from({ length: 10 }, () => 0), buttonCount: 24 });
}
