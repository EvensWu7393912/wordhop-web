/**
 * The endless climb: tiers of two stops, each closed by a gatekeeper. Convincing it raises the tier;
 * failing keeps the player on the same tier for another try. Everything here is pure so it can be tested.
 * See docs/无尽阶梯设计.md.
 */
export const CLIMB = Object.freeze({
  stopsPerTier: 2, speedStep: 0.1, speedMax: 0.5, multiplierStep: 0.1, multiplierMax: 1.5, reward: 20, checkpointEvery: 3, maxTier: 99,
});

export const GATEKEEPERS = Object.freeze(['owl', 'mirror', 'bookworm']);

/** Names and lines are Chinese sources for tr(). */
export const GATEKEEPER_INFO = Object.freeze({
  owl: { name: '猫头鹰博士', rule: '把本阶错过的词再考一遍', lines: { hit: '唔…', laugh: '咕咕！', defeated: '服了！' } },
  mirror: { name: '镜子精', rule: '刚答对的词，反过来再考一遍', lines: { hit: '咔…', laugh: '嘻嘻！', defeated: '照服了！' } },
  bookworm: { name: '书虫', rule: '按顺序碰对缺的字母，把词拼完整', lines: { hit: '呃…', laugh: '嚼嚼！', defeated: '服了！' } },
});

export function gatekeeperFor(tier) {
  return GATEKEEPERS[(tier - 1) % GATEKEEPERS.length];
}

export function tierQuestions(tier) {
  return tier >= 7 ? 5 : tier >= 4 ? 4 : 3;
}

/** Correct answers needed to convince a gatekeeper asking `total` questions. */
export function passMark(total) {
  return total >= 5 ? total - 1 : total === 4 ? 3 : total;
}

export function tierSpeed(tier) {
  return Math.min(CLIMB.speedMax, Math.round(CLIMB.speedStep * (tier - 1) * 10) / 10);
}

export function tierMultiplier(tier) {
  return Math.min(CLIMB.multiplierMax, Math.round((1 + CLIMB.multiplierStep * (tier - 1)) * 10) / 10);
}

/** Safe roads are always open; risky roads open one per tier. */
export function riskyRoutesFor(tier, layoutId) {
  return ['rush', 'fog', 'sway', 'maze'].slice(0, Math.min(4, tier)).filter((id) => id !== 'maze' || layoutId !== '2+3');
}

/** Tiers a player may start from: tier 1 and every tier where the owl opens a new round, up to the best reached. */
export function checkpoints(bestTier = 1) {
  const tiers = [];
  for (let tier = 1; tier <= Math.max(1, bestTier); tier += CLIMB.checkpointEvery) tiers.push(tier);
  return tiers;
}

export function bookwormGates(tier) {
  return tier >= 4 ? 3 : 2;
}

const letterish = (ch) => /\p{L}/u.test(ch);
// Same spelling in another language is a different word (English and French `chat`).
const sameWord = (a, b) => a.word === b.word && (a.language ?? 'en') === (b.language ?? 'en');

