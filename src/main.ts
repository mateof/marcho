import './style.css';

const STATUS: Record<string, string> = {
  gl: 'En desenvolvemento. Aínda non se pode xogar.',
  es: 'En desarrollo. Todavía no se puede jugar.',
  en: 'In development. Not playable yet.',
};

const language = navigator.languages.map((tag) => tag.slice(0, 2)).find((code) => code in STATUS) ?? 'gl';
document.documentElement.lang = language;
document.querySelector('#status')!.textContent = STATUS[language];
