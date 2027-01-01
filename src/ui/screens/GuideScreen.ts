import { fill } from '../../i18n/format';
import type { Language } from '../../i18n/languages';
import { mapText } from '../../i18n/maps';
import { MESSAGES, type Messages } from '../../i18n/messages';
import { NEIGHBOUR_IDS, type NeighbourId, neighbourText } from '../../i18n/neighbours';
import type { Bindings, PadAction } from '../../input/bindings';
import { type GamepadFamily, labelsInUse } from '../../input/gamepadNames';
import type { InputDevice } from '../../input/InputHub';
import { homesOf, mapsWithCoffee, mapsWithSlides, mapsWithSlopes, NEIGHBOUR_GROUPS, VERBS, verbsFor } from '../../shell/neighbours';
import type { MapId } from '../../sim/types';
import { element, icon, ICONS, setText } from '../dom';
import { STEP_IDS, stepDrawing, type StepId } from '../drawings/steps';
import { ITEM_IDS } from '../../sim/tricks/types';
import { FairList } from '../FairList';
import { padKey } from '../padLabels';
import { createScrollArea } from '../scrollArea';
import { createSheet, type Sheet, type TextButton, textButton } from '../sheet';
import { createTabs, type Tabs } from '../tabs';

type Tab = 'goal' | 'controls' | 'fair' | 'neighbours';
type Row = { label: keyof Messages; keyboard: () => Node[]; gamepad: () => Node[]; touch: () => Node[] };

const STEP_TEXTS: Record<StepId, readonly [title: keyof Messages, text: keyof Messages]> = {
  look: ['stepLook', 'stepLookText'],
  run: ['stepRun', 'stepRunText'],
  thread: ['stepThread', 'stepThreadText'],
  jump: ['stepJump', 'stepJumpText'],
  ground: ['stepGround', 'stepGroundText'],
  gull: ['stepGull', 'stepGullText'],
  coffee: ['stepCoffee', 'stepCoffeeText'],
  slide: ['stepSlide', 'stepSlideText'],
  escape: ['stepEscape', 'stepEscapeText'],
};

const STEP_HOMES: Partial<Record<StepId, () => MapId[]>> = { ground: mapsWithSlopes, coffee: mapsWithCoffee, slide: mapsWithSlides };

export interface PadInHand {
  family: GamepadFamily;
  bindings: Bindings | null;
}

export class GuideScreen {
  readonly root: HTMLElement;
  readonly portraits: Record<NeighbourId, HTMLImageElement>;
  onNeighbours: () => void = () => {};
  private readonly sheet: Sheet;
  private readonly tabs: Tabs<Tab>;
  private readonly steps = STEP_IDS.map((id) => ({ id, title: element('h3'), text: element('p'), homes: STEP_HOMES[id] ? element('p', { class: 'homes' }) : null }));
  private readonly devices = element('div', { class: 'devices' });
  private readonly note = element('p', { class: 'note' });
  private readonly basketHow = element('p');
  private readonly fair = new FairList('fair-help-list', 'itemsOption');
  private readonly slap = new FairList('fair-help-list', 'slapsOption');
  private readonly neighbours: HTMLElement;
  private readonly done: TextButton;
  private device: InputDevice = 'keyboard';
  private pad: PadInHand = { family: 'xbox', bindings: null };
  private language: Language = 'gl';

  constructor(onBack: () => void) {
    this.sheet = createSheet('guide', onBack);
    this.root = this.sheet.root;
    this.portraits = Object.fromEntries(
      NEIGHBOUR_IDS.map((id) => [id, element('img', { alt: '', class: 'portrait' })]),
    ) as Record<NeighbourId, HTMLImageElement>;
    this.neighbours = element('div', { class: 'neighbours' });
    const panels: Record<Tab, HTMLElement> = {
      goal: createScrollArea(
        'panel',
        element('ol', { class: 'steps' }, ...this.steps.map(({ id, title, text, homes }) => element('li', { class: 'step', 'data-row': true }, stepDrawing(id), element('div', {}, title, ...(homes ? [homes] : []), text)))),
      ),
      controls: createScrollArea('panel', element('div', { class: 'controls-page' }, this.devices, this.note)),
      fair: createScrollArea('panel', element('div', { class: 'fair-page' }, this.basketHow, this.fair.root, this.slap.root)),
      neighbours: createScrollArea('panel', this.neighbours),
    };
    for (const panel of Object.values(panels)) panel.querySelector('.scrolls')?.setAttribute('data-reads', '');
    this.tabs = createTabs('guide', panels, (tab) => {
      if (tab === 'neighbours') this.onNeighbours();
    });
    this.done = textButton('primary', onBack);
    this.sheet.body.append(this.tabs.root, ...Object.values(panels));
    this.sheet.foot.append(this.done.root);
    this.fair.show(ITEM_IDS);
    this.slap.show(['slap']);
    this.tabs.open('goal');
  }

