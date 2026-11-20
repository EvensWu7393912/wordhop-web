import { wordsForBank } from './words.js';
import { wordKey } from './word-key.js';

export const DIFFICULTIES = Object.freeze({
  easy: { label: '轻松', roundLength: 8, direction: 'meaning', distractor: 'differentPart', summary: '8 题 · 英文选中文 · 跨词性干扰' },
  standard: { label: '标准', roundLength: 12, direction: 'alternate', distractor: 'samePart', summary: '12 题 · 中英交替 · 同词性干扰' },
  hard: { label: '挑战', roundLength: 16, direction: 'word', distractor: 'similarWord', summary: '16 题 · 中文选英文 · 长度相近干扰' },
});
export const ROUND_LENGTH = DIFFICULTIES.standard.roundLength;
export const TRACK_LAYOUTS = Object.freeze({
  classic: { label: '经典双框', groups: [2] },
  '2+2': { label: '前后 2+2', groups: [2, 2] },
  '2+3': { label: '前后 2+3', groups: [2, 3] },
});
export const POINTS = Object.freeze({ correct: 10, doubleCorrect: 15, incorrect: -12, combo: 5, comboEvery: 3 });
/**
 * Speed is defined against the playfield height, so a phone and a desktop give the same reading time.
 * At 1.0× a gate needs `fieldSeconds` to cross the whole playfield.
 */
export const ROAD_TIMING = Object.freeze({ fieldSeconds: 7, waveSpacing: 0.34, resultMs: { correct: 700, wrong: 1600, skip: 1400 } });

export function scrollSpeed(fieldHeight, speed) {
  return (fieldHeight / ROAD_TIMING.fieldSeconds) * speed;
}

