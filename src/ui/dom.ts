type Attributes = Record<string, string | boolean | undefined>;

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === false) continue;
    node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children);
  return node;
}

export function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function button(className: string, onPress: () => void, ...children: (Node | string)[]): HTMLButtonElement {
  const node = element('button', { type: 'button', class: className }, ...children);
  node.addEventListener('click', onPress);
  return node;
}

const SVG = 'http://www.w3.org/2000/svg';

export function icon(path: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(SVG, 'path');
  shape.setAttribute('d', path);
  svg.append(shape);
  return svg;
}

export const ICONS = {
  left: 'M15 4 7 12l8 8',
  right: 'm9 4 8 8-8 8',
  down: 'm4 8 8 8 8-8',
  pause: 'M8 5v14M16 5v14',
  jump: 'M12 19V6M6 11l6-6 6 6M5 21h14',
  use: 'M7 12V6.500a1.5 1.5 0 0 1 3 0V11V4.500a1.5 1.5 0 0 1 3 0V11V5.500a1.5 1.5 0 0 1 3 0V12V8.500a1.5 1.5 0 0 1 3 0V15q0 6-6 6-4 0-6-3l-3.5-5q-.5-1.5 1-2 1 0 2.5 1',
  shout: 'M4 10v4h3l7 4V6L7 10zM17 9q2 3 0 6M20 6q4 6 0 12',
  note: 'M9 18V5l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  throw: 'M4 20Q6 8 18 7M13 3l6 4-5 5',
  back: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3',
  check: 'm5 12 5 6L19 6',
  play: 'M8 5v14l11-7z',
  flag: 'M6 21V4M6 5h12l-3 4 3 4H6',
  alert: 'M12 4v10M12 19v1',
  stars: 'M12 4l2 5 5 .5-4 3.5 1.5 5-4.5-3-4.5 3L9 13 5 9.5 10 9z',
  dice: 'M5 5h14v14H5zM9 9v.1M15 15v.1M12 12v.1M15 9v.1M9 15v.1',
  hanger: 'M9 7a3 3 0 1 1 4 2.800q-1 .4-1 2.200L3 18h18l-9-6',
  gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.600l2.1 2.100M16.3 16.300l2.1 2.100M5.6 18.400l2.1-2.100M16.3 7.700l2.1-2.1',
  book: 'M12 6q-4-2.5-8-1.500v14q4-1 8 1.5 4-2.5 8-1.500v-14q-4-1-8 1.500zM12 6v14',
  wait: 'M7 4h10M7 20h10M8 4q0 5 4 8-4 3-4 8M16 4q0 5-4 8 4 3 4 8',
  still: 'M8 4h8l4 4v8l-4 4H8l-4-4V8z',
  under: 'M4 7h16M12 10v10M7 15l5 5 5-5',
  run: 'M12 21V11M12 11 5 5M12 11l7-6M5 10V5h5M19 10V5h-5',
  look: 'M2 12q10-13 20 0-10 13-20 0zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z',
  friends: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 1 0 0 7zM2.5 20q0-6 6.5-6t6.5 6M16 5a3 3 0 0 1 0 6M17.5 14.5q4 1 4 5.5',
  send: 'M12 15V4M7.5 8 12 3.5 16.5 8M5 12v8h14v-8',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v.1M14 20v.1M18 18h2v2',
  cross: 'M6 6l12 12M18 6 6 18',
  square: 'M6 6h12v12H6z',
  triangle: 'M12 5 20 19H4z',
  circle: 'M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14z',
} as const;

export type IconName = keyof typeof ICONS;
