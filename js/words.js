import { CEFR_BANKS, LANGUAGES } from './cefr-words.js';
import { CHINESE, CHINESE_BANKS } from './zh-words.js';
import { wordKey } from './word-key.js';
export { LANGUAGES, CEFR_LEVELS } from './cefr-words.js';

import { EXAM_BANKS } from './exam-words.js';

/** Every word has one short sense for a clear door choice. Exam banks are practice selections. */
export const WORD_BANKS = [
  {
    id: 'everyday', label: '日常入门', description: '熟悉的生活词汇',
    words: [
      { word: 'apple', meaning: '苹果', partOfSpeech: 'noun' },
      { word: 'book', meaning: '书', partOfSpeech: 'noun' },
      { word: 'chair', meaning: '椅子', partOfSpeech: 'noun' },
      { word: 'window', meaning: '窗户', partOfSpeech: 'noun' },
      { word: 'garden', meaning: '花园', partOfSpeech: 'noun' },
      { word: 'friend', meaning: '朋友', partOfSpeech: 'noun' },
      { word: 'morning', meaning: '早晨', partOfSpeech: 'noun' },
      { word: 'family', meaning: '家庭', partOfSpeech: 'noun' },
      { word: 'happy', meaning: '快乐的', partOfSpeech: 'adjective' },
      { word: 'quiet', meaning: '安静的', partOfSpeech: 'adjective' },
      { word: 'warm', meaning: '温暖的', partOfSpeech: 'adjective' },
      { word: 'small', meaning: '小的', partOfSpeech: 'adjective' },
      { word: 'clean', meaning: '干净的', partOfSpeech: 'adjective' },
      { word: 'read', meaning: '阅读', partOfSpeech: 'verb' },
      { word: 'write', meaning: '书写', partOfSpeech: 'verb' },
      { word: 'listen', meaning: '倾听', partOfSpeech: 'verb' },
      { word: 'open', meaning: '打开', partOfSpeech: 'verb' },
      { word: 'smile', meaning: '微笑', partOfSpeech: 'verb' },
      { word: 'walk', meaning: '步行', partOfSpeech: 'verb' },
    ],
  },
  {
    id: 'travel', label: '旅行探索', description: '路途与冒险常见词',
    words: [
      { word: 'journey', meaning: '旅程', partOfSpeech: 'noun' },
      { word: 'bridge', meaning: '桥', partOfSpeech: 'noun' },
      { word: 'corner', meaning: '角落', partOfSpeech: 'noun' },
      { word: 'route', meaning: '路线', partOfSpeech: 'noun' },
      { word: 'ticket', meaning: '票', partOfSpeech: 'noun' },
      { word: 'shelter', meaning: '庇护所', partOfSpeech: 'noun' },
      { word: 'map', meaning: '地图', partOfSpeech: 'noun' },
      { word: 'danger', meaning: '危险', partOfSpeech: 'noun' },
      { word: 'distant', meaning: '遥远的', partOfSpeech: 'adjective' },
      { word: 'narrow', meaning: '狭窄的', partOfSpeech: 'adjective' },
      { word: 'crowded', meaning: '拥挤的', partOfSpeech: 'adjective' },
      { word: 'steep', meaning: '陡峭的', partOfSpeech: 'adjective' },
      { word: 'safe', meaning: '安全的', partOfSpeech: 'adjective' },
      { word: 'travel', meaning: '旅行', partOfSpeech: 'verb' },
      { word: 'follow', meaning: '跟随', partOfSpeech: 'verb' },
      { word: 'escape', meaning: '逃脱', partOfSpeech: 'verb' },
      { word: 'arrive', meaning: '到达', partOfSpeech: 'verb' },
      { word: 'explore', meaning: '探索', partOfSpeech: 'verb' },
      { word: 'notice', meaning: '注意到', partOfSpeech: 'verb' },
    ],
  },
  {
    id: 'challenge', label: '进阶挑战', description: '需要多想一步的词',
    words: [
      { word: 'courage', meaning: '勇气', partOfSpeech: 'noun' },
      { word: 'effort', meaning: '努力', partOfSpeech: 'noun' },
      { word: 'obstacle', meaning: '障碍', partOfSpeech: 'noun' },
      { word: 'signal', meaning: '信号', partOfSpeech: 'noun' },
      { word: 'secret', meaning: '秘密', partOfSpeech: 'noun' },
      { word: 'shadow', meaning: '影子', partOfSpeech: 'noun' },
      { word: 'bargain', meaning: '便宜货', partOfSpeech: 'noun' },
      { word: 'witness', meaning: '目击者', partOfSpeech: 'noun' },
      { word: 'fragile', meaning: '易碎的', partOfSpeech: 'adjective' },
      { word: 'reliable', meaning: '可靠的', partOfSpeech: 'adjective' },
      { word: 'awkward', meaning: '尴尬的', partOfSpeech: 'adjective' },
      { word: 'urgent', meaning: '紧急的', partOfSpeech: 'adjective' },
      { word: 'steady', meaning: '稳定的', partOfSpeech: 'adjective' },
      { word: 'hesitate', meaning: '犹豫', partOfSpeech: 'verb' },
      { word: 'pursue', meaning: '追求', partOfSpeech: 'verb' },
      { word: 'survive', meaning: '幸存', partOfSpeech: 'verb' },
      { word: 'whisper', meaning: '低声说', partOfSpeech: 'verb' },
      { word: 'vanish', meaning: '消失', partOfSpeech: 'verb' },
      { word: 'refuse', meaning: '拒绝', partOfSpeech: 'verb' },
    ],
  },
  ...EXAM_BANKS,
  ...CEFR_BANKS,
];

