export const LANGUAGES = ['gl', 'es', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<Language, string> = { gl: 'Galego', es: 'Español', en: 'English' };

export function preferredLanguage(tags: readonly string[]): Language {
  for (const tag of tags) {
    const found = LANGUAGES.find((language) => tag.toLowerCase().split('-')[0] === language);
    if (found) return found;
  }
  return 'gl';
}

export function pageLanguage(): Language {
  return preferredLanguage([document.documentElement.lang]);
}
