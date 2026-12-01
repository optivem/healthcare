export type Lang = 'en' | 'sr';
export type Theme = 'light' | 'dark';

const LANG_KEY = 'healthcare.lang';
const THEME_KEY = 'healthcare.theme';

function isLang(v: unknown): v is Lang {
  return v === 'en' || v === 'sr';
}

function isTheme(v: unknown): v is Theme {
  return v === 'light' || v === 'dark';
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage unavailable (private mode); the choice lasts for this page only
  }
}

/** Query params (?language= is an alias of ?lang=) win over localStorage and are saved, so tests and links can set them. */
export function initialPrefs(): { lang: Lang; theme: Theme } {
  const params = new URLSearchParams(window.location.search);
  const qLang = params.get('lang') ?? params.get('language');
  const qTheme = params.get('theme');
  if (isLang(qLang)) write(LANG_KEY, qLang);
  if (isTheme(qTheme)) write(THEME_KEY, qTheme);

  const storedLang = read(LANG_KEY);
  const storedTheme = read(THEME_KEY);
  return {
    lang: isLang(storedLang) ? storedLang : 'en', // English when nothing is saved
    theme: isTheme(storedTheme) ? storedTheme : 'light', // light by default whatever the OS setting; dark is opt-in via the toggle
  };
}

export function saveLang(lang: Lang): void {
  write(LANG_KEY, lang);
}

export function saveTheme(theme: Theme): void {
  write(THEME_KEY, theme);
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function applyLang(lang: Lang): void {
  document.documentElement.lang = lang === 'sr' ? 'sr-Cyrl' : lang;
}
