import type { Messages } from '../i18n/messages';
import { leaned } from '../input/controls';
import type { InputHub } from '../input/InputHub';
import { sideTowards } from '../input/ThumbRunner';
import type { UseMeaning } from '../shell/neighbourhood';
import { element, icon, ICONS, setText } from './dom';
import { MEANINGS, pictureOf } from './useMeanings';

export type Hands = 'one' | 'two';

interface Finger {
  x: number;
  y: number;
  hasMoved: boolean;
  hasSwiped: boolean;
  isHeld: boolean;
  timer: number;
}

const TAP_MILLISECONDS = 180;
const TAP_SLOP = 10;
const SWIPE = 18;
const STICK_REACH = 48;

export class TouchControls {
  readonly root: HTMLElement;
  readonly use: HTMLElement;
  onStick: () => void = () => {};
  private readonly zone = element('div', { class: 'touch-zone' });
  private readonly jump: HTMLElement;
  private readonly jumpText = element('span');
  private readonly useText = element('span');
  private readonly usePicture = element('span', { class: 'use-picture' }, icon(ICONS.use));
  private readonly stick = element('div', { class: 'stick' }, element('i', { class: 'stick-knob' }));
  private readonly fingers = new Map<number, Finger>();
  private stickPointer: number | null = null;
  private stickCentre = { x: 0, y: 0 };
  private stickTimer = 0;
  private hands: Hands = 'one';
  private meaning: UseMeaning = 'gesture';

  constructor(private readonly hub: InputHub) {
    this.jump = element('div', { class: 'touch-button touch-jump', role: 'button' }, icon(ICONS.jump), this.jumpText);
    this.use = element('div', { class: 'touch-button touch-use', role: 'button' }, this.usePicture, this.useText);
    this.root = element('div', { class: 'touch', hidden: true }, this.zone, this.stick, element('div', { class: 'touch-buttons' }, this.use, this.jump));
    this.holdable(this.jump, 'jump');
    this.holdable(this.use, 'act');
    this.zone.addEventListener('pointerdown', (event) => this.touch(event));
    window.addEventListener('pointermove', (event) => this.move(event));
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, (event) => this.lift(event, type === 'pointerup'));
    }
    this.root.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  get covers(): readonly HTMLElement[] {
    return [this.stick, this.use, this.jump];
  }

  private holdable(node: HTMLElement, action: 'jump' | 'act'): void {
    let pointer: number | null = null;
    node.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      pointer = event.pointerId;
      node.classList.add('held');
      this.hub.press(action, true);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, (event) => {
        if (event.pointerId !== pointer) return;
        pointer = null;
        node.classList.remove('held');
        this.hub.press(action, false);
      });
    }
  }

  arrange(hands: Hands, leftHanded: boolean): void {
    this.root.dataset.side = leftHanded ? 'left' : 'right';
    if (hands !== this.hands) this.letGo();
    this.hands = hands;
    this.root.dataset.hands = hands;
  }

  show(visible: boolean): void {
    this.root.hidden = !visible;
    if (!visible) this.letGo();
  }

  mean(meaning: UseMeaning, messages: Messages): void {
    if (meaning === this.meaning) return;
    this.meaning = meaning;
    this.translate(messages);
  }

  translate(messages: Messages): void {
    this.root.dataset.use = this.meaning;
    this.usePicture.replaceChildren(pictureOf(this.meaning));
    setText(this.useText, messages[MEANINGS[this.meaning].label]);
    setText(this.jumpText, messages.jump);
  }

  private touch(event: PointerEvent): void {
    event.preventDefault();
    this.hub.use('touch');
    const { pointerId, clientX: x, clientY: y } = event;
    if (this.hands === 'two') {
      this.placeStick(pointerId, x, y);
      return;
    }
    const finger: Finger = { x, y, hasMoved: false, hasSwiped: false, isHeld: false, timer: 0 };
    finger.timer = window.setTimeout(() => {
      if (finger.hasSwiped) return;
      finger.isHeld = true;
      this.hub.runner.hold();
    }, TAP_MILLISECONDS);
    this.fingers.set(pointerId, finger);
  }

  private placeStick(pointer: number, x: number, y: number): void {
    if (this.stickPointer !== null) return;
    this.stickPointer = pointer;
    this.stickCentre = { x, y };
    const box = this.root.getBoundingClientRect();
    this.stick.style.setProperty('--x', `${x - box.left}px`);
    this.stick.style.setProperty('--y', `${y - box.top}px`);
    this.stick.classList.add('held');
    this.stickTimer = window.setTimeout(() => this.hub.runner.hold(), TAP_MILLISECONDS);
    this.onStick();
  }

  private move(event: PointerEvent): void {
    if (event.pointerId === this.stickPointer) {
      this.leanStick(event.clientX - this.stickCentre.x, event.clientY - this.stickCentre.y);
      return;
    }
    const finger = this.fingers.get(event.pointerId);
    if (!finger) return;
    const across = event.clientX - finger.x;
    const down = event.clientY - finger.y;
    const distance = Math.hypot(across, down);
    if (distance > TAP_SLOP) finger.hasMoved = true;
    if (distance < SWIPE) return;
    if (finger.isHeld) this.hub.runner.letGo();
    Object.assign(finger, { x: event.clientX, y: event.clientY, hasSwiped: true, isHeld: false });
    this.hub.runner.swipe(sideTowards(across, down));
  }

  private leanStick(across: number, down: number): void {
    const distance = Math.hypot(across, down);
    if (distance > TAP_SLOP) this.stopHolding();
    const scale = distance > STICK_REACH ? STICK_REACH / distance : 1;
    this.stick.style.setProperty('--lean', `${across * scale}px`);
    this.stick.style.setProperty('--dip', `${down * scale}px`);
    this.hub.steer(leaned(across / STICK_REACH, down / STICK_REACH));
  }

  private lift(event: PointerEvent, isTap: boolean): void {
    if (event.pointerId === this.stickPointer) {
      this.dropStick();
      return;
    }
    const finger = this.fingers.get(event.pointerId);
    if (!finger) return;
    window.clearTimeout(finger.timer);
    this.fingers.delete(event.pointerId);
    if (finger.isHeld) this.hub.runner.letGo();
    if (isTap && !finger.hasMoved && !finger.isHeld) this.hub.pulses.press('jump');
  }

  private stopHolding(): void {
    window.clearTimeout(this.stickTimer);
    this.hub.runner.letGo();
  }

  private dropStick(): void {
    this.stopHolding();
    const wasHeld = this.stickPointer !== null;
    this.stickPointer = null;
    this.stick.classList.remove('held');
    if (wasHeld) this.onStick();
    for (const name of ['--lean', '--dip']) this.stick.style.removeProperty(name);
    this.hub.steer({ x: 0, z: 0 });
  }

  private letGo(): void {
    for (const { timer } of this.fingers.values()) window.clearTimeout(timer);
    this.fingers.clear();
    this.dropStick();
    for (const [node, action] of [[this.jump, 'jump'], [this.use, 'act']] as const) {
      node.classList.remove('held');
      this.hub.press(action, false);
    }
    this.hub.runner.brake();
  }
}
