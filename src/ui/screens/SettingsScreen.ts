import { type Language, LANGUAGE_NAMES, LANGUAGES } from '../../i18n/languages';
import type { Messages } from '../../i18n/messages';
import { HANDS_CHOICES, type HandsChoice, MOTION_CHOICES, type MotionChoice, type Settings } from '../../storage/profile';
import { type Choice, createChoice } from '../choice';
import { element, setText } from '../dom';
import { createSlider, createToggle } from '../fields';
import { createScrollArea } from '../scrollArea';
import { createSheet, type Sheet, type TextButton, textButton } from '../sheet';

export interface SettingsActions {
  change(change: Partial<Settings>): void;
  setUpGamepad(): void;
  toggleFullscreen(): void;
  back(): void;
}

export class SettingsScreen {
  readonly root: HTMLElement;
  private readonly sheet: Sheet;
  private readonly language: Choice<Language>;
  private readonly hands: Choice<HandsChoice>;
  private readonly handsNote = element('p', { class: 'note' });
  private readonly mischiefTitle = element('h3');
  private readonly slaps = createToggle('slaps', (slaps) => this.actions.change({ slaps }));
  private readonly slapsNote = element('p', { class: 'note' });
  private readonly items = createToggle('items', (items) => this.actions.change({ items }));
  private readonly itemsNote = element('p', { class: 'note' });
  private readonly bestsApart = element('p', { class: 'note' });
  private readonly fromNextRace = element('p', { class: 'note', role: 'status', hidden: true });
  private readonly motion: Choice<MotionChoice>;
  private readonly soundTitle = element('h3');
  private readonly effects = createSlider('effects', (effects) => this.actions.change({ effects }));
  private readonly music = createSlider('music', (music) => this.actions.change({ music }));
  private readonly mute = createToggle('muted', (muted) => this.actions.change({ muted }));
  private readonly leftHanded = createToggle('left-handed', (leftHanded) => this.actions.change({ leftHanded }));
  private readonly vibration = createToggle('vibration', (vibration) => this.actions.change({ vibration }));
  private readonly screenTitle = element('h3');
  private readonly screenGroup: HTMLElement;
  private readonly fullscreen: TextButton;
  private readonly padTitle = element('h3');
  private readonly padName = element('p', { class: 'note' });
  private readonly padGroup: HTMLElement;
  private readonly pad: TextButton;
  private readonly done: TextButton;
  private messages: Messages | null = null;

  constructor(private readonly actions: SettingsActions) {
    this.sheet = createSheet('settings', actions.back);
    this.root = this.sheet.root;
    this.language = createChoice('language', LANGUAGES, 'short', (language) => actions.change({ language }));
    this.hands = createChoice('hands', HANDS_CHOICES, 'short', (hands) => actions.change({ hands }));
    this.motion = createChoice('motion', MOTION_CHOICES, 'short', (motion) => actions.change({ motion }));
    this.fullscreen = textButton('secondary', actions.toggleFullscreen);
    this.pad = textButton('secondary', actions.setUpGamepad);
    this.done = textButton('primary', actions.back);
    this.screenGroup = element('section', { class: 'group', 'data-row': true }, this.screenTitle, this.fullscreen.root);
    this.padGroup = element('section', { class: 'group', 'data-row': true }, this.padTitle, this.padName, this.pad.root);
    this.sheet.body.append(
      createScrollArea(
        'panel',
        element(
          'div',
          { class: 'settings-grid' },
          this.language.root,
          element('section', { class: 'group' }, this.soundTitle, this.effects.root, this.music.root, this.mute.root),
          element('section', { class: 'group' }, this.hands.root, this.handsNote, this.leftHanded.root, this.vibration.root),
          element('section', { class: 'group' }, this.mischiefTitle, this.slaps.root, this.slapsNote, this.items.root, this.itemsNote, this.bestsApart, this.fromNextRace),
          this.motion.root,
          this.screenGroup,
          this.padGroup,
        ),
      ),
    );
    this.sheet.foot.append(this.done.root);
  }

  translate(messages: Messages): void {
    this.messages = messages;
    this.sheet.translate(messages.settings, messages.back);
    this.language.translate(messages.language, LANGUAGE_NAMES);
    this.hands.translate(messages.hands, { auto: messages.autoHands, one: messages.oneHand, two: messages.twoHands });
    this.motion.translate(messages.motion, { auto: messages.autoMotion, full: messages.fullMotion, calm: messages.calmMotion });
    setText(this.soundTitle, messages.sound);
    this.effects.translate(messages.effectsVolume);
    this.music.translate(messages.musicVolume);
    this.mute.translate(messages.mute);
    this.leftHanded.translate(messages.leftHanded);
    this.vibration.translate(messages.vibration);
    setText(this.mischiefTitle, messages.mischief);
    this.slaps.translate(messages.slapsOption);
    setText(this.slapsNote, messages.slapsNote);
    this.items.translate(messages.itemsOption);
    setText(this.itemsNote, messages.itemsNote);
    setText(this.bestsApart, messages.bestsApart);
    setText(this.fromNextRace, messages.fromNextRace);
    setText(this.screenTitle, messages.screen);
    setText(this.padTitle, messages.gamepad);
    this.pad.say(messages.setUpGamepad);
    this.done.say(messages.done);
  }

  show(settings: Settings, isRaceOn: boolean): void {
    this.fromNextRace.hidden = !isRaceOn;
    this.slaps.set(settings.slaps);
    this.items.set(settings.items);
    this.language.set(settings.language);
    this.hands.set(settings.hands);
    this.motion.set(settings.motion);
    this.effects.set(settings.effects);
    this.music.set(settings.music);
    this.mute.set(settings.muted);
    this.leftHanded.set(settings.leftHanded);
    this.vibration.set(settings.vibration);
    if (!this.messages) return;
    const notes: Record<HandsChoice, string> = {
      auto: this.messages.autoHandsNote,
      one: this.messages.oneHandNote,
      two: this.messages.twoHandsNote,
    };
    setText(this.handsNote, notes[settings.hands]);
  }

  showScreen(canFill: boolean, isFull: boolean): void {
    this.screenGroup.hidden = !canFill;
    if (this.messages) this.fullscreen.say(isFull ? this.messages.leaveFullScreen : this.messages.fillScreen);
  }

  showGamepad(name: string | null): void {
    this.padGroup.hidden = name === null;
    setText(this.padName, name ?? '');
  }
}
