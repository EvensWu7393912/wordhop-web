/**
 * The word farm (docs/家园-单词农场设计.md): one plot grows one word, and watering it is a review of that word.
 * A crop is watered three times — 4 hours after planting, then 1 day, then 3 days later — and is ripe after the
 * third correct answer, which is also when the word reaches «mastered» (three in a row). A wrong answer wilts the
 * crop without losing a stage; it can be watered again a little later.
 *
 * Everything here is pure: the page passes `now` and stores what comes back. Coins spent or earned on the farm are
 * kept as a ledger, never by changing the profile, because the profile is rebuilt from journeys when it syncs.
 */
export const FARM_KEY = 'word-hop:farm';
const HOUR = 3600 * 1000;
export const GROWTH = Object.freeze({ delays: [4 * HOUR, 24 * HOUR, 72 * HOUR], wiltRetry: 1 * HOUR, ripeStage: 3 });
export const FARM_PRICES = Object.freeze({ seed: 5, harvest: 20, plots: [60, 80, 100, 130, 160, 200, 250, 300] });
// The first seeds are free, so a player who has not run a journey yet can still start a crop.
export const FREE_SEEDS = 3;
export const START_PLOTS = 4;
export const MAX_PLOTS = START_PLOTS + FARM_PRICES.plots.length;

/** Crop looks only change how a ripe crop looks; the carrot is free. */
export const CROP_LOOKS = Object.freeze({
  carrot: { name: '胡萝卜', price: 0 },
  sunflower: { name: '向日葵', price: 40 },
  pumpkin: { name: '南瓜', price: 80 },
});

/** Decorations stand at fixed places around the field, so buying one is all it takes. */
export const DECORATIONS = Object.freeze({
  fence: { name: '篱笆', price: 30 },
  scarecrow: { name: '稻草人', price: 60 },
  lamp: { name: '路灯', price: 80 },
  bench: { name: '长椅', price: 100 },
  pond: { name: '小池塘', price: 120 },
});

export function emptyFarm() {
  return { version: 1, plots: [], ledger: [], look: 'carrot', barn: {} };
}

export function normalizeFarm(raw) {
  const base = emptyFarm();
  if (!raw || typeof raw !== 'object' || raw.version !== 1) return base;
  return {
    ...base,
    plots: Array.isArray(raw.plots) ? raw.plots.filter((plot) => plot && typeof plot.wordKey === 'string' && Number.isInteger(plot.slot)) : [],
    ledger: Array.isArray(raw.ledger) ? raw.ledger.filter((entry) => entry && typeof entry.item === 'string' && Number.isFinite(entry.price)) : [],
    look: CROP_LOOKS[raw.look] ? raw.look : base.look,
    barn: raw.barn && typeof raw.barn === 'object' ? { ...raw.barn } : {},
  };
}

export function loadFarm(storage = globalThis.localStorage) {
  try { return normalizeFarm(JSON.parse(storage?.getItem(FARM_KEY) ?? 'null')); } catch { return emptyFarm(); }
}

export function saveFarm(farm, storage = globalThis.localStorage) {
  try { storage?.setItem(FARM_KEY, JSON.stringify(farm)); return true; } catch { return false; }
}

/* ---------- Coins ---------- */

/**
 * The long-term wallet: coins kept from journeys (picked up minus spent at stalls) plus the farm's ledger, where
 * purchases are positive prices and harvests negative ones. Profiles from before `spent` was counted keep all their
 * picked-up coins, which works as a welcome gift.
 */
export function walletBalance(profile, farm) {
  const kept = (profile.coins ?? 0) - (profile.spent ?? 0);
  return Math.max(0, kept - farm.ledger.reduce((sum, entry) => sum + entry.price, 0));
}

const owns = (farm, item) => farm.ledger.some((entry) => entry.item === item);
export const ownsLook = (farm, look) => CROP_LOOKS[look]?.price === 0 || owns(farm, `look:${look}`);
export const ownsDecoration = (farm, id) => owns(farm, `decoration:${id}`);
export const plotCount = (farm) => START_PLOTS + farm.ledger.filter((entry) => entry.item === 'plot').length;
export const nextPlotPrice = (farm) => (plotCount(farm) < MAX_PLOTS ? FARM_PRICES.plots[plotCount(farm) - START_PLOTS] : null);

/** Adds a ledger line if the wallet covers it. Returns { farm, ok, reason }. */
function spend(profile, farm, item, price, now) {
  if (walletBalance(profile, farm) < price) return { farm, ok: false, reason: 'poor', price };
  return { farm: { ...farm, ledger: [...farm.ledger, { id: `${now.toString(36)}-${farm.ledger.length}`, item, price, at: now }] }, ok: true };
}

export function buyPlot(profile, farm, now) {
  const price = nextPlotPrice(farm);
  if (price === null) return { farm, ok: false, reason: 'full' };
  return spend(profile, farm, 'plot', price, now);
}

export function buyLook(profile, farm, look, now) {
  if (!CROP_LOOKS[look]) return { farm, ok: false, reason: 'unknown' };
  if (ownsLook(farm, look)) return { farm: { ...farm, look }, ok: true };
  const result = spend(profile, farm, `look:${look}`, CROP_LOOKS[look].price, now);
  return result.ok ? { ...result, farm: { ...result.farm, look } } : result;
}

