import { DE, EN, ES, FR } from './i18n-strings.js';

/**
 * The native language is both the interface language and the language of every gloss on the doors.
 * Messages are keyed by their Chinese source text, gettext style: Chinese is the original, so a missing
 * translation shows Chinese rather than a key. `{name}` placeholders are filled from `params`.
 * The WeChat edition never switches language, so it keeps reading the Chinese originals.
 */
export const NATIVE_LANGUAGES = Object.freeze([
  { id: 'zh', label: '中文', locale: 'zh-CN' },
  { id: 'en', label: 'English', locale: 'en' },
  { id: 'es', label: 'Español', locale: 'es' },
  { id: 'de', label: 'Deutsch', locale: 'de' },
  { id: 'fr', label: 'Français', locale: 'fr' },
]);

const TABLES = { en: EN, es: ES, de: DE, fr: FR };

/** Names of the languages as written in each interface language. */
const LANGUAGE_NAMES = {
  zh: { zh: '中文', en: '英语', de: '德语', es: '西班牙语', fr: '法语' },
  en: { zh: 'Chinese', en: 'English', de: 'German', es: 'Spanish', fr: 'French' },
  es: { zh: 'chino', en: 'inglés', de: 'alemán', es: 'español', fr: 'francés' },
  de: { zh: 'Chinesisch', en: 'Englisch', de: 'Deutsch', es: 'Spanisch', fr: 'Französisch' },
  fr: { zh: 'chinois', en: 'anglais', de: 'allemand', es: 'espagnol', fr: 'français' },
};

let current = 'zh';

export function setNativeLanguage(id) {
  current = NATIVE_LANGUAGES.some((language) => language.id === id) ? id : 'zh';
  return current;
}

export function nativeLanguage() {
  return current;
}

export function nativeLocale(id = current) {
  return NATIVE_LANGUAGES.find((language) => language.id === id)?.locale ?? 'zh-CN';
}

/** A browser language such as `es-MX` picks Spanish (`de-AT` German, `fr-CA` French); anything without a translation gets English. */
export function guessNativeLanguage(locales = []) {
  for (const locale of locales) {
    const prefix = String(locale).toLowerCase().split(/[-_]/)[0];
    if (NATIVE_LANGUAGES.some((language) => language.id === prefix)) return prefix;
  }
  return 'en';
}

export function languageName(id, native = current) {
  return LANGUAGE_NAMES[native]?.[id] ?? LANGUAGE_NAMES.zh[id] ?? id;
}

export function tr(source, params, language = current) {
  const text = (language !== 'zh' && TABLES[language]?.[source]) || source;
  return params ? text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match)) : text;
}

/** Whether a message has a translation, for tests that keep the tables complete. */
export function hasTranslation(source, language) {
  return Boolean(TABLES[language]?.[source]);
}

export const TRANSLATED = Object.keys(TABLES);

/** CEFR banks are named by language and level; the older Chinese-only banks keep their own names. */
export function bankLabel(bank) {
  if (bank.mix) return bank.parts.map(bankLabel).join(' + ');
  if (!bank.level || !bank.language) return tr(bank.label);
  const name = languageName(bank.language);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${bank.level}`;
}
