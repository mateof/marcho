import { fill } from '../i18n/format';
import type { Language } from '../i18n/languages';
import { mapText } from '../i18n/maps';
import { MESSAGES } from '../i18n/messages';
import { PLAYABLE_MAPS } from '../sim/maps';
import type { MapId } from '../sim/types';
import type { MapChoice } from '../storage/profile';
import { type Choice, createChoice } from './choice';
import { element, icon, ICONS, setText } from './dom';
import { miniatureOf } from './Postcard';
import { createScrollRow, type ScrollRow } from './scrollArea';

export class MapStrip {
  readonly root: HTMLElement;
  private readonly choice: Choice<MapChoice>;
  private readonly row: ScrollRow;
  private readonly count = element('span', { class: 'map-count', 'aria-hidden': 'true' });
  private readonly flags: ReadonlyMap<MapChoice, HTMLElement>;

  constructor(
    private readonly maps: readonly MapChoice[],
    onChange: (map: MapChoice) => void,
    name = 'map',
  ) {
    this.flags = new Map(maps.map((id) => [id, element('i', { class: 'map-flag', hidden: true }, icon(ICONS.flag))]));
    const pictures = Object.fromEntries(
      [...this.flags].map(([id, flag]) => [id, element('span', { class: 'map-picture' }, miniatureOf(id), element('i', { class: 'map-check' }, icon(ICONS.check)), flag)]),
    ) as Record<MapChoice, HTMLElement>;
    this.choice = createChoice(name, maps, 'maps', onChange, pictures);
    this.row = createScrollRow('map-row', this.choice.row, Infinity);
    this.choice.root.append(this.row.root);
    this.root = element('div', { class: 'map-strip' }, this.choice.root, this.count);
  }

  show(map: MapChoice, language: Language, bestOf: (map: MapId) => string | null, noBest: string): void {
    const messages = MESSAGES[language];
    const countOf = (id: MapChoice): string =>
      id === 'random' ? '' : fill(messages.mapCount, { position: PLAYABLE_MAPS.indexOf(id) + 1, total: PLAYABLE_MAPS.length });
    const names: Partial<Record<MapChoice, string>> = {};
    const notes: Partial<Record<MapChoice, string>> = {};
    for (const id of this.maps) {
      const { name, nickname } = mapText(id, language);
      const best = id === 'random' ? null : bestOf(id);
      names[id] = name;
      notes[id] = [nickname, best ?? (id === 'random' ? messages.bestPerPlace : noBest), countOf(id)].filter(Boolean).join('. ');
      this.flags.get(id)!.hidden = best === null;
    }
    this.choice.translate(messages.map, names as Record<MapChoice, string>, notes as Record<MapChoice, string>);
    this.choice.set(map);
    setText(this.count, countOf(map));
    this.row.show(this.chosen?.closest('label'));
  }

  focus(): void {
    this.chosen?.focus({ preventScroll: true });
  }

  private get chosen(): HTMLInputElement | undefined {
    return [...this.root.querySelectorAll<HTMLInputElement>('input')].find(({ checked }) => checked);
  }
}