function uniqueWords(banks) {
  const seen = new Set();
  return banks.flatMap(bank => bank.words).filter(entry => {
    const key = wordKey(entry);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
// Legacy mixed review stays English; a run never mixes languages.
export const WORDS = uniqueWords(WORD_BANKS.filter(bank => !bank.language || bank.language === 'en'));
export const ALL_WORDS = uniqueWords(WORD_BANKS);
export const BANK_INFO = [
  ...WORD_BANKS.map(bank => ({ ...bank, language: bank.language || 'en', count: bank.words.length })),
  { id: 'mixed', language: 'en', label: '英语综合复习', description: '英语词库混合', count: WORDS.length, words: WORDS },
];
/** Every language a bank can teach. `LANGUAGES` stays the list for Chinese speakers, who are not offered Chinese. */
export const TARGET_LANGUAGES = [...LANGUAGES, CHINESE];

const glossed = new Map();
/**
 * The banks a player can study in their native language: never their own language, and only banks with a gloss
 * in that language for every word. Chinese speakers keep every existing bank; for everyone else `meaning` is
 * filled in from the native-language gloss, so the game rules work unchanged.
 */
export function banksFor(native = 'zh') {
  if (native === 'zh') return BANK_INFO;
  if (!glossed.has(native)) {
    glossed.set(native, [...CEFR_BANKS, ...CHINESE_BANKS]
      .filter((bank) => bank.language !== native && bank.words.every((entry) => entry.meanings?.[native]))
      .map((bank) => {
        const words = bank.words.map((entry) => ({ ...entry, meaning: entry.meanings[native] }));
        return { ...bank, words, count: words.length };
      }));
  }
  return glossed.get(native);
}

/** A bank for this native language at the given CEFR level, falling back to its first bank. */
export function defaultBankFor(native = 'zh', level = 'A1') {
  const banks = banksFor(native);
  return (banks.find((bank) => bank.level === level && bank.language === (native === 'zh' ? 'en' : 'zh')) || banks.find((bank) => bank.level === level) || banks[0])?.id;
}

/**
 * A mixed bank joins two to four CEFR banks in different languages, e.g. `mix:de-A2+es-A1`. Its words keep their
 * own `language`; the engine keeps every question's doors in one language. See docs/混合模式设计.md.
 */
export const MIX_PREFIX = 'mix:';
const lang = (bankId) => bankId.split('-')[0];
export function mixBankId(bankIds) {
  return `${MIX_PREFIX}${[...bankIds].sort((a, b) => lang(a).localeCompare(lang(b))).join('+')}`;
}
export function mixParts(bankId) {
  return typeof bankId === 'string' && bankId.startsWith(MIX_PREFIX) ? bankId.slice(MIX_PREFIX.length).split('+') : null;
}
/** Languages a native speaker can mix: those with CEFR level banks they can study. */
export function mixableLanguages(native = 'zh') {
  return [...new Set(banksFor(native).filter((bank) => bank.level).map((bank) => bank.language))];
}

/**
 * Player-made word lists (iOS full version), registered by the app once loaded. Their words have no part of speech;
 * the engine then skips the part rule. A list is playable only in the native language its meanings are written in.
 */
export const CUSTOM_PREFIX = 'custom:';
let customBanks = new Map();
export function setCustomBanks(lists = []) {
  customBanks = new Map(lists.map((list) => {
    const words = list.entries.map(({ word, meaning }) => ({ word, meaning, language: list.language }));
    return [list.id, { id: list.id, custom: true, label: list.name, language: list.language, native: list.native, words, count: words.length }];
  }));
}
export function customBanksFor(native = 'zh') {
  return [...customBanks.values()].filter((bank) => bank.native === native);
}

const mixes = new Map();
/** Any playable bank for this native language, including mixes and custom lists; undefined when it does not exist. */
export function findBank(bankId, native = 'zh') {
  if (typeof bankId === 'string' && bankId.startsWith(CUSTOM_PREFIX)) {
    const bank = customBanks.get(bankId);
    return bank?.native === native ? bank : undefined;
  }
  const parts = mixParts(bankId);
  if (!parts) return banksFor(native).find((item) => item.id === bankId);
  const key = `${native}|${bankId}`;
  if (!mixes.has(key)) {
    const banks = parts.map((id) => banksFor(native).find((item) => item.id === id && item.level));
    const valid = banks.length >= 2 && banks.length <= 4 && banks.every(Boolean)
      && new Set(banks.map((item) => item.language)).size === banks.length && mixBankId(parts) === bankId;
    const words = valid ? banks.flatMap((item) => item.words) : [];
    mixes.set(key, valid ? { id: bankId, mix: true, parts: banks, language: banks[0].language, words, count: words.length } : undefined);
  }
  return mixes.get(key);
}

export function bankLanguage(bankId) {
  const first = mixParts(bankId)?.[0] ?? bankId;
  const bank = BANK_INFO.find((item) => item.id === first) || CHINESE_BANKS.find((item) => item.id === first) || customBanks.get(first);
  return TARGET_LANGUAGES.find((language) => language.id === bank?.language) || LANGUAGES[0];
}
export function wordsForBank(bankId, native = 'zh') {
  const bank = findBank(bankId, native);
  if (!bank) throw new Error(`Unknown word bank: ${bankId}`);
  return bank.words;
}
/** Saved word keys mapped back to entries glossed in this native language. */
export function wordIndex(native = 'zh') {
  return new Map(uniqueWords(banksFor(native)).map((entry) => [wordKey(entry), entry]));
}
