import type { MenuCommand } from '../input/controls';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled])';

function stops(screen: HTMLElement): HTMLElement[] {
  const all = [...screen.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((node) => node.offsetParent !== null);
  return all.filter(
    (node) => node.tabIndex !== -1 && (!(node instanceof HTMLInputElement) || node.type !== 'radio' || node.checked),
  );
}

function isTab(node: HTMLElement): boolean {
  return node.getAttribute('role') === 'tab';
}

function hasValue(node: HTMLElement): boolean {
  return isTab(node) || (node instanceof HTMLInputElement && ['range', 'radio'].includes(node.type));
}

function takeNext(group: HTMLElement[], node: HTMLElement, step: number): void {
  const next = group[(group.indexOf(node) + step + group.length) % group.length];
  next.focus();
  next.click();
}

function changeValue(node: HTMLElement, step: number): void {
  if (isTab(node)) {
    const row = node.closest<HTMLElement>('.tabs');
    if (row) takeNext([...row.querySelectorAll<HTMLElement>('button')], node, step);
    return;
  }
  if (!(node instanceof HTMLInputElement)) return;
  if (node.type === 'range') {
    if (step > 0) node.stepUp();
    else node.stepDown();
    node.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  takeNext([...document.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${node.name}"]`)], node, step);
}

export function moveFocus(screen: HTMLElement, step: number): void {
  const list = stops(screen);
  if (list.length === 0) return;
  const current = list.indexOf(document.activeElement as HTMLElement);
  const next = current === -1 ? 0 : (current + step + list.length) % list.length;
  list[next].focus();
  list[next].scrollIntoView({ block: 'nearest' });
}

export function scrollBeforeMoving(screen: HTMLElement, step: number): boolean {
  const focused = document.activeElement;
  const area = [...screen.querySelectorAll<HTMLElement>('[data-reads]')].find((node) => node.offsetParent !== null);
  if (!area || (focused instanceof HTMLElement && screen.contains(focused) && !isTab(focused) && !area.contains(focused))) return false;
  const hasRoom = step > 0 ? area.scrollTop + area.clientHeight < area.scrollHeight - 1 : area.scrollTop > 1;
  if (hasRoom) area.scrollTop += step * area.clientHeight * 0.6;
  return hasRoom;
}

export function runCommand(screen: HTMLElement, command: MenuCommand): void {
  const focused = document.activeElement;
  if (command === 'up' || command === 'down') {
    const step = command === 'up' ? -1 : 1;
    if (!scrollBeforeMoving(screen, step)) moveFocus(screen, step);
  } else if (command !== 'back' && command !== 'pause' && focused instanceof HTMLElement && screen.contains(focused)) {
    const step = command === 'left' ? -1 : 1;
    if (command === 'accept' && !hasValue(focused)) focused.click();
    else if (command === 'accept' || !hasValue(focused)) moveFocus(screen, step);
    else changeValue(focused, step);
  } else if (command === 'accept') moveFocus(screen, 1);
}

export function isWriting(event: Event): boolean {
  return event.target instanceof HTMLInputElement && event.target.type === 'text';
}
