import { vi } from 'vitest';

type Box = { left: number; top: number; right: number; bottom: number; width: number; height: number };

const NO_BOX: Box = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };

export class FakeElement extends EventTarget {
  readonly children: FakeElement[] = [];
  readonly dataset: Record<string, string> = {};
  readonly attributes = new Map<string, string>();
  readonly styles = new Map<string, string>();
  readonly style = {
    setProperty: (name: string, value: string) => void this.styles.set(name, value),
    removeProperty: (name: string) => void this.styles.delete(name),
  };
  readonly classes = new Set<string>();
  readonly classList = {
    add: (name: string) => void this.classes.add(name),
    remove: (name: string) => void this.classes.delete(name),
    toggle: (name: string, on: boolean) => void (on ? this.classes.add(name) : this.classes.delete(name)),
  };
  parent: FakeElement | null = null;
  text = '';
  box = NO_BOX;
  hidden = false;
  checked = false;
  value = '';
  scrollTop = 0;
  scrollLeft = 0;
  scrollHeight = 0;
  clientHeight = 0;
  offsetWidth = 0;
  tabIndex = 0;
  isConnected = true;

  constructor(readonly tag: string) {
    super();
  }

  get type(): string {
    return this.attributes.get('type') ?? '';
  }

  get name(): string {
    return this.attributes.get('name') ?? '';
  }

  get textContent(): string {
    return this.text + this.children.map((child) => child.textContent).join('');
  }

  set textContent(text: string) {
    this.children.length = 0;
    this.text = text;
  }

  get className(): string {
    return [...this.classes].join(' ');
  }

  set className(names: string) {
    this.classes.clear();
    names.split(' ').forEach((name) => this.classes.add(name));
  }

  get offsetParent(): FakeElement | null {
    if (this.hidden) return null;
    return this.parent ? this.parent.offsetParent : this;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
    if (name === 'class') this.className = value;
    if (name === 'hidden') this.hidden = true;
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  append(...nodes: (FakeElement | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        this.text += node;
        continue;
      }
      node.remove();
      node.parent = this;
      this.children.push(node);
    }
  }

  remove(): void {
    this.parent?.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }

  replaceChildren(...nodes: (FakeElement | string)[]): void {
    for (const child of this.children) child.parent = null;
    this.children.length = 0;
    this.text = '';
    this.append(...nodes);
  }

  matches(selector: string): boolean {
    return selector.split(',').some((option) => {
      const [own, ...around] = option.trim().split(/\s+/).reverse();
      return this.fits(own) && around.every((outer) => this.parent?.closest(outer));
    });
  }

  private fits(selector: string): boolean {
    const refused = [...selector.matchAll(/:not\((.+?)\)/g)].map(([, inner]) => inner);
    if (refused.some((inner) => this.fits(inner))) return false;
    const plain = selector.replace(/:not\(.+?\)/g, '');
    const tag = /^\w+/.exec(plain)?.[0];
    const names = [...plain.matchAll(/\.([\w-]+)/g)].map(([, name]) => name);
    const ids = [...plain.matchAll(/#([\w-]+)/g)].map(([, id]) => id);
    const pairs = [...plain.matchAll(/\[([\w-]+)(?:="(.*?)")?\]/g)];
    return (
      (!tag || tag === this.tag) &&
      names.every((name) => this.classes.has(name)) &&
      ids.every((id) => this.attributes.get('id') === id) &&
      pairs.every(([, name, value]) => (name === 'hidden' ? this.hidden : value === undefined ? this.attributes.has(name) : this.attributes.get(name) === value))
    );
  }

  closest(selector: string): FakeElement | null {
    return this.matches(selector) ? this : (this.parent?.closest(selector) ?? null);
  }

  contains(node: unknown): boolean {
    return node === this || this.children.some((child) => child.contains(node));
  }

  querySelectorAll(selector: string): FakeElement[] {
    return this.children.flatMap((child) => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]);
  }

  querySelector(selector: string): FakeElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  getBoundingClientRect(): Box {
    return this.box;
  }

  getContext(): unknown {
    return new Proxy({}, { get: () => () => {}, set: () => true });
  }

  focus(): void {
    (document as unknown as FakeDocument).activeElement = this;
  }

  blur(): void {
    (document as unknown as FakeDocument).activeElement = (document as unknown as FakeDocument).body;
  }

  click(): void {
    if (this.type === 'radio') {
      this.checked = true;
      this.dispatchEvent(new Event('change'));
    }
    this.dispatchEvent(new Event('click'));
  }

  scrollIntoView(): void {}
}

class FakeInput extends FakeElement {
  select(): void {}
}

class FakeParser {
  parseFromString(): { documentElement: FakeElement } {
    return { documentElement: new FakeElement('svg') };
  }
}

export class FakeResizeObserver {
  static readonly created: FakeResizeObserver[] = [];

  constructor(readonly notify: () => void) {
    FakeResizeObserver.created.push(this);
  }

  observe(): void {}
}

export class FakeDocument extends EventTarget {
  hidden = false;
  activeElement: FakeElement | null = null;
  fullscreenEnabled = false;
  fullscreenElement = null;
  title = '';
  readonly documentElement = new FakeElement('html');
  readonly body = new FakeElement('body');

  querySelector(selector: string): FakeElement | null {
    return this.body.querySelector(selector);
  }

  querySelectorAll(selector: string): FakeElement[] {
    return this.body.querySelectorAll(selector);
  }

  createElement(tag: string): FakeElement {
    return tag === 'input' ? new FakeInput(tag) : new FakeElement(tag);
  }

  importNode(node: FakeElement): FakeElement {
    return node;
  }

  createElementNS(_: string, tag: string): FakeElement {
    return this.createElement(tag);
  }
}

export interface FakePage {
  window: EventTarget;
  document: FakeDocument;
  gamepads: (object | null)[];
}

export function installFakePage(): FakePage {
  const page: FakePage = { window: new EventTarget(), document: new FakeDocument(), gamepads: [] };
  const matchMedia = (): EventTarget => Object.assign(new EventTarget(), { matches: false });
  Object.assign(page.window, { innerWidth: 800, innerHeight: 600, devicePixelRatio: 1, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval });
  vi.stubGlobal('window', page.window);
  vi.stubGlobal('document', page.document);
  vi.stubGlobal('navigator', { getGamepads: () => page.gamepads, hardwareConcurrency: 8 });
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('DOMParser', FakeParser);
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('HTMLInputElement', FakeInput);
  return page;
}

export function send(target: EventTarget, type: string, details: object = {}): void {
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), details));
}
