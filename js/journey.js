import { clamp } from './engine.js';
import { tr } from './i18n.js';
import { wordKey } from './word-key.js';

/**
 * A journey is three stops joined by crossroads; at the end a gatekeeper reviews the words you missed.
 * Everything here is pure so the rules can be tested without a page.
 */
export const JOURNEY = Object.freeze({ stops: 3, bossMin: 3, bossMax: 5, itemCap: 3, slowSeconds: 6, slowFactor: 0.6 });
export const MODES = Object.freeze({ journey: '旅程模式', endless: '无尽模式' });

/** Endless play always returns to a crossroads; the ordinary journey reaches the gatekeeper. */
export function nextStopKind(modeId, completedStops) {
  return modeId === 'endless' || completedStops < JOURNEY.stops ? 'fork' : 'boss';
}

const PER_STOP = { classic: { easy: 3, standard: 4, hard: 5 }, multi: { easy: 2, standard: 2, hard: 3 } };

export function stopLength(layoutId, difficultyId) {
  return PER_STOP[layoutId === 'classic' ? 'classic' : 'multi'][difficultyId];
}

const BASE_RULES = Object.freeze({ speed: 0, multiplier: 1, coinRate: 1, fog: false, sway: false, noPenalty: false, layout: null, reward: {} });

/** Road rules. Safe roads help you learn; risky roads pay more and hand out items. */
export const ROUTES = Object.freeze({
  start: { ...BASE_RULES, name: '出发', risky: false, summary: '热身路段，没有路况', short: '热身' },
  plain: { ...BASE_RULES, name: '平路', risky: false, summary: '没有路况', short: '没有路况', reward: { coins: 15 } },
  coins: { ...BASE_RULES, name: '金币雨', risky: false, summary: '路上的金币变成三倍', short: '金币 ×3', coinRate: 3 },
  calm: { ...BASE_RULES, name: '慢行', risky: false, summary: '速度 −0.2× · 答错不扣分 · 分数 ×0.8', short: '变慢 · 错不扣分', speed: -0.2, noPenalty: true, multiplier: 0.8 },
  rush: { ...BASE_RULES, name: '急行', risky: true, summary: '速度 +0.3× · 分数 ×1.5', short: '变快 · 分 ×1.5', speed: 0.3, multiplier: 1.5, reward: { shield: 1 } },
  fog: { ...BASE_RULES, name: '迷雾', risky: true, summary: '门牌走近才看得清 · 分数 ×1.4', short: '看不清 · 分 ×1.4', fog: true, multiplier: 1.4, reward: { hourglass: 1 } },
  sway: { ...BASE_RULES, name: '摇摆', risky: true, summary: '门会左右晃 · 分数 ×1.3', short: '门会晃 · 分 ×1.3', sway: true, multiplier: 1.3, reward: { shield: 1 } },
  maze: { ...BASE_RULES, name: '多岔', risky: true, summary: '本站换成 2+3 门阵 · 分数 ×1.3', short: '5 个门 · 分 ×1.3', layout: '2+3', multiplier: 1.3, reward: { hourglass: 1 } },
  boss: { ...BASE_RULES, name: '守门人', risky: false, summary: '把这趟错过的词再考一遍', short: '复习' },
});

const SAFE_ROUTES = ['plain', 'coins', 'calm'];
const RISKY_ROUTES = ['rush', 'fog', 'sway', 'maze'];

const pick = (items, random) => items[Math.floor(random() * items.length)];

/** Each crossroads offers one safe and one risky road, on random sides, leading to two different places. */
export function drawRoutes({ currentBiome, layoutId, biomes, random = Math.random, riskyRoutes = RISKY_ROUTES }) {
  // The endless climb opens risky roads one tier at a time, so it passes its own list.
  const risky = riskyRoutes.filter((id) => id !== 'maze' || layoutId !== '2+3');
  const places = biomes.filter((id) => id !== currentBiome);
  const first = pick(places, random);
  const second = pick(places.filter((id) => id !== first), random);
  const options = [{ routeId: pick(SAFE_ROUTES, random), biomeId: first }, { routeId: pick(risky, random), biomeId: second }];
  return random() < 0.5 ? options : [options[1], options[0]];
}

export function stopSpeed(base, routeId) {
  // Routes nudge the pace within 0.6–2×; a base chosen outside that range (the mini-game slider) is kept as the bound.
  return clamp(Math.round((base + ROUTES[routeId].speed) * 10) / 10, Math.min(0.6, base), Math.max(2, base));
}

export function rewardText(reward) {
  const parts = [];
  if (reward.shield) parts.push(tr('护盾 ×{n}', { n: reward.shield }));
  if (reward.hourglass) parts.push(tr('沙漏 ×{n}', { n: reward.hourglass }));
  if (reward.coins) parts.push(tr('{n} 金币', { n: reward.coins }));
  return parts.join(' · ') || tr('没有奖励');
}

/** Supply stall prices in coins. Stalls appear after every stop, including right before the gatekeeper. */
export const SHOP = Object.freeze({ shield: 15, hourglass: 10 });
export const ITEM_NAMES = Object.freeze({ shield: '护盾', hourglass: '沙漏' });

/** A purchase never overdraws the wallet or the carry limit; `reason` tells the player why it failed. */
export function buyItem({ items, wallet, itemId }) {
  const price = SHOP[itemId];
  if (items[itemId] >= JOURNEY.itemCap) return { ok: false, reason: 'full', items, wallet, price };
  if (wallet < price) return { ok: false, reason: 'poor', items, wallet, price };
  return { ok: true, items: { ...items, [itemId]: items[itemId] + 1 }, wallet: wallet - price, price };
}

/** Adds a reward's items to the bag without exceeding the carry limit; coins are counted by the caller. */
export function grantItems(items, reward) {
  return {
    shield: Math.min(JOURNEY.itemCap, items.shield + (reward.shield ?? 0)),
    hourglass: Math.min(JOURNEY.itemCap, items.hourglass + (reward.hourglass ?? 0)),
  };
}

/**
 * The gatekeeper asks this journey's most-missed words first, then the player's long-term trouble words,
 * then random bank words, so there is always a short review at the end.
 * `misses` holds { entry, count, order } for every word missed at least once.
 */
export function bossEntries({ misses, trouble = [], words, random = Math.random }) {
  const chosen = [];
  const add = (entry) => {
    if (entry && chosen.length < JOURNEY.bossMax && !chosen.some((item) => wordKey(item) === wordKey(entry))) chosen.push(entry);
  };
  [...misses].sort((a, b) => b.count - a.count || a.order - b.order).forEach(({ entry }) => add(entry));
  trouble.forEach((entry) => { if (chosen.length < JOURNEY.bossMin) add(entry); });
  const rest = [...words];
  while (chosen.length < JOURNEY.bossMin && rest.length) add(rest.splice(Math.floor(random() * rest.length), 1)[0]);
  return chosen;
}
