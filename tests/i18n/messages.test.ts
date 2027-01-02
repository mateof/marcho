import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PEOPLE, PERSON_IDS } from '../../src/characters/people';
import { BUBBLES, bubbleText, PLACES, speechOf } from '../../src/i18n/bubbles';
import { fill, formatClock, formatTime } from '../../src/i18n/format';
import { LANGUAGES, preferredLanguage } from '../../src/i18n/languages';
import { mapText } from '../../src/i18n/maps';
import { MESSAGES } from '../../src/i18n/messages';
import { NEIGHBOUR_IDS, neighbourName, neighbourText } from '../../src/i18n/neighbours';
import { personText, pieceName } from '../../src/i18n/people';
import { glyphFor } from '../../src/lettering/glyphs';
import { rulesOf } from '../../src/sim/maps';
import { MAP_IDS, type MapId } from '../../src/sim/types';
import { homesOf } from '../../src/shell/neighbours';
import { PIECES, SLOTS } from '../../src/shell/outfits';

const SOURCES = new URL('../../src/', import.meta.url);
const ONLY_IN_BODY_TEXT = '{}…«»;_';
const placeholders = (text: string): string[] => [...text.matchAll(/\{\w+\}/g)].map(([name]) => name).sort();

describe('messages', () => {
  it.each(LANGUAGES)('has every text written in %s, with the same gaps to fill', (language) => {
    expect(Object.keys(MESSAGES[language]).sort()).toEqual(Object.keys(MESSAGES.gl).sort());
    for (const [key, text] of Object.entries(MESSAGES[language])) {
      expect(text.trim(), key).not.toBe('');
      expect(text, key).not.toContain('\u2014');
      expect(placeholders(text), key).toEqual(placeholders(MESSAGES.gl[key as keyof typeof MESSAGES.gl]));
    }
  });

  it.each(LANGUAGES)('can letter every text in %s with its own typeface', (language) => {
    const texts = [
      ...Object.values(MESSAGES[language]),
      ...NEIGHBOUR_IDS.map((id) => neighbourName(id, language)),
      ...PERSON_IDS.map((id) => PEOPLE[id].name),
      ...MAP_IDS.map((id) => mapText(id, language).name),
    ];
    const missing = [...new Set(texts.join('').toUpperCase())].filter(
      (character) => !` ${ONLY_IN_BODY_TEXT}`.includes(character) && glyphFor(character) === undefined,
    );
    expect(missing).toEqual([]);
  });

  it('takes the first supported language of the browser', () => {
    expect(preferredLanguage(['fr-FR', 'gl-ES', 'en'])).toBe('gl');
    expect(preferredLanguage(['es-MX'])).toBe('es');
    expect(preferredLanguage(['en-GB'])).toBe('en');
    expect(LANGUAGES).toContain(preferredLanguage([]));
  });
});

describe('neighbour texts', () => {
  it('tell the thirty-eight neighbours apart', () => {
    expect(NEIGHBOUR_IDS).toHaveLength(38);
  });

  it.each(LANGUAGES)('explain in %s who each one is and how to get past', (language) => {
    for (const id of NEIGHBOUR_IDS) {
      const text = neighbourText(id, language);
      for (const part of ['name', 'line', 'how', 'hint', 'hit'] as const) {
        expect(text?.[part]?.trim(), `${id} ${part}`).toBeTruthy();
        expect(text?.[part], `${id} ${part}`).not.toContain('\u2014');
      }
    }
  });

  it.each([['chestnut', /casta[ñn]a|chestnut/i], ['loaf', /\bbolo\b|bollo|loaf/i]] as const)('only offer a %s to throw where there is one', (carried, name) => {
    const givesIt = (map: MapId): boolean => carried === 'chestnut' || rulesOf(map).cast.town.flat().includes('remedios');
    for (const language of LANGUAGES) {
      const offering = NEIGHBOUR_IDS.filter((id) => Object.values(neighbourText(id, language)!).some((text) => name.test(text)));
      expect(offering, language).not.toEqual([]);
      for (const id of offering) expect(homesOf(id).filter((map) => !givesIt(map)), `${id} ${language}`).toEqual([]);
    }
  });

  it.each(LANGUAGES)('ask in %s to wait for the forge to die down, never for its blaze', (language) => {
    expect(neighbourText('ferreiro', language)?.hint).toBe(neighbourText('pementos', language)?.hint);
  });

  it('never say that the bauble comes downhill, because it also rolls on the flat', () => {
    for (const language of LANGUAGES) expect(neighbourText('bola', language)?.hint).not.toMatch(/abaixo|abajo|down/i);
  });

  it.each(LANGUAGES)('tell in %s how to get away from everybody who takes you along', (language) => {
    for (const id of ['peliqueiro', 'guia']) expect(neighbourText(id, language)?.how, id).toMatch(/nun cruce, empuxa|en un cruce, empuja|at a crossing, push/);
  });

  it('send nobody to a nook, because the maze has none', () => {
    for (const language of LANGUAGES) for (const id of NEIGHBOUR_IDS) expect(neighbourText(id, language)?.how, id).not.toMatch(/recuncho|rinc[oó]n|nook/i);
  });

  it('never call Quico a fool', () => {
    for (const language of LANGUAGES) expect(JSON.stringify(neighbourText('quico', language))).not.toMatch(/\b(tont[oa]|parvo|fool|silly)\b/i);
  });

  it('say nothing about somebody they do not know', () => {
    expect(neighbourText('lobishome', 'gl')).toBeNull();
    expect(neighbourText('toString', 'gl')).toBeNull();
    expect(neighbourName('lobishome', 'gl')).toBe('');
  });
});