export function buyDecoration(profile, farm, id, now) {
  if (!DECORATIONS[id]) return { farm, ok: false, reason: 'unknown' };
  if (ownsDecoration(farm, id)) return { farm, ok: false, reason: 'owned' };
  return spend(profile, farm, `decoration:${id}`, DECORATIONS[id].price, now);
}

/* ---------- Plots ---------- */

export const plotAt = (farm, slot) => farm.plots.find((plot) => plot.slot === slot) ?? null;

/** What a slot shows: locked, empty, growing (waiting for water), thirsty (can be watered now) or ripe. */
export function plotState(farm, slot, now) {
  if (slot >= plotCount(farm)) return 'locked';
  const plot = plotAt(farm, slot);
  if (!plot) return 'empty';
  if (plot.stage >= GROWTH.ripeStage) return 'ripe';
  return now >= plot.nextAt ? 'thirsty' : 'growing';
}

/** Words worth planting: seen but not mastered, most troublesome first, and not already in the ground. */
export function seedKeys(profile, farm, wordStatus) {
  const planted = new Set(farm.plots.map((plot) => plot.wordKey));
  const order = { trouble: 0, learning: 1 };
  return Object.entries(profile.words ?? {})
    .map(([key, stats]) => ({ key, status: wordStatus(stats), last: stats.last ?? '' }))
    .filter(({ key, status }) => status in order && !planted.has(key))
    .sort((a, b) => order[a.status] - order[b.status] || (a.last < b.last ? 1 : -1))
    .map(({ key }) => key);
}

export const freeSeedsLeft = (farm) => Math.max(0, FREE_SEEDS - farm.ledger.filter((entry) => entry.item === 'seed').length);
export const seedPrice = (farm) => (freeSeedsLeft(farm) > 0 ? 0 : FARM_PRICES.seed);

export function plant(profile, farm, slot, wordKey, now) {
  if (plotState(farm, slot, now) !== 'empty') return { farm, ok: false, reason: 'taken' };
  if (farm.plots.some((plot) => plot.wordKey === wordKey)) return { farm, ok: false, reason: 'planted' };
  const paid = spend(profile, farm, 'seed', seedPrice(farm), now);
  if (!paid.ok) return paid;
  const plot = { slot, wordKey, look: farm.look, stage: 0, plantedAt: now, nextAt: now + GROWTH.delays[0], wilted: false };
  return { farm: { ...paid.farm, plots: [...paid.farm.plots, plot] }, ok: true };
}

/** One watering. Correct grows a stage and sets the next wait; wrong wilts the crop until it can be tried again. */
export function water(farm, slot, correct, now) {
  if (plotState(farm, slot, now) !== 'thirsty') return { farm, ok: false };
  const plots = farm.plots.map((plot) => {
    if (plot.slot !== slot) return plot;
    if (!correct) return { ...plot, wilted: true, nextAt: now + GROWTH.wiltRetry };
    const stage = plot.stage + 1;
    return { ...plot, stage, wilted: false, nextAt: stage >= GROWTH.ripeStage ? now : now + GROWTH.delays[stage] };
  });
  return { farm: { ...farm, plots }, ok: true, ripe: correct && plotAt({ plots }, slot).stage >= GROWTH.ripeStage };
}

export function harvest(farm, slot, now) {
  if (plotState(farm, slot, now) !== 'ripe') return { farm, ok: false };
  const plot = plotAt(farm, slot);
  const ledger = [...farm.ledger, { id: `${now.toString(36)}-${farm.ledger.length}`, item: 'harvest', price: -FARM_PRICES.harvest, at: now }];
  const barn = { ...farm.barn, [plot.look]: (farm.barn[plot.look] ?? 0) + 1 };
  return { farm: { ...farm, plots: farm.plots.filter((item) => item.slot !== slot), ledger, barn }, ok: true, coins: FARM_PRICES.harvest };
}

/** Plots that want attention now, for the title-screen badge. */
export function needsCare(farm, now) {
  return farm.plots.filter((plot) => plot.stage >= GROWTH.ripeStage || now >= plot.nextAt).length;
}

/* ---------- Layout, shared by the renderer and the page ---------- */

export const FARM_LAYOUT = Object.freeze({ columns: 4, plotWidth: 40, plotHeight: 26, gapX: 12, gapY: 30, left: 22, top: 34 });

/** A slot's rectangle in art pixels, below `playTop`. */
export function plotRect(slot, playTop) {
  const { columns, plotWidth, plotHeight, gapX, gapY, left, top } = FARM_LAYOUT;
  const column = slot % columns;
  const row = Math.floor(slot / columns);
  return { x: left + column * (plotWidth + gapX), y: playTop + top + row * (plotHeight + gapY), width: plotWidth, height: plotHeight };
}

/** The slot whose rectangle the point (the runner's body) is on or next to, or null. */
export function slotNear(x, feetY, playTop, count = MAX_PLOTS) {
  let best = null;
  let distance = 18;
  for (let slot = 0; slot < count; slot += 1) {
    const rect = plotRect(slot, playTop);
    const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.width));
    const dy = Math.max(rect.y - feetY, 0, feetY - (rect.y + rect.height + 8));
    const d = Math.hypot(dx, dy);
    if (d < distance) { distance = d; best = slot; }
  }
  return best;
}
