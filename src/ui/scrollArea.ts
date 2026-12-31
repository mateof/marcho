import { element, icon, ICONS } from './dom';

export interface Row {
  top: number;
  height: number;
}

const DEEPEST_CUT = 48;
const ROWS = '[data-row], .choice-option';

export function heightCutByHalfRow(rows: readonly Row[], shown: number, content: number): number {
  if (content <= shown + 1) return shown;
  const middles = rows.map(({ top, height }) => top + height / 2).filter((middle) => middle <= shown);
  const cut = Math.max(0, ...middles);
  return shown - cut > DEEPEST_CUT ? shown : cut;
}

export function createScrollArea(className: string, ...children: HTMLElement[]): HTMLElement {
  const area = element('div', { class: 'scroll-area scrolls' }, ...children);
  const more = element('span', { class: 'scroll-more', 'aria-hidden': 'true' }, icon(ICONS.down));
  const root = element('div', { class: `scroll-frame ${className}` }, area, more);
  let open = false;

  const update = (): void => {
    const { scrollTop, clientHeight, scrollHeight } = area;
    root.classList.toggle('more-above', scrollTop > 1);
    root.classList.toggle('more-below', scrollTop + clientHeight < scrollHeight - 1);
    const rows = [...area.querySelectorAll<HTMLElement>(ROWS)].map((row) => ({ top: row.offsetTop, height: row.offsetHeight }));
    const cut = scrollTop > 1 ? clientHeight : heightCutByHalfRow(rows, clientHeight, scrollHeight);
    root.style.setProperty('--hidden', `${clientHeight - cut}px`);
  };
  const measure = (): void => {
    const visible = area.clientHeight > 0;
    if (visible && !open) area.scrollTop = 0;
    open = visible;
    if (visible) update();
  };
  const watcher = new ResizeObserver(measure);
  for (const node of [area, ...children]) watcher.observe(node);
  area.addEventListener('scroll', update, { passive: true });
  return root;
}

export function scrollToShow(start: number, size: number, shown: number, margin: number, scrolled: number): number {
  const room = Math.min(margin, Math.max(0, (shown - size) / 2));
  return Math.min(Math.max(scrolled, start + size + room - shown), start - room);
}

const EDGE_ROOM = 32;

export interface ScrollRow {
  root: HTMLElement;
  show(option: HTMLElement | null | undefined): void;
}

export function createScrollRow(className: string, row: HTMLElement, room = EDGE_ROOM): ScrollRow {
  const before = element('span', { class: 'scroll-before', 'aria-hidden': 'true' }, icon(ICONS.left));
  const after = element('span', { class: 'scroll-after', 'aria-hidden': 'true' }, icon(ICONS.right));
  const root = element('div', { class: `scroll-frame scroll-row ${className}` }, row, before, after);
  let shown: HTMLElement | null = null;

  const update = (): void => {
    const { scrollLeft, clientWidth, scrollWidth } = row;
    root.classList.toggle('more-before', scrollLeft > 1);
    root.classList.toggle('more-after', scrollLeft + clientWidth < scrollWidth - 1);
  };
  const measure = (): void => {
    if (row.clientWidth === 0) return;
    if (shown) row.scrollLeft = scrollToShow(shown.offsetLeft, shown.offsetWidth, row.clientWidth, room, row.scrollLeft);
    update();
  };
  new ResizeObserver(measure).observe(row);
  row.addEventListener('scroll', update, { passive: true });
  return {
    root,
    show(option) {
      if (!option || option === shown) return;
      shown = option;
      measure();
    },
  };
}