  open(device: InputDevice, pad: PadInHand | null): void {
    this.device = device;
    if (pad) this.pad = pad;
    this.tabs.open('goal');
    this.refreshControls();
  }

  translate(language: Language): void {
    this.language = language;
    const messages = MESSAGES[language];
    this.sheet.translate(messages.howToPlay, messages.back);
    this.tabs.translate(messages.howToPlay, { goal: messages.guideGoal, controls: messages.guideControls, fair: messages.mischief, neighbours: messages.guideNeighbours });
    for (const { id, title, text, homes } of this.steps) {
      const [heading, words] = STEP_TEXTS[id];
      setText(title, messages[heading]);
      setText(text, messages[words]);
      if (homes) setText(homes, fill(messages.neighbourHomes, { homes: this.namesOf(STEP_HOMES[id]!()) }));
    }
    setText(this.basketHow, messages.basketHow);
    this.fair.translate(language);
    this.slap.translate(language);
    setText(this.note, messages.visualNote);
    this.done.say(messages.done);
    this.refreshControls();
    this.refreshNeighbours();
  }

  private refreshControls(): void {
    const messages = MESSAGES[this.language];
    const key = (text: string): HTMLElement => element('kbd', {}, text);
    const pad = (action: PadAction): Node[] => labelsInUse(this.pad.family, this.pad.bindings, action).map((label) => padKey(label, messages));
    const words = (...names: (keyof Messages)[]): Node[] => names.map((name) => element('em', {}, messages[name]));
    const rows: Row[] = [
      { label: 'move', keyboard: () => [key(messages.arrows), key('WASD')], gamepad: () => words('padAny'), touch: () => words('swipe', 'floatingStick') },
      { label: 'brake', keyboard: () => words('padRelease'), gamepad: () => words('padRelease'), touch: () => words('hold') },
      { label: 'jump', keyboard: () => [key(messages.space)], gamepad: () => pad('jump'), touch: () => words('tap', 'jumpButton') },
      { label: 'use', keyboard: () => [key('E'), key(messages.shiftKey)], gamepad: () => pad('act'), touch: () => words('useButton') },
      { label: 'useItem', keyboard: () => [key('Q')], gamepad: () => pad('item'), touch: () => words('useButton') },
      { label: 'pause', keyboard: () => [key('Esc'), key('P')], gamepad: () => pad('pause'), touch: () => [icon(ICONS.pause)] },
    ];
    const names: Record<InputDevice, string> = { keyboard: messages.keyboard, gamepad: messages.gamepad, touch: messages.touch };
    const others = (['touch', 'keyboard', 'gamepad'] as const).filter((device) => device !== this.device);
    const order = [this.device, ...others];
    this.devices.replaceChildren(
      ...order.map((device) =>
        element(
          'section',
          { class: `device ${device === this.device ? 'in-use' : ''}`, 'data-row': true },
          element('h3', {}, names[device]),
          element(
            'dl',
            {},
            ...rows.map((row) => {
              const keys = row[device]();
              const joined = keys.flatMap((node, index) => (index ? [element('span', { class: 'or' }, messages.or), node] : [node]));
              return element('div', {}, element('dt', {}, messages[row.label]), element('dd', {}, ...joined));
            }),
          ),
          ...(device === 'touch' ? [element('p', { class: 'note' }, messages.oneHandNote), element('p', { class: 'note' }, messages.twoHandsNote)] : []),
        ),
      ),
    );
  }

  private namesOf(maps: readonly MapId[]): string {
    return maps.map((map) => mapText(map, this.language).name).join(', ');
  }

  private refreshNeighbours(): void {
    const messages = MESSAGES[this.language];
    this.neighbours.replaceChildren(
      ...NEIGHBOUR_GROUPS.map(({ label, members }) =>
        element(
          'section',
          {},
          element('h3', {}, messages[label]),
          element('ul', {}, ...members.map((id) => this.neighbourCard(id, messages))),
        ),
      ),
    );
  }

  private neighbourCard(id: NeighbourId, messages: Messages): HTMLElement {
    const text = neighbourText(id, this.language);
    const verbs = verbsFor(id).map((verb) => element('span', { class: `verb verb-${verb}` }, icon(ICONS[VERBS[verb].icon]), messages[VERBS[verb].label]));
    const homes = this.namesOf(homesOf(id));
    return element(
      'li',
      { class: 'neighbour', 'data-row': true },
      element('span', { class: 'neighbour-picture' }, this.portraits[id]),
      element(
        'div',
        {},
        element('h4', {}, text?.name ?? id),
        element('p', { class: 'neighbour-line' }, text?.line ?? ''),
        element('p', { class: 'homes' }, fill(messages.neighbourHomes, { homes })),
        element('p', {}, text?.how ?? ''),
        element('p', { class: 'verbs' }, ...verbs),
      ),
    );
  }
}