describe('bubbles', () => {
  it.each(LANGUAGES)('have every line and place in %s', (language) => {
    expect(Object.keys(BUBBLES[language])).toEqual(Object.keys(BUBBLES.gl));
    expect(Object.keys(PLACES[language])).toEqual(Object.keys(PLACES.gl));
  });

  it('shout to the dogs in Galician whatever the language', () => {
    const [key] = Object.entries(BUBBLES.gl).find(([, text]) => text === 'Pasa, can!') ?? [''];
    for (const language of LANGUAGES) expect(bubbleText(key, {}, language)).toBe('Pasa, can!');
  });

  it('name the quarter where Chelo is going', () => {
    expect(LANGUAGES.map((language) => speechOf('vanTo', 'peirao', language))).toEqual(['Vou para o Peirao!', '¡Voy para el Muelle!', 'Heading to the Pier!']);
  });

  it('are all said by somebody', () => {
    const files = readdirSync(SOURCES, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts') && !name.endsWith('bubbles.ts'));
    const code = files.map((name) => readFileSync(new URL(name, SOURCES), 'utf8')).join('\n');
    expect(Object.keys(BUBBLES.gl).filter((id) => !code.includes(`'${id}'`))).toEqual([]);
  });

  it('wish luck to the stained player in the right gender', () => {
    expect(LANGUAGES.map((language) => bubbleText('luckyDaughter', {}, language))).toEqual(['Iso dá sorte, filliña!', '¡Eso da suerte, hija!', "That's good luck, my dear!"]);
    expect(LANGUAGES.map((language) => bubbleText('luckySon', {}, language))).toEqual(['Iso dá sorte, filliño!', '¡Eso da suerte, hijo!', "That's good luck, my dear!"]);
  });

  it('stay empty for a line that is not written', () => {
    expect(bubbleText('nothing', {}, 'gl')).toBe('');
  });
});

describe('people and clothes', () => {
  it.each(LANGUAGES)('have a trade, a line and a name for each piece in %s', (language) => {
    for (const id of PERSON_IDS) {
      const { trade, line } = personText(id, language);
      expect(trade && line, id).toBeTruthy();
    }
    for (const slot of SLOTS) {
      const names = PIECES[slot].map((id) => pieceName(slot, id, language));
      expect(new Set(names).size, slot).toBe(names.length);
    }
  });

  it('fall back to the identifier of a piece without a name', () => {
    expect(pieceName('head', 'crown', 'en')).toBe('Crown');
  });
});

describe('formats', () => {
  it('write tenths without rounding up to sixty seconds', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(59.99)).toBe('0:59.9');
    expect(formatTime(97.33)).toBe('1:37.3');
  });

  it('write a clock that does not go below zero', () => {
    expect(formatClock(-3)).toBe('0:00');
    expect(formatClock(72.9)).toBe('1:12');
  });

  it('fill the gaps they know', () => {
    expect(fill('{name}: {seconds} s', { name: 'Suso', seconds: 20 })).toBe('Suso: 20 s');
  });

  it('warns in few words, in every language', () => {
    for (const language of LANGUAGES) for (const id of NEIGHBOUR_IDS) expect(neighbourText(id, language)!.hint.length, `${id} ${language}`).toBeLessThanOrEqual(34);
  });
});
