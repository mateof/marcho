import { button, element, setText } from './dom';

export interface Tabs<T extends string> {
  root: HTMLElement;
  open(tab: T): void;
  translate(title: string, labels: Record<T, string>): void;
}

export function createTabs<T extends string>(name: string, panels: Record<T, HTMLElement>, onOpen: (tab: T) => void): Tabs<T> {
  const root = element('div', { class: 'tabs', role: 'tablist' });
  const entries = (Object.keys(panels) as T[]).map((tab) => {
    const text = element('span');
    const node = button('tab', () => open(tab), text);
    const id = `${name}-${tab}`;
    node.setAttribute('id', id);
    node.setAttribute('role', 'tab');
    panels[tab].setAttribute('role', 'tabpanel');
    panels[tab].setAttribute('aria-labelledby', id);
    return { tab, node, text };
  });
  root.append(...entries.map(({ node }) => node));

  function open(tab: T): void {
    for (const entry of entries) {
      const selected = entry.tab === tab;
      entry.node.setAttribute('aria-selected', String(selected));
      entry.node.tabIndex = selected ? 0 : -1;
      panels[entry.tab].hidden = !selected;
    }
    onOpen(tab);
  }

  function follow(event: KeyboardEvent): void {
    const current = entries.findIndex(({ node }) => node === event.target);
    const targets: Partial<Record<string, number>> = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      Home: 0,
      End: entries.length - 1,
    };
    const target = targets[event.key];
    if (current < 0 || target === undefined) return;
    event.preventDefault();
    const { node } = entries[(target + entries.length) % entries.length];
    node.focus();
    node.click();
  }
  root.addEventListener('keydown', follow);

  return {
    root,
    open,
    translate(title, labels) {
      root.setAttribute('aria-label', title);
      for (const { tab, text } of entries) setText(text, labels[tab]);
    },
  };
}