/** Keeps the runner on the visible road below the prompt banner; this is not a lane limit. */
export function runnerBounds({ width, height, playTop, spriteWidth, spriteHeight }) {
  return {
    minX: spriteWidth / 2 + 2, maxX: width - spriteWidth / 2 - 2,
    minY: playTop + 4, maxY: height - spriteHeight - 3,
  };
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Horizontal slots for one wave. Two gates leave a wide centre gap; three gates leave two narrow ones.
 * The outer margins plus the verges are always open, so every wave can be skipped.
 */
export function gateSlots(count, roadLeft, roadWidth) {
  const shape = count === 3 ? { gate: 0.28, gap: 0.08 } : { gate: 0.36, gap: 0.2 };
  const used = count * shape.gate + (count - 1) * shape.gap;
  const start = roadLeft + ((1 - used) / 2) * roadWidth;
  return Array.from({ length: count }, (_, lane) => ({
    x: Math.round(start + lane * (shape.gate + shape.gap) * roadWidth),
    width: Math.round(shape.gate * roadWidth),
  }));
}

/** Returns the gate actually touched, or null when the runner is in an open gap. */
export function touchedGate(runnerRect, gateRects) {
  let chosen = null;
  let largestOverlap = 0;
  gateRects.forEach((gateRect, index) => {
    const width = Math.max(0, Math.min(runnerRect.right, gateRect.right) - Math.max(runnerRect.left, gateRect.left));
    const height = Math.max(0, Math.min(runnerRect.bottom, gateRect.bottom) - Math.max(runnerRect.top, gateRect.top));
    const overlap = width * height;
    if (overlap > largestOverlap) { largestOverlap = overlap; chosen = index; }
  });
  return chosen;
}

const languageOf = (entry) => entry.language ?? 'en';
const sameLanguage = (a, b) => languageOf(a) === languageOf(b);
/** Player-made lists carry no part of speech, so the part rule only applies when both words have one. */
const partAllowed = (item, target, distractor) => !item.partOfSpeech || !target.partOfSpeech
  || (distractor === 'differentPart' ? item.partOfSpeech !== target.partOfSpeech : item.partOfSpeech === target.partOfSpeech);

/** Round-robin across languages, keeping each language's own order, so a mixed run never dwells on one language. */
export function interleaveLanguages(entries) {
  const groups = new Map();
  entries.forEach((entry) => { if (!groups.has(languageOf(entry))) groups.set(languageOf(entry), []); groups.get(languageOf(entry)).push(entry); });
  if (groups.size < 2) return entries;
  const queues = [...groups.values()];
  const result = [];
  while (result.length < entries.length) queues.forEach((queue) => { if (queue.length) result.push(queue.shift()); });
  return result;
}

function shuffled(items, random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

/**
 * Targets come from words not yet used in this journey, in the player's preferred order (weakest first
 * when an `order` is supplied). Used words are only reused if the bank runs short.
 */
function targetPool(words, { exclude, order, random }) {
  // `exclude` holds word keys. The WeChat edition still passes plain spellings, which are unambiguous only within one
  // language (English keys are plain spellings), so that fallback is limited to single-language banks.
  const single = new Set(words.map(languageOf)).size < 2;
  const excluded = (word) => Boolean(exclude?.has(wordKey(word)) || (single && exclude?.has(word.word)));
  const fresh = shuffled(words.filter((word) => !excluded(word)), random);
  const used = shuffled(words.filter(excluded), random);
  return [...interleaveLanguages(order ? order(fresh) : fresh), ...used];
}

/** Creates one round without repeating a target word or using its own meaning as a distractor. */
export function createRound({ bankId = 'everyday', difficultyId = 'standard', random = Math.random, count, exclude, order, nativeLanguage = 'zh' } = {}) {
  const difficulty = DIFFICULTIES[difficultyId];
  if (!difficulty) throw new Error(`Unknown difficulty: ${difficultyId}`);
  const words = wordsForBank(bankId, nativeLanguage);
  const length = count ?? difficulty.roundLength;
  if (words.length < length) throw new Error('Word bank is too small for this difficulty');
  const targets = targetPool(words, { exclude, order, random }).slice(0, length);
  // Alternation counts each language separately: with two interleaved languages, alternating by question number would
  // ask one language only one way and the other only the other way.
  const asked = new Map();
  return targets.map((entry) => {
    const turn = asked.get(languageOf(entry)) ?? 0;
    asked.set(languageOf(entry), turn + 1);
    const direction = difficulty.direction === 'alternate' ? (turn % 2 === 0 ? 'meaning' : 'word') : difficulty.direction;
    // Doors share the target's language: in a mixed bank another language would give the answer away by its spelling.
    let candidates = words.filter((item) => sameLanguage(item, entry) && item.word !== entry.word && item.meaning !== entry.meaning);
    candidates = candidates.filter((item) => partAllowed(item, entry, difficulty.distractor));
    if (difficulty.distractor === 'similarWord') {
      candidates.sort((a, b) => Math.abs(a.word.length - entry.word.length) - Math.abs(b.word.length - entry.word.length));
      candidates = candidates.slice(0, 4);
    }
    const distractor = shuffled(candidates, random)[0];
    if (!distractor) throw new Error(`No distractor for ${entry.word}`);
    const correct = direction === 'meaning' ? entry.meaning : entry.word;
    const wrong = direction === 'meaning' ? distractor.meaning : distractor.word;
    const correctLane = random() < 0.5 ? 0 : 1;
    return {
      entry,
      distractor,
      direction,
      prompt: direction === 'meaning' ? entry.word : entry.meaning,
      options: correctLane === 0 ? [correct, wrong] : [wrong, correct],
      correctLane,
      correct,
    };
  });
}

function chooseDistractors(words, targets, count, difficulty, random) {
  const targetMeanings = new Set(targets.map((item) => item.meaning));
  let candidates = words.filter((item) => sameLanguage(item, targets[0]) && !targets.includes(item) && !targetMeanings.has(item.meaning));
  candidates = candidates.filter((item) => partAllowed(item, targets[0], difficulty.distractor));
  if (difficulty.distractor === 'similarWord') {
    candidates.sort((a, b) => Math.min(...targets.map((target) => Math.abs(a.word.length - target.word.length)))
      - Math.min(...targets.map((target) => Math.abs(b.word.length - target.word.length))));
    candidates = candidates.slice(0, Math.max(24, count * 8));
  }
  const unique = [];
  const seenMeanings = new Set();
  for (const candidate of shuffled(candidates, random)) {
    if (seenMeanings.has(candidate.meaning)) continue;
    unique.push(candidate);
    seenMeanings.add(candidate.meaning);
    if (unique.length === count) break;
  }
  if (unique.length < count) throw new Error('Word bank needs more distinct distractors');
  return unique;
}

/** Pairs share a part of speech; the pool's order decides who goes first, so preferred words are picked. */
function chooseTargetPairs(pool, count) {
  const available = [...pool];
  const pairs = [];
  for (let index = 0; index < count; index += 1) {
    const partnerOf = (word, other) => other !== word && sameLanguage(other, word) && other.partOfSpeech === word.partOfSpeech && other.meaning !== word.meaning;
    const firstIndex = available.findIndex((word) => available.some((other) => partnerOf(word, other)));
    if (firstIndex < 0) throw new Error('Word bank needs more target pairs');
    const [first] = available.splice(firstIndex, 1);
    const [partner] = available.splice(available.findIndex((word) => partnerOf(first, word)), 1);
    pairs.push([first, partner]);
  }
  return { pairs, remaining: available };
}

function waveText(entry, direction) {
  return direction === 'meaning' ? entry.meaning : entry.word;
}

/** Spreads targets over the waves: two targets take one wave each, a single target picks a random wave. */
function buildWaves(entries, direction, groups, distractors, random) {
  const correctWave = entries.length === 1 ? Math.floor(random() * groups.length) : null;
  let distractorIndex = 0;
  return groups.map((size, waveIndex) => {
    const target = entries.length === 2 ? entries[waveIndex] : (waveIndex === correctWave ? entries[0] : null);
    const candidates = Array.from({ length: size - (target ? 1 : 0) }, () => ({ entry: distractors[distractorIndex++], correct: false }));
    if (target) candidates.push({ entry: target, correct: true });
    const options = shuffled(candidates, random);
    return {
      options: options.map(({ entry }) => waveText(entry, direction)),
      correctLanes: options.flatMap(({ correct }, lane) => correct ? [lane] : []),
      part: waveIndex + 1,
      totalParts: groups.length,
    };
  });
}

/** A multi-choice challenge has two sequential waves; odd challenges require one answer, even challenges require two. */
export function createChallenges({ bankId = 'everyday', difficultyId = 'standard', layoutId = 'classic', random = Math.random, count, exclude, order, nativeLanguage = 'zh' } = {}) {
  const layout = TRACK_LAYOUTS[layoutId];
  const difficulty = DIFFICULTIES[difficultyId];
  if (!layout || !difficulty) throw new Error('Unknown track layout or difficulty');
  if (layoutId === 'classic') {
    return createRound({ bankId, difficultyId, random, count, exclude, order, nativeLanguage }).map((question, index) => ({
      id: index, entries: [question.entry], prompt: question.prompt, direction: question.direction,
      requiredCount: 1,
      waves: [{ options: question.options, correctLanes: [question.correctLane], part: 1, totalParts: 1 }],
    }));
  }

  const words = wordsForBank(bankId, nativeLanguage);
  const challengeCount = count ?? difficulty.roundLength / 2;
  const pairCount = Math.floor(challengeCount / 2);
  const { pairs, remaining } = chooseTargetPairs(targetPool(words, { exclude, order, random }), pairCount);
  const singleCount = challengeCount - pairCount;
  if (remaining.length < singleCount) throw new Error('Word bank is too small for this layout');
  const singles = remaining.slice(0, singleCount);
  const totalOptions = layout.groups.reduce((sum, size) => sum + size, 0);
  let pairIndex = 0;
  let singleIndex = 0;

  return Array.from({ length: challengeCount }, (_, index) => {
    const entries = index % 2 === 0 ? [singles[singleIndex++]] : pairs[pairIndex++];
    const direction = difficulty.direction === 'alternate' ? (index % 2 === 0 ? 'meaning' : 'word') : difficulty.direction;
    const prompt = entries.map((entry) => direction === 'meaning' ? entry.word : entry.meaning).join(' + ');
    const distractors = chooseDistractors(words, entries, totalOptions - entries.length, difficulty, random);
    return { id: index, entries, prompt, direction, requiredCount: entries.length, waves: buildWaves(entries, direction, layout.groups, distractors, random) };
  });
}

/**
 * A missed word comes back once as a fresh single-answer question: new distractors and new positions,
 * so the player has to recognise the word again instead of remembering where the gate was.
 */
export function createRetryChallenge({ entry, direction, bankId = 'everyday', difficultyId = 'standard', layoutId = 'classic', random = Math.random, id, nativeLanguage = 'zh' }) {
  const layout = TRACK_LAYOUTS[layoutId];
  const difficulty = DIFFICULTIES[difficultyId];
  if (!layout || !difficulty) throw new Error('Unknown track layout or difficulty');
  const totalOptions = layout.groups.reduce((sum, size) => sum + size, 0);
  const distractors = chooseDistractors(wordsForBank(bankId, nativeLanguage), [entry], totalOptions - 1, difficulty, random);
  return {
    id, entries: [entry], direction, requiredCount: 1, retry: true,
    prompt: direction === 'meaning' ? entry.word : entry.meaning,
    waves: buildWaves([entry], direction, layout.groups, distractors, random),
  };
}

/** Missed entries are the targets that were not collected when the question ended wrong or skipped. */
export function missedEntries(challenge, collectedTargets) {
  return challenge.entries.filter((_, index) => !collectedTargets.has(index));
}

/** Retries are inserted a few questions later, or at the end when the round is nearly over. */
export function scheduleRetries(queue, currentIndex, retries, gap = 2) {
  const at = Math.min(currentIndex + 1 + gap, queue.length);
  return [...queue.slice(0, at), ...retries, ...queue.slice(at)];
}

/** Pure score update, so UI animation and game rules can change independently. */
export function scoreAnswer(score, streak, isCorrect, basePoints = POINTS.correct) {
  if (!isCorrect) return { score: score + POINTS.incorrect, streak: 0, change: POINTS.incorrect, bonus: 0 };
  const nextStreak = streak + 1;
  const bonus = nextStreak % POINTS.comboEvery === 0 ? POINTS.combo : 0;
  const change = basePoints + bonus;
  return { score: score + change, streak: nextStreak, change, bonus };
}

export function scoreSkip(score) {
  return { score, streak: 0, change: 0, bonus: 0 };
}

/**
 * Called once on success, first wrong touch, or expiry of the whole question.
 * Road rules may scale a correct answer's points or waive the penalty; a shield absorbs one miss entirely.
 */
export function scoreChallenge(score, streak, challenge, { multiplier = 1, noPenalty = false, shielded = false } = {}) {
  if (challenge.wrong) {
    if (shielded) return { score, streak, change: 0, bonus: 0, outcome: 'wrong', blocked: 'shield' };
    if (noPenalty) return { ...scoreSkip(score), outcome: 'wrong', blocked: 'calm' };
    return { ...scoreAnswer(score, streak, false), outcome: 'wrong' };
  }
  if (challenge.collected < challenge.requiredCount) return { ...scoreSkip(score), outcome: 'skip' };
  const basePoints = challenge.requiredCount === 2 ? POINTS.doubleCorrect : POINTS.correct;
  const result = scoreAnswer(score, streak, true, basePoints);
  const change = Math.round(result.change * multiplier);
  return { score: score + change, streak: result.streak, change, bonus: Math.round(result.bonus * multiplier), outcome: 'correct' };
}
