import type { Messages } from '../i18n/messages';
import type { PadLabel } from '../input/gamepadNames';
import { element, icon, ICONS } from './dom';

export function padKey(label: PadLabel, messages: Messages): HTMLElement {
  if ('text' in label) return element('kbd', {}, label.text);
  return element(
    'kbd',
    { class: `shape shape-${label.shape}` },
    icon(ICONS[label.shape]),
    element('span', { class: 'unseen' }, messages[label.shape]),
  );
}
