import { wordKey } from './word-key.js';
import { sanitizeClimb } from './climb.js';
/**
 * The personal profile lives in this browser only. Everything here is pure except load/save,
 * which tolerate blocked storage so the game still runs in private windows.
 */
export const PROFILE_KEY = 'word-hop:profile';
const VERSION = 1;
const HISTORY_LIMIT = 12;

export function emptyProfile() {
  return {
    version: VERSION, xp: 0, journeys: 0, questions: 0, firstCorrect: 0, coins: 0, spent: 0, bossesDefeated: 0, perfectJourneys: 0,
    bestStreak: 0, bestScore: {}, bestTier: {}, keepers: {}, biomes: [], achievements: {}, words: {}, history: [],
  };
}

export function normalizeProfile(raw) {
  const base = emptyProfile();
  if (!raw || typeof raw !== 'object' || raw.version !== VERSION) return base;
  return {
    ...base, ...raw,
    bestScore: { ...raw.bestScore }, bestTier: { ...raw.bestTier }, keepers: { ...raw.keepers }, achievements: { ...raw.achievements }, words: { ...raw.words },
    biomes: [...(raw.biomes ?? [])], history: [...(raw.history ?? [])],
  };
}

export function loadProfile(storage = globalThis.localStorage) {
  try { return normalizeProfile(JSON.parse(storage.getItem(PROFILE_KEY) || 'null')); } catch { return emptyProfile(); }
}

export function saveProfile(profile, storage = globalThis.localStorage) {
  try { storage.setItem(PROFILE_KEY, JSON.stringify(profile)); return true; } catch { return false; }
}

/* Level n starts at 50·n·(n−1) XP, so every level needs 100 XP more than the one before. */
const TITLES = [[1, '新手旅人'], [3, '识途小兵'], [5, '词汇向导'], [8, '岔路老手'], [12, '语言探险家'], [16, '万词旅者']];

export function levelFor(xp) {
  let level = 1;
  while (50 * (level + 1) * level <= xp) level += 1;
  const floor = 50 * level * (level - 1);
  return { level, title: TITLES.filter(([from]) => level >= from).at(-1)[1], into: xp - floor, span: 100 * level };
}

/** A word is mastered after three first answers in a row are correct (each journey asks it first at most once). */
export const MASTERY_STREAK = 3;

export function wordStatus(stats) {
  if (!stats?.seen) return 'new';
  if (stats.streak >= MASTERY_STREAK) return 'mastered';
  if (stats.wrong >= 2 && stats.streak === 0) return 'trouble';
  return 'learning';
}

export const STATUS_LABEL = Object.freeze({ trouble: '常错', new: '没学过', learning: '学习中', mastered: '已掌握' });
const NEED = { trouble: 0, new: 1, learning: 2, mastered: 3 };

/** Orders candidate words weakest first; the caller's shuffle keeps ties random. */
export function orderByNeed(profile) {
  return (words) => [...words].sort((a, b) => NEED[wordStatus(profile.words[wordKey(a)])] - NEED[wordStatus(profile.words[wordKey(b)])]);
}

export function troubleWords(profile, words) {
  return words.filter((word) => wordStatus(profile.words[wordKey(word)]) === 'trouble');
}

export function masteredCount(profile) {
  return Object.values(profile.words).filter((stats) => wordStatus(stats) === 'mastered').length;
}

/** `run` is the journey summary built by the game; `profile` is the state after this journey was added. */
export const ACHIEVEMENTS = Object.freeze([
  { id: 'first-journey', name: '初次上路', desc: '完成一局游戏', test: () => true },
  { id: 'perfect', name: '一路全对', desc: '旅程模式首答全部正确', test: (run) => run.modeId !== 'endless' && run.firstTotal > 0 && run.firstCorrect === run.firstTotal },
  { id: 'streak10', name: '十连对', desc: '一趟旅程里连对 10 题', test: (run) => run.bestStreak >= 10 },
  { id: 'boss', name: '说服守门人', desc: '守门人的考题全部答对', test: (run) => run.boss.defeated },
  { id: 'comeback', name: '失而复得', desc: '一趟旅程里复习找回 5 个词', test: (run) => run.recovered >= 5 },
  { id: 'risk-taker', name: '专走险路', desc: '一趟旅程两个岔路口都选险路', test: (run) => run.riskyRoutes >= 2 },
  { id: 'coins50', name: '满载而归', desc: '一趟旅程捡到 50 枚金币', test: (run) => run.coins >= 50 },
  { id: 'brave', name: '迎难而上', desc: '在「挑战」难度完成一局', test: (run) => run.difficultyId === 'hard' },
  { id: 'explorer', name: '走遍四景', desc: '到过全部 4 个场景', test: (run, profile) => profile.biomes.length >= 4 },
  { id: 'hundred', name: '百题旅人', desc: '累计首答 100 题', test: (run, profile) => profile.questions >= 100 },
  { id: 'master20', name: '掌握 20 词', desc: '累计掌握 20 个词', test: (run, profile) => masteredCount(profile) >= 20 },
]);