/** Positions to blank out: the last few letters (never spaces or hyphens); null when the word is too short. */
export function blanksFor(entry) {
  const chars = [...entry.word];
  const letters = chars.flatMap((ch, index) => (letterish(ch) ? [index] : []));
  const take = entry.language === 'zh'
    ? (letters.length >= 3 ? 2 : letters.length === 2 ? 1 : 0)
    : Math.min(3, letters.length - 1);
  return take > 0 ? letters.slice(-take) : null;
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
 * A bookworm question: the banner shows the meaning and the word with its last letters missing; each wave of
 * gates offers candidates for the next blank, in order. Distractor letters come from other words in the bank.
 */
export function createSpellChallenge({ entry, words, gates = 2, random = Math.random, id }) {
  const blanks = blanksFor(entry);
  if (!blanks) throw new Error(`Cannot spell ${entry.word}`);
  const chars = [...entry.word];
  // Only the target's own language supplies letters, so a mixed bank never offers a letter from another script.
  const alphabet = [...new Set(words.filter((item) => item.language === entry.language && item.word !== entry.word).flatMap((item) => [...item.word]).filter(letterish))];
  const waves = blanks.map((position, target) => {
    const correct = chars[position];
    const pool = shuffled(alphabet.filter((ch) => ch.toLowerCase() !== correct.toLowerCase()), random).slice(0, gates - 1);
    if (pool.length < gates - 1) throw new Error('Word bank has too few letters');
    const options = shuffled([correct, ...pool], random);
    return { options, correctLanes: [options.indexOf(correct)], target, part: target + 1, totalParts: blanks.length };
  });
  return { id, kind: 'spell', entries: [entry], blanks, direction: 'word', prompt: entry.meaning, requiredCount: blanks.length, waves };
}

/** The word as the banner shows it: collected blanks filled in, the rest as underscores. */
export function spellSkeleton(challenge, collected = new Set()) {
  const chars = [...challenge.entries[0].word];
  challenge.blanks.forEach((position, target) => { if (!collected.has(target)) chars[position] = '_'; });
  return chars.join('');
}

/**
 * Words the mirror asks, with the direction flipped from how each was answered. Words answered correctly in
 * this tier come first (most recent first), then the player's learning and mastered words, then any word.
 */
export function mirrorPicks({ answered, known = [], words, count, random = Math.random }) {
  const picks = [];
  const add = (entry, direction) => {
    if (entry && picks.length < count && !picks.some((pick) => sameWord(pick.entry, entry))) picks.push({ entry, direction });
  };
  [...answered].reverse().forEach(({ entry, direction }) => add(entry, direction === 'meaning' ? 'word' : 'meaning'));
  shuffled(known, random).forEach((entry) => add(entry, 'word'));
  shuffled(words, random).forEach((entry) => add(entry, 'word'));
  return picks;
}

/** Bookworm targets: this tier's spellable words first, then other spellable words from the bank. */
export function bookwormPicks({ seen, words, count, random = Math.random }) {
  const picks = [];
  const add = (entry) => { if (blanksFor(entry) && picks.length < count && !picks.some((pick) => sameWord(pick, entry))) picks.push(entry); };
  shuffled(seen, random).forEach(add);
  shuffled(words, random).forEach(add);
  return picks;
}

/**
 * Builds the gatekeeper's questions for one tier. `owlEntries` is the result of journey.bossEntries; `retry(entry,
 * direction)` builds an ordinary single-answer question (engine.createRetryChallenge with the run's settings).
 */
export function gatekeeperQuestions({ kind, tier, owlEntries = [], answered = [], known = [], seen = [], words, directionFor, retry, random = Math.random, nextId }) {
  const count = tierQuestions(tier);
  if (kind === 'mirror') return mirrorPicks({ answered, known, words, count, random }).map(({ entry, direction }) => ({ ...retry(entry, direction), mirrored: true }));
  if (kind === 'bookworm') return bookwormPicks({ seen, words, count, random }).map((entry) => createSpellChallenge({ entry, words, gates: bookwormGates(tier), random, id: nextId() }));
  // The journey's owl asks at least three words; higher tiers need more, so top up with other bank words.
  const owl = owlEntries.slice(0, count);
  shuffled(words, random).forEach((entry) => { if (owl.length < count && !owl.some((item) => sameWord(item, entry))) owl.push(entry); });
  return owl.map((entry, index) => retry(entry, directionFor(index)));
}

/** Clean climb data from a run, which may come from an edited browser profile or the cloud API. */
export function sanitizeClimb(climb) {
  if (!climb || typeof climb !== 'object') return null;
  const tier = (value) => (Number.isSafeInteger(value) ? Math.min(CLIMB.maxTier, Math.max(1, value)) : 1);
  const gatekeepers = Array.isArray(climb.gatekeepers) ? climb.gatekeepers.slice(0, 200)
    .filter((item) => item && GATEKEEPERS.includes(item.kind))
    .map((item) => ({ kind: item.kind, tier: tier(item.tier), convinced: item.convinced === true })) : [];
  return { startTier: tier(climb.startTier), topTier: Math.max(tier(climb.topTier), tier(climb.startTier)), gatekeepers };
}

