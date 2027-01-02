import './ui/styles.css';
import { wakeSoundHardware } from './audio/GameAudio';
import { createGameView } from './game/createGameView';
import { speechOf } from './i18n/bubbles';
import { MESSAGES } from './i18n/messages';
import { preferredLanguage } from './i18n/languages';
import { loadFont } from './lettering/loadFont';
import { onlineAccess } from './net/trebello';
import { Shell } from './shell/Shell';
import { ProfileStore } from './storage/profile';
import { button, element } from './ui/dom';

function hasWebGl(): boolean {
  const probe = document.createElement('canvas').getContext('webgl2');
  probe?.getExtension('WEBGL_lose_context')?.loseContext();
  return probe !== null;
}

function showFailure(overlay: HTMLElement, text: string, tryAgain?: string): void {
  const retry = tryAgain ? [button('primary', () => location.reload(), element('span', {}, tryAgain))] : [];
  overlay.replaceChildren(element('section', { class: 'screen dialog', role: 'alert' }, element('div', { class: 'dialog-box' }, element('p', {}, text), ...retry)));
}

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene');
  const overlay = document.querySelector<HTMLElement>('#overlay');
  if (!canvas || !overlay) throw new Error('The page has no scene or overlay');
  wakeSoundHardware();
  const store = new ProfileStore(preferredLanguage(navigator.languages));
  const { noWebgl, loadFailed, tryAgain } = MESSAGES[store.profile.settings.language];
  await loadFont().catch((error: unknown) => console.warn('The lettering could not load', error));
  if (!hasWebGl()) {
    showFailure(overlay, noWebgl);
    return;
  }
  try {
    const view = createGameView(canvas, { speech: (id, place) => speechOf(id, place, store.profile.settings.language) });
    new Shell(view, canvas, overlay, store, onlineAccess()).start();
  } catch (error) {
    console.error('The game could not start', error);
    showFailure(overlay, loadFailed, tryAgain);
  }
}

void boot();
