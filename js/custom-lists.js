import { CUSTOM_PREFIX } from './words.js';

/**
 * Player-made word lists (iOS full version, see docs/1.1-完整版设计.md). Parsing and checks are pure; load and save
 * tolerate blocked storage like the profile does. A list is { id, name, language, native, entries, updatedAt },
 * where `language` is the language being learned and `native` the language its meanings are written in.
 */
export const LISTS_KEY = 'word-hop:lists';
export const LIST_LIMITS = Object.freeze({ minWords: 20, maxWords: 2000, maxLists: 50, maxCells: 32, maxName: 24 });

/** Display width: a CJK character takes two cells, like on the door boards. */
export const cells = (text) => [...text].reduce((sum, ch) => sum + (/[　-鿿＀-￯]/u.test(ch) ? 2 : 1), 0);
const clean = (text) => text.replace(/\s+/g, ' ').trim();
const sameKey = (word) => word.toLocaleLowerCase();

/** Splits one line into word and meaning, or null. Explicit separators win; otherwise a change of script, then the first space. */
export function splitLine(line) {
  const text = line.trim();
  if (!text) return null;
  const csv = text.match(/^"((?:[^"]|"")*)"\s*[,，]\s*(.+)$/u);
  if (csv) return pair(csv[1].replace(/""/g, '"'), csv[2].replace(/^"((?:[^"]|"")*)"$/u, (_, inner) => inner.replace(/""/g, '"')), false);
  for (const separator of ['\t', ' = ', '=', ' - ', ' – ', ' — ', '：', ': ', '，', ',', ';', '；']) {
    const at = text.indexOf(separator);
    if (at > 0) return pair(text.slice(0, at), text.slice(at + separator.length));
  }
  // `ice cream 冰淇淋` and `冰淇淋 ice cream`: split where the script changes, so multi-word phrases stay whole.
  const toHan = text.match(/^([^\p{Script=Han}]+?)\s+(\p{Script=Han}.*)$/u);
  if (toHan) return pair(toHan[1], toHan[2]);
  const fromHan = text.match(/^([\p{Script=Han}·]+)\s+([^\p{Script=Han}].*)$/u);
  if (fromHan) return pair(fromHan[1], fromHan[2]);
  const space = text.search(/\s/);
  return space > 0 ? pair(text.slice(0, space), text.slice(space + 1)) : null;
}
function pair(word, meaning, unquote = true) {
  const strip = (text) => clean(unquote ? text.replace(/^"|"$/g, '') : text);
  const entry = { word: strip(word), meaning: strip(meaning) };
  // Both sides need a letter or digit: `= 苹果` is a stray separator, not the word "=".
  return [entry.word, entry.meaning].every((text) => /[\p{L}\p{N}]/u.test(text)) ? entry : null;
}

const HEADER = /^\s*"?(word|words|term|front|单词|词语|生词|mot|palabra|wort)"?\s*[\t,，=:：;]/iu;

/**
 * Reads pasted text or a CSV/TXT file. Returns the entries to keep and one problem per skipped line:
 * `format` (no meaning found), `long` (too wide for a door) or `duplicate` (the word is already listed).
 */
export function parseEntries(text) {
  const entries = [];
  const problems = [];
  const seen = new Map();
  String(text).replace(/^﻿/, '').split(/\r\n|\r|\n/).forEach((raw, index) => {
    const line = index + 1;
    if (!raw.trim() || (index === 0 && HEADER.test(raw))) return;
    const entry = splitLine(raw);
    if (!entry) { problems.push({ line, text: raw.trim(), reason: 'format' }); return; }
    if (cells(entry.word) > LIST_LIMITS.maxCells || cells(entry.meaning) > LIST_LIMITS.maxCells) { problems.push({ line, text: raw.trim(), reason: 'long' }); return; }
    const key = sameKey(entry.word);
    if (seen.has(key)) { problems.push({ line, text: raw.trim(), reason: 'duplicate', first: seen.get(key) }); return; }
    seen.set(key, line);
    entries.push(entry);
  });
  return { entries, problems };
}

/** Entries back to editable text, one `word<Tab>meaning` per line, so meanings with spaces or commas survive a round trip. */
export function entriesText(entries) {
  return entries.map(({ word, meaning }) => `${word}\t${meaning}`).join('\n');
}

/**
 * What stops a list from being saved, as codes the interface explains: `name`, `language`, `few` (fewer than
 * 20 words or 20 different meanings, too few for a full journey), `many`, `count` (already 50 lists).
 */
export function listErrors({ name, language, native, entries }, { languages = [], listCount = 0, editing = false } = {}) {
  const errors = [];
  if (!clean(name ?? '') || cells(clean(name)) > LIST_LIMITS.maxName * 2) errors.push('name');
  if (!languages.includes(language) || language === native) errors.push('language');
  const meanings = new Set(entries.map((entry) => entry.meaning));
  if (entries.length < LIST_LIMITS.minWords || meanings.size < LIST_LIMITS.minWords) errors.push('few');
  if (entries.length > LIST_LIMITS.maxWords) errors.push('many');
  if (!editing && listCount >= LIST_LIMITS.maxLists) errors.push('count');
  return errors;
}

export function makeList({ id, name, language, native, entries }, { now = Date.now(), newId = () => crypto.randomUUID() } = {}) {
  return { id: id ?? `${CUSTOM_PREFIX}${newId()}`, name: clean(name), language, native, entries: entries.map(({ word, meaning }) => ({ word, meaning })), updatedAt: now };
}

/** Keeps only lists that still pass every check, so an edited or corrupt store cannot break a run. */
export function sanitizeLists(raw) {
  if (!Array.isArray(raw)) return [];
  const ids = new Set();
  return raw.filter((list) => {
    if (!list || typeof list !== 'object' || typeof list.id !== 'string' || !list.id.startsWith(CUSTOM_PREFIX) || ids.has(list.id)) return false;
    if (typeof list.name !== 'string' || typeof list.language !== 'string' || typeof list.native !== 'string' || !Array.isArray(list.entries)) return false;
    const valid = list.entries.every((entry) => typeof entry?.word === 'string' && typeof entry?.meaning === 'string' && entry.word.trim() && entry.meaning.trim());
    if (!valid || listErrors(list, { languages: [list.language], editing: true }).length) return false;
    ids.add(list.id);
    return true;
  }).slice(0, LIST_LIMITS.maxLists).map((list) => ({ ...list, entries: list.entries.map(({ word, meaning }) => ({ word, meaning })), updatedAt: Number(list.updatedAt) || 0 }));
}

export function loadLists(storage = globalThis.localStorage) {
  try { return sanitizeLists(JSON.parse(storage.getItem(LISTS_KEY) || '[]')); } catch { return []; }
}

export function saveLists(lists, storage = globalThis.localStorage) {
  try { storage.setItem(LISTS_KEY, JSON.stringify(lists)); return true; } catch { return false; }
}