/** Endless-climb achievements, kept apart because the WeChat edition has no climb yet and lists ACHIEVEMENTS. */
export const CLIMB_ACHIEVEMENTS = Object.freeze([
  { id: 'tier4', name: '登上第 4 阶', desc: '无尽模式到达第 4 阶', test: (run) => (run.climb?.topTier ?? 0) >= 4 },
  { id: 'three-keepers', name: '三面之缘', desc: '说服过猫头鹰博士、镜子精和书虫', test: (run, profile) => Object.keys(profile.keepers).length >= 3 },
]);
export const ALL_ACHIEVEMENTS = Object.freeze([...ACHIEVEMENTS, ...CLIMB_ACHIEVEMENTS]);

/** Gatekeepers convinced in a run: one per convinced climb gatekeeper, or the journey's owl. */
export function convincedCount(run) {
  return run.climb ? run.climb.gatekeepers.filter((item) => item.convinced).length : (run.boss.defeated ? 1 : 0);
}

export function xpForRun(run) {
  return Math.max(0, run.score) + run.coins + 50 * convincedCount(run);
}

/**
 * Adds one finished journey to the profile and reports what changed, for the settlement screen.
 * The input profile is not modified.
 */
/** Adds a run's answers to the word records in place and returns the words that just became mastered. */
function applyAnswers(profile, run) {
  const newlyMastered = [];
  for (const { word, correct } of run.answers) {
    const stats = { seen: 0, correct: 0, wrong: 0, streak: 0, ...profile.words[word] };
    const was = wordStatus(stats);
    stats.seen += 1;
    if (correct) { stats.correct += 1; stats.streak += 1; } else { stats.wrong += 1; stats.streak = 0; }
    stats.last = run.date;
    profile.words[word] = stats;
    if (was !== 'mastered' && wordStatus(stats) === 'mastered') newlyMastered.push(word);
  }
  return newlyMastered;
}

export function recordJourney(previous, run) {
  const profile = normalizeProfile(structuredClone(previous));
  // Climb data is checked here because the cloud API replays runs through this same function.
  run = { ...run, climb: run.modeId === 'endless' ? sanitizeClimb(run.climb) : null };
  const before = levelFor(profile.xp);
  // Watering a farm crop is one review: it moves the word's mastery and nothing else, so it is no journey.
  if (run.modeId === 'farm') return { profile, xp: 0, before, after: before, records: [], unlocked: [], newlyMastered: applyAnswers(profile, run) };
  const xp = xpForRun(run);
  profile.xp += xp;
  profile.journeys += 1;
  profile.questions += run.firstTotal;
  profile.firstCorrect += run.firstCorrect;
  profile.coins += run.coins;
  // Coins spent at the stalls, so the long-term wallet keeps only what was carried home.
  profile.spent += Math.max(0, Math.min(run.spent ?? 0, run.coins));
  profile.bossesDefeated += convincedCount(run);
  run.climb?.gatekeepers.forEach((item) => { if (item.convinced && !profile.keepers[item.kind]) profile.keepers[item.kind] = run.date; });
  if (run.firstTotal > 0 && run.firstCorrect === run.firstTotal) profile.perfectJourneys += 1;
  profile.biomes = [...new Set([...profile.biomes, ...run.biomes])];

  const records = [];
  const scoreKey = run.modeId === 'endless' ? `${run.bankId}:endless` : run.bankId;
  const previousBest = profile.bestScore[scoreKey] ?? null;
  if (run.score > 0 && (previousBest === null || run.score > previousBest)) {
    records.push({ id: 'score', label: `${run.modeId === 'endless' ? '无尽模式' : '旅程模式'}最高分`, value: run.score, previous: previousBest });
    profile.bestScore[scoreKey] = run.score;
  }
  if (run.climb && run.climb.topTier > (profile.bestTier[run.bankId] ?? 1)) {
    records.push({ id: 'tier', label: '无尽最高阶', value: run.climb.topTier, previous: profile.bestTier[run.bankId] ?? null });
    profile.bestTier[run.bankId] = run.climb.topTier;
  }
  if (run.bestStreak > profile.bestStreak) {
    records.push({ id: 'streak', label: '最长连对', value: run.bestStreak, previous: profile.bestStreak || null });
    profile.bestStreak = run.bestStreak;
  }

  const newlyMastered = applyAnswers(profile, run);

  profile.history = [{
    date: run.date, modeId: run.modeId ?? 'journey', bankId: run.bankId, difficultyId: run.difficultyId, score: run.score, coins: run.coins,
    firstCorrect: run.firstCorrect, firstTotal: run.firstTotal, boss: run.boss.defeated, ...(run.climb ? { topTier: run.climb.topTier } : {}),
  }, ...profile.history].slice(0, HISTORY_LIMIT);

  const unlocked = ALL_ACHIEVEMENTS.filter((achievement) => !profile.achievements[achievement.id] && achievement.test(run, profile));
  unlocked.forEach((achievement) => { profile.achievements[achievement.id] = run.date; });
  return { profile, xp, before, after: levelFor(profile.xp), records, unlocked: unlocked.map((achievement) => achievement.id), newlyMastered };
}
