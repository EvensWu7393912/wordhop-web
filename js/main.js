import { wordKey } from './word-key.js';
import {
  clamp, createChallenges, createRetryChallenge, DIFFICULTIES, gateSlots, missedEntries, ROAD_TIMING,
  runnerBounds, scheduleRetries, scoreChallenge, scrollSpeed, touchedGate, TRACK_LAYOUTS,
} from './engine.js';
import { createProgress, expireWave, hitGate } from './challenge-state.js';
import { CLIMB, GATEKEEPER_INFO, checkpoints, gatekeeperFor, gatekeeperQuestions, passMark, riskyRoutesFor, spellSkeleton, tierMultiplier, tierSpeed } from './climb.js';
import { bossEntries, buyItem, drawRoutes, grantItems, ITEM_NAMES, JOURNEY, MODES, nextStopKind, rewardText, ROUTES, SHOP, stopLength, stopSpeed } from './journey.js';
import { levelFor, loadProfile, orderByNeed, recordJourney, troubleWords, wordStatus } from './profile.js';
import { createCloudProfile } from './cloud-profile.js';
import { farmQuestionHtml, farmSeedsHtml, farmShopHtml, listEditorHtml, listPreviewHtml, listsHtml, profileHtml, settlementHtml, storeHtml } from './panels.js';
import { bootFullVersion, call as callNative, hasStore, onNative } from './native.js';
import { entriesText, listErrors, loadLists, makeList, parseEntries, saveLists } from './custom-lists.js';
import { hasFullVersion, onFullVersionChange, setFullVersion } from './full-version.js';
import {
  CROP_LOOKS, DECORATIONS, FARM_PRICES, GROWTH, MAX_PLOTS, buyDecoration, buyLook, buyPlot, harvest, loadFarm, needsCare, nextPlotPrice,
  freeSeedsLeft, ownsDecoration, ownsLook, plant, plotAt, plotCount, plotRect, plotState, saveFarm, seedKeys, seedPrice, slotNear, walletBalance, water,
} from './farm.js';
import { ART_STYLES, ART_WIDTH, COIN_SIZE, FONT_FAMILY, FORK, GATE, OWL, RUNNER, STALL, burst, createRenderer, roadFor, updateParticles, weather } from './renderer.js';
import { BANK_BIOME, BIOMES, CHARACTERS } from './sprites.js';
import { BANK_INFO, CUSTOM_PREFIX, TARGET_LANGUAGES, bankLanguage, banksFor, customBanksFor, defaultBankFor, findBank, mixBankId, mixParts, mixableLanguages, setCustomBanks, wordIndex, wordsForBank } from './words.js';
import { CHINESE_BANKS } from './zh-words.js';
import { NATIVE_LANGUAGES, bankLabel, guessNativeLanguage, languageName, nativeLocale, setNativeLanguage, tr } from './i18n.js';
import { createAudio } from './audio.js';
import { pickLongWord } from './long-words.js';

const $ = (selector) => document.querySelector(selector);
const el = {
  stage: $('#stage'), world: $('#world'),
  score: $('#score'), combo: $('#combo'), comboBox: $('#combo-box'), coins: $('#coins'), progressText: $('#progress-text'), progressBar: $('#progress-bar'),
  speedDown: $('#speed-down'), speedUp: $('#speed-up'), speedValue: $('#speed-value'), soundButton: $('#sound-button'), pauseButton: $('#pause-button'),
  items: $('#items'), shieldItem: $('#shield-item'), shieldCount: $('#shield-count'), hourglassItem: $('#hourglass-item'), hourglassCount: $('#hourglass-count'),
  banner: $('#banner'), bannerTag: $('#banner-tag'), bannerMain: $('#banner-main'), bannerSub: $('#banner-sub'), bannerOptions: $('#banner-options'),
  titleScreen: $('#title-screen'), titlePortrait: $('#title-portrait'), titlePitch: $('#title-pitch'), setupSummary: $('#setup-summary'), profileButton: $('#profile-button'),
  cloudStatus: $('#cloud-status'), importProfile: $('#import-profile'),
  startButton: $('#start-button'), toggleSetup: $('#toggle-setup'), setup: $('#setup'),
  nativeChips: $('#native-chips'), languageChips: $('#language-chips'), mixToggle: $('#mix-toggle'), mixToggleLabel: $('#mix-toggle-label'), bankNote: $('#bank-note'), bankNoteNative: $('#bank-note-native'), characterChips: $('#character-chips'), styleChips: $('#style-chips'), bankChips: $('#bank-chips'), modeChips: $('#mode-chips'), startField: $('#start-field'), startChips: $('#start-chips'), difficultyChips: $('#difficulty-chips'), layoutChips: $('#layout-chips'),
  setupSpeed: $('#setup-speed'), setupSpeedValue: $('#setup-speed-value'), voiceToggle: $('#voice-toggle'), musicToggle: $('#music-toggle'),
  pauseScreen: $('#pause-screen'), resumeButton: $('#resume-button'), quitButton: $('#quit-button'),
  pauseSpeed: $('#pause-speed'), pauseSpeedValue: $('#pause-speed-value'), pauseMusic: $('#pause-music'),
  resultsScreen: $('#results-screen'), resultsPanel: $('#results-panel'),
  profileScreen: $('#profile-screen'), profilePanel: $('#profile-panel'),
  listsField: $('#lists-field'), listsLocked: $('#lists-locked'), listChips: $('#list-chips'), manageLists: $('#manage-lists'), listsScreen: $('#lists-screen'), listsPanel: $('#lists-panel'),
  fullVersionButton: $('#full-version-button'), storeScreen: $('#store-screen'), storePanel: $('#store-panel'),
  farmButton: $('#farm-button'), farmBadge: $('#farm-badge'), farmBar: $('#farm-bar'), farmStatus: $('#farm-status'), farmActions: $('#farm-actions'), farmScreen: $('#farm-screen'), farmPanel: $('#farm-panel'),
  changeBook: $('#change-book'), replayGuide: $('#replay-guide'), welcomeScreen: $('#welcome-screen'), welcomePanel: $('#welcome-panel'), coach: $('#coach'),
  speedScreen: $('#speed-screen'), speedPresets: $('#speed-presets'), coachSpeed: $('#coach-speed'), coachSpeedValue: $('#coach-speed-value'), speedContinue: $('#speed-continue'),
};

/* ---------- Settings survive a refresh; storage failures fall back to defaults ---------- */

const SETTINGS_KEY = 'word-hop:settings';
const DEFAULTS = { nativeLanguage: 'zh', bankId: 'kaoyan', mixing: false, startTier: 1, modeId: 'journey', difficultyId: 'standard', layoutId: 'classic', speed: 1, characterId: 'fox', artStyle: 'pixel', voice: true, sound: true, music: true, onboarded: false };
// Saved settings from before 0.3.0 belong to Chinese speakers; a first visit follows the browser's language.
const firstVisitLanguage = () => guessNativeLanguage(navigator.languages?.length ? navigator.languages : [navigator.language]);
let WORD_INDEX = new Map();
const nativeBanks = () => banksFor(settings.nativeLanguage);
const words = (bankId = settings.bankId) => wordsForBank(bankId, settings.nativeLanguage);

/* Player-made word lists are playable only with the full version; they must be registered before settings load. */
setFullVersion(bootFullVersion());
onNative('fullVersion', setFullVersion);
let customLists = loadLists();
const refreshCustomBanks = () => setCustomBanks(hasFullVersion() ? customLists : []);
refreshCustomBanks();

function loadSettings() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null'); } catch { saved = null; }
  const merged = { ...DEFAULTS, ...(saved ?? { nativeLanguage: firstVisitLanguage() }) };
  // Settings saved before the soft style existed keep the pixel look their player is used to.
  if (saved && !saved.artStyle) merged.artStyle = 'pixel';
  if (!NATIVE_LANGUAGES.some((language) => language.id === merged.nativeLanguage)) merged.nativeLanguage = DEFAULTS.nativeLanguage;
  if (!findBank(merged.bankId, merged.nativeLanguage)) merged.bankId = defaultBankFor(merged.nativeLanguage);
  merged.mixing = Boolean(mixParts(merged.bankId)) || (merged.mixing === true && mixableLanguages(merged.nativeLanguage).length > 1);
  if (!MODES[merged.modeId]) merged.modeId = DEFAULTS.modeId;
  if (!DIFFICULTIES[merged.difficultyId]) merged.difficultyId = DEFAULTS.difficultyId;
  if (!TRACK_LAYOUTS[merged.layoutId]) merged.layoutId = DEFAULTS.layoutId;
  if (!CHARACTERS[merged.characterId]) merged.characterId = DEFAULTS.characterId;
  if (!ART_STYLES.includes(merged.artStyle)) merged.artStyle = DEFAULTS.artStyle;
  merged.speed = clamp(Math.round(Number(merged.speed) * 10) / 10 || 1, 0.6, 1.6);
  return merged;
}
const settings = loadSettings();
const bankLevel = () => {
  const bank = findBank(settings.bankId, settings.nativeLanguage);
  return bank?.level || bank?.parts?.[0].level || 'A1';
};

/** The languages and levels of a mixed run, read back from the bank id: { de: 'A2', es: 'A1' }. */
function mixSelection() {
  const bank = findBank(settings.bankId, settings.nativeLanguage);
  const parts = bank?.mix ? bank.parts : bank?.level ? [bank] : [];
  return Object.fromEntries(parts.map((part) => [part.language, part.level]));
}
function setMixSelection(selection) {
  const ids = Object.entries(selection).map(([language, level]) => `${language}-${level}`);
  settings.bankId = ids.length >= 2 ? mixBankId(ids) : ids[0] ?? defaultBankFor(settings.nativeLanguage);
}
const isMixed = () => Boolean(mixParts(settings.bankId));
/** The language a word belongs to; the older English banks carry no language field. */
const entryLanguage = (entry) => TARGET_LANGUAGES.find((language) => language.id === (entry.language ?? 'en'));

/** Static page text is written in Chinese; each marked element keeps its original so the language can change back. */
const originals = new WeakMap();
function translateStatic() {
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    if (!originals.has(node)) originals.set(node, node.innerHTML.trim());
    node.innerHTML = tr(originals.get(node));
  });
  document.querySelectorAll('[data-i18n-attr]').forEach((node) => {
    node.dataset.i18nAttr.split(' ').forEach((name) => {
      const key = `i18nOriginal${name.replace(/(^|-)(\w)/g, (_, dash, letter) => letter.toUpperCase())}`;
      if (!(key in node.dataset)) node.dataset[key] = node.getAttribute(name) ?? '';
      node.setAttribute(name, tr(node.dataset[key]));
    });
  });
  if (!originals.has(document)) originals.set(document, document.title);
  document.title = tr(originals.get(document));
}

function applyNativeLanguage() {
  setNativeLanguage(settings.nativeLanguage);
  WORD_INDEX = wordIndex(settings.nativeLanguage);
  document.documentElement.lang = nativeLocale();
  translateStatic();
}
applyNativeLanguage();

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode: settings last for this visit only */ }
}

let profile = loadProfile();
// Players who already have journeys know the game; only a fresh start gets the guide.
if (!settings.onboarded && profile.journeys > 0) { settings.onboarded = true; saveSettings(); }
let cloudMessage = '';
const cloud = createCloudProfile({
  localProfile: profile,
  getProfile: () => profile,
  setProfile: (next) => { profile = next; renderTitleProfile(); if (!el.profileScreen.hidden) renderProfile(); },
  status: (message, canImport = false) => {
    cloudMessage = message;
    el.cloudStatus.textContent = tr(message);
    el.importProfile.hidden = !canImport;
  },
});

/* ---------- Game state ---------- */

const renderer = createRenderer(el.world);
/** The soft style draws at screen resolution; CSS must then stop forcing nearest-neighbour scaling. */
function applyArtStyle() {
  renderer.setStyle(settings.artStyle);
  document.documentElement.dataset.art = settings.artStyle;
}
applyArtStyle();
const audio = createAudio();
audio.setSound(settings.sound);
audio.setVoice(settings.voice);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarsePointer = window.matchMedia('(pointer: coarse)').matches;

const game = {
  phase: 'title', clock: 0, lastFrame: 0, distance: 0, playTop: 40,
  queue: [], index: -1, challenge: null, rows: [], resolved: 0, nextAt: null, intro: null,
  score: 0, streak: 0, bestStreak: 0, firstTotal: 0, firstCorrect: 0, retryId: 1000,
  journey: null, coins: [], slowT: 0, transition: null, between: null, boss: null,
  runner: { x: ART_WIDTH / 2, y: 200, tx: ART_WIDTH / 2, ty: 200, stride: 0, hurtT: 0, cheerT: 0, dustT: 0 },
  particles: [], floaters: [], shake: 0, flash: 0, keys: new Set(), drag: null,
};

const fieldHeight = () => renderer.view.height - game.playTop;
const homeY = () => Math.round(game.playTop + fieldHeight() * 0.74);
const controllable = () => game.phase === 'running' || game.phase === 'intro' || game.phase === 'crossroads' || (game.phase === 'farm' && el.farmScreen.hidden);
const currentStop = () => game.journey?.stops[game.journey.stopIndex] ?? null;
// Coins earned count toward experience; the wallet is what is left to spend at the stalls.
const wallet = () => (game.journey ? game.journey.coins - game.journey.spent : 0);
const rules = () => ROUTES[currentStop()?.routeId ?? 'start'];
const climb = () => game.journey?.climb ?? null;
/** Checkpoints this player may start the climb from with the current bank. */
const startTiers = () => checkpoints(profile.bestTier?.[settings.bankId] ?? 1);
// During the gatekeeper stop the owl sits at the top of the road and gates come out from under it.
const spawnTop = () => game.playTop + (game.boss ? OWL.height - 6 : 0);

function bounds() {
  const area = runnerBounds({ width: renderer.view.width, height: renderer.view.height, playTop: spawnTop(), spriteWidth: RUNNER.width, spriteHeight: RUNNER.height });
  // On the farm the action bar covers the bottom of the field, so the runner stays above it.
  if (game.phase === 'farm') area.maxY = Math.max(area.minY, renderer.view.height - RUNNER.height - farmBarHeight());
  return area;
}

function currentSpeed() {
  if (game.phase === 'title' || game.phase === 'results') return 0.6;
  if (game.phase === 'farm') return 0;
  const stop = currentStop();
  const tierBonus = climb() ? tierSpeed(climb().tier) : 0;
  const base = stop ? stopSpeed(settings.speed + tierBonus, stop.routeId) : settings.speed;
  return base * (game.slowT > 0 ? JOURNEY.slowFactor : 1);
}

/* ---------- Layout: the stage snaps to whole-pixel scales where the screen allows ---------- */

/** Art pixels of road height below which a 3× stage feels cramped. */
const MIN_FIELD = 280;

function layout() {
  // clientWidth is the layout viewport: unlike innerWidth it does not grow when a phone zooms out.
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = window.visualViewport?.height ?? document.documentElement.clientHeight;
  // A hidden or not-yet-sized window reports 0×0; keep the last good layout until a real size arrives.
  if (viewportWidth < 200 || viewportHeight < 200) return;
  const narrow = viewportWidth < 520;
  const availableWidth = narrow ? viewportWidth : viewportWidth - 48;
  const availableHeight = narrow ? viewportHeight : viewportHeight - 72;
  let scale;
  if (narrow) scale = availableWidth / ART_WIDTH;
  // A short window at 3× leaves little road, so the runner looks oversized (the default Mac window shows only
  // 238 art pixels). On Retina screens 2.5× is still whole device pixels, so step down to it there.
  else if (availableWidth >= 720 && availableHeight >= 645) scale = Math.min(availableHeight, 1020) / 3 < MIN_FIELD && window.devicePixelRatio >= 2 ? 2.5 : 3;
  else if (availableWidth >= 480 && availableHeight >= 430) scale = 2;
  else scale = Math.max(1.25, Math.min(availableWidth / ART_WIDTH, availableHeight / 215));
  const artHeight = Math.floor(Math.min(availableHeight, 1020) / scale);
  el.stage.style.setProperty('--stage-w', `${ART_WIDTH * scale}px`);
  el.stage.style.setProperty('--stage-h', `${artHeight * scale}px`);
  el.stage.style.setProperty('--px', `${scale}px`);
  el.stage.dataset.size = scale >= 3 ? 'lg' : scale >= 2 ? 'md' : 'sm';
  renderer.resize(ART_WIDTH, artHeight, scale * (window.devicePixelRatio || 1));
  game.playTop = Math.ceil((el.banner.offsetTop + el.banner.offsetHeight + 3) / scale);
  const { minX, maxX, minY, maxY } = bounds();
  const runner = game.runner;
  runner.x = clamp(runner.x, minX, maxX);
  runner.tx = clamp(runner.tx, minX, maxX);
  runner.y = clamp(game.phase === 'title' ? homeY() : runner.y, minY, maxY);
  runner.ty = clamp(game.phase === 'title' ? homeY() : runner.ty, minY, maxY);
}

/* ---------- Pixel icons, authored like the sprites ---------- */

const ICONS = {
  star: ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '##...##'],
  flame: ['..#....', '..##...', '.####..', '.####.#', '#######', '##.####', '.#####.'],
  coin: ['..###..', '.#####.', '###.###', '###.###', '###.###', '.#####.', '..###..'],
  shield: ['#######', '#######', '###.###', '##...##', '.##.##.', '..###..', '...#...'],
  hourglass: ['#######', '.#####.', '..###..', '...#...', '..#.#..', '.#...#.', '#######'],
  medal: ['##...##', '.##.##.', '..###..', '.#####.', '##.#.##', '#.###.#', '##.#.##', '.#####.', '..###..'],
  sound: ['...#..#.', '..##...#', '####.#.#', '####.#.#', '####.#.#', '..##...#', '...#..#.'],
  mute: ['...#....', '..##....', '####.#.#', '####..#.', '####.#.#', '..##....', '...#....'],
  pause: ['##.##', '##.##', '##.##', '##.##', '##.##', '##.##', '##.##'],
};
function iconSvg(name) {
  const rows = ICONS[name];
  const path = rows.flatMap((row, y) => [...row].map((ch, x) => (ch === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;
}
function paintIcons(root = document) {
  root.querySelectorAll('.icon[data-icon]').forEach((node) => { node.innerHTML = iconSvg(node.dataset.icon); });
}

/* ---------- HUD and items ---------- */

function renderHud() {
  el.score.textContent = game.score;
  el.combo.textContent = game.streak;
  el.comboBox.toggleAttribute('data-hot', game.streak >= 2);
  el.coins.textContent = wallet();
  const total = game.queue.length;
  el.progressText.textContent = game.phase === 'crossroads' ? (game.between?.fork ? tr('岔路') : tr('补给'))
    : climb() ? `▲${climb().tier} ${game.resolved}/${total}` : `${game.resolved}/${total}`;
  el.progressBar.style.width = total && game.phase !== 'crossroads' ? `${(game.resolved / total) * 100}%` : '0';
}

function renderItems() {
  const items = game.journey?.items ?? { shield: 0, hourglass: 0 };
  el.shieldCount.textContent = items.shield;
  el.hourglassCount.textContent = items.hourglass;
  el.shieldItem.classList.toggle('empty', !items.shield);
  el.hourglassItem.classList.toggle('empty', !items.hourglass);
  el.hourglassItem.classList.toggle('active', game.slowT > 0);
  el.hourglassItem.disabled = !items.hourglass || game.slowT > 0;
}

function renderSpeed() {
  const label = `${settings.speed.toFixed(1)}×`;
  el.speedValue.textContent = label;
  el.setupSpeedValue.textContent = label;
  el.pauseSpeedValue.textContent = label;
  el.setupSpeed.value = String(settings.speed);
  el.pauseSpeed.value = String(settings.speed);
  el.coachSpeedValue.textContent = label;
  el.coachSpeed.value = String(settings.speed);
  el.speedPresets.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.speed) === settings.speed)));
}

function setSpeed(value) {
  settings.speed = clamp(Math.round(value * 10) / 10, 0.6, 1.6);
  renderSpeed();
  renderSummary();
  saveSettings();
}

function setSound(on) {
  settings.sound = on;
  audio.setSound(on);
  el.soundButton.setAttribute('aria-pressed', String(on));
  el.soundButton.setAttribute('aria-label', on ? tr('声音：开（M）') : tr('声音：关（M）'));
  el.soundButton.querySelector('.icon').dataset.icon = on ? 'sound' : 'mute';
  paintIcons(el.soundButton);
  saveSettings();
}

/** Background music has its own switch; the sound button still silences everything. */
function setMusic(on) {
  settings.music = on;
  audio.setMusic(on);
  el.musicToggle.checked = on;
  el.pauseMusic.checked = on;
  saveSettings();
}

function useHourglass() {
  const items = game.journey?.items;
  if (game.phase !== 'running' || !items?.hourglass || game.slowT > 0) return;
  items.hourglass -= 1;
  game.slowT = JOURNEY.slowSeconds;
  audio.play('slow');
  floater(tr('慢动作 {n} 秒', { n: JOURNEY.slowSeconds }), '#73eff7', game.runner.x, game.runner.y - 12);
  renderItems();
}

/* ---------- Banner: prompt, progress on two-target questions, and the answer after each result ---------- */

function setBanner(mode, tag, main, sub = '') {
  el.banner.dataset.mode = mode;
  if (typeof tag === 'string') el.bannerTag.textContent = tag;
  else el.bannerTag.replaceChildren(tag);
  if (typeof main === 'string') el.bannerMain.textContent = main;
  else el.bannerMain.replaceChildren(main);
  el.bannerSub.textContent = sub;
}

const promptOf = (entry, direction) => (direction === 'meaning' ? entry.word : entry.meaning);
/** A Chinese prompt shows its pinyin underneath; the doors stay characters only. */
function promptNode(entry, direction, challenge) {
  if (challenge?.kind === 'spell') {
    // The bookworm shows the meaning with the word underneath, its missing letters filled in as they are collected.
    const node = document.createElement('span');
    node.className = 'with-skeleton';
    const skeleton = document.createElement('small');
    skeleton.className = 'skeleton';
    skeleton.textContent = spellSkeleton(challenge, challenge.progress?.collectedTargets);
    node.append(entry.meaning, skeleton);
    return node;
  }
  if (direction !== 'meaning' || !entry.pinyin) return promptOf(entry, direction);
  const node = document.createElement('span');
  node.className = 'with-pinyin';
  const pinyin = document.createElement('small');
  pinyin.className = 'pinyin';
  pinyin.textContent = entry.pinyin;
  node.append(entry.word, pinyin);
  return node;
}
const hearts = () => (game.boss ? `${'♥'.repeat(game.boss.hp)}${'♡'.repeat(game.boss.total - game.boss.hp)}` : '');

/** Banner tag with the gatekeeper's hearts coloured separately. */
function heartsTag(before, after = '') {
  const tag = document.createDocumentFragment();
  const icons = document.createElement('span');
  icons.className = 'hearts';
  icons.textContent = hearts();
  tag.append(before, icons, after);
  return tag;
}

function ruleHint(challenge) {
  const total = challenge.waves.reduce((sum, wave) => sum + wave.options.length, 0);
  if (challenge.kind === 'spell') return tr('{n} 个空，每组门碰对下一个字母', { n: challenge.requiredCount });
  if (challenge.requiredCount === 2) return tr('前后两组，每组各收 1 个');
  if (challenge.waves.length === 1) return tr('{n} 选 1', { n: total });
  return tr('{n} 个门只有 1 个对 · 全错的那组要绕开', { n: total });
}

function renderAsk() {
  const challenge = game.challenge;
  const language = entryLanguage(challenge.entries[0]).id;
  const ask = challenge.kind === 'spell' ? tr('拼出{language}单词', { language: languageName(language) })
    : challenge.direction === 'meaning'
    ? tr('选{language}意思', { language: languageName(settings.nativeLanguage) })
    : tr('选{language}单词', { language: languageName(language) });
  const number = game.queue.slice(0, game.index + 1).filter((item) => !item.retry).length;
  // A mixed run names each question's language up front; in the meaning direction nothing else says it.
  const prefix = isMixed() ? `${languageName(language)} · ` : '';
  const tag = challenge.boss ? heartsTag(prefix + `${tr(GATEKEEPER_INFO[game.boss.kind].name)} `, ` · ${ask}${challenge.mirrored ? ` · ${tr('反过来考')}` : ''}`)
    : `${prefix}${challenge.retry ? tr('复习 · 再认一次') : tr('第 {stop} 站 · 第 {n} 题', { stop: game.journey.stopIndex + 1, n: number })} · ${ask}`;
  let main = promptNode(challenge.entries[0], challenge.direction, challenge);
  if (challenge.requiredCount === 2) {
    main = document.createElement('div');
    main.className = 'targets';
    challenge.entries.forEach((entry, index) => {
      const item = document.createElement('span');
      item.className = `target${challenge.progress.collectedTargets.has(index) ? ' done' : ''}`;
      item.append(promptNode(entry, challenge.direction));
      main.append(item);
    });
  }
  const first = game.journey.stopIndex === 0 && game.index === 0
    ? `${tr(coarsePointer ? '按住拖动带{name}走' : '移动鼠标带{name}走', { name: tr(CHARACTERS[settings.characterId].name) })} · ` : '';
  setBanner('ask', tag, main, first + ruleHint(challenge) + (rules().fog ? ` · ${tr('迷雾：门牌靠近后显示')}` : ''));
  el.bannerOptions.textContent = challenge.waves.map((wave, index) => tr('第 {n} 组门：{options}', { n: index + 1, options: wave.options.join(tr('、')) })).join(tr('；'));
}

function renderResult(challenge, result, retryNote) {
  const pairs = challenge.entries.map((entry) => `${entry.word}${entry.pinyin ? ` (${entry.pinyin})` : ''} = ${entry.meaning}`);
  const main = document.createElement('span');
  main.textContent = pairs.join('  ');
  if (pairs.length > 1) main.style.fontSize = '0.5em';
  const { outcome, change } = result;
  if (challenge.boss) {
    if (outcome === 'correct') setBanner('good', game.boss.hp === 0 ? tr('说服了守门人！') : heartsTag(`${tr('说中了 · 守门人')} `), main, change ? `+${change}` : '');
    else setBanner('bad', heartsTag(`${tr('守门人笑了')} · `), main, tr('这个词记进结算的复习单'));
    return;
  }
  if (outcome === 'correct') {
    const praise = result.bonus ? tr('连对 {n} 题，奖励 +{bonus}', { n: game.streak, bonus: result.bonus }) : tr(['漂亮', '记住了', '对，就是它', '好眼力'][game.resolved % 4]);
    setBanner('good', tr('答对 +{n}', { n: change }), main, praise);
  } else if (outcome === 'wrong') {
    const tag = result.blocked === 'shield' ? tr('答错 · 护盾挡下，不扣分') : result.blocked === 'calm' ? tr('答错 · 慢行路段不扣分') : tr('答错 {n}', { n: change });
    setBanner('bad', tag, main, retryNote);
  } else {
    setBanner('skip', tr('跳过 · 0 分'), main, retryNote);
  }
}

function renderForkBanner(options) {
  const main = document.createElement('div');
  main.className = 'fork-options';
  options.forEach((option, side) => {
    const route = ROUTES[option.routeId];
    const card = document.createElement('div');
    card.className = `fork-option${route.risky ? ' risky' : ''}`;
    const name = document.createElement('b');
    name.textContent = side === 0 ? `◀ ${tr(BIOMES[option.biomeId].label)}` : `${tr(BIOMES[option.biomeId].label)} ▶`;
    const rule = document.createElement('span');
    rule.textContent = `${tr(route.name)} · ${tr(route.short)}`;
    const reward = document.createElement('span');
    reward.className = 'reward';
    reward.textContent = Object.keys(route.reward).length ? tr('送 {reward}', { reward: rewardText(route.reward) }) : tr('没有奖励');
    card.append(name, rule, reward);
    main.append(card);
  });
  setBanner('fork', `${climb() ? `${tr('第 {n} 阶', { n: climb().tier })} · ` : ''}${tr('岔路口 · 站到哪边就走哪条')}`, main, '');
}

/* ---------- Journey flow: stops, crossroads, gatekeeper ---------- */

async function ensureGlyphs(texts) {
  if (!document.fonts?.load) return;
  const sample = [...new Set(texts.join(''))].join('');
  await Promise.race([
    document.fonts.load(`12px ${FONT_FAMILY}`, sample).catch(() => null),
    new Promise((resolve) => setTimeout(resolve, 1200)),
  ]);
  renderer.clearText();
}

/** `tutorial` is the first-run guide: one short stop with coaching, never recorded. Click handlers pass an event. */
function startJourney(tutorial = false) {
  if (!cloud.ready) return;
  audio.unlock();
  audio.play('start');
  Object.assign(game, {
    queue: [], index: -1, challenge: null, rows: [], resolved: 0, nextAt: null, intro: null,
    score: 0, streak: 0, bestStreak: 0, firstTotal: 0, firstCorrect: 0, floaters: [],
    coins: [], slowT: 0, transition: null, between: null, boss: null,
  });
  game.journey = {
    stopIndex: -1, stops: [], used: new Set(), misses: new Map(), lastResult: new Map(), answers: [],
    answerSeen: new Set(),
    items: { shield: 0, hourglass: 0 }, coins: 0, spent: 0, riskyRoutes: 0, bossTotal: 0, bossCorrect: 0,
    climb: null, tutorial: tutorial === true,
  };
  if (settings.modeId === 'endless' && !game.journey.tutorial) {
    const tier = startTiers().includes(settings.startTier) ? settings.startTier : 1;
    // `misses`, `answered` and `seen` cover the current tier only: each gatekeeper reviews its own stretch.
    game.journey.climb = { tier, startTier: tier, topTier: tier, stopsInTier: 0, gatekeepers: [], misses: new Map(), answered: [], seen: [] };
  }
  game.biomeId = (BANK_BIOME[settings.bankId] || 'town');
  const runner = game.runner;
  runner.x = runner.tx = ART_WIDTH / 2;
  runner.y = runner.ty = homeY();
  el.titleScreen.hidden = true;
  el.resultsScreen.hidden = true;
  el.pauseScreen.hidden = true;
  el.profileScreen.hidden = true;
  el.welcomeScreen.hidden = true;
  renderItems();
  addStop({ routeId: 'start', biomeId: game.biomeId });
}

function addStop({ routeId, biomeId }) {
  const journey = game.journey;
  journey.stops.push({
    routeId, biomeId, layoutId: journey.tutorial ? 'classic' : ROUTES[routeId].layout ?? settings.layoutId,
    firstTotal: 0, firstCorrect: 0, score: 0, coins: 0, scoreAtStart: game.score, coinsAtStart: journey.coins,
  });
  journey.stopIndex = journey.stops.length - 1;
  if (journey.climb && routeId !== 'boss') journey.climb.stopsInTier += 1;
  beginStop();
}

const directionFor = (index) => {
  const { direction } = DIFFICULTIES[settings.difficultyId];
  return direction === 'alternate' ? (index % 2 === 0 ? 'meaning' : 'word') : direction;
};

function bossQueue() {
  const journey = game.journey;
  const bankWords = words();
  if (journey.climb) {
    const { tier, misses, answered, seen } = journey.climb;
    const known = bankWords.filter((entry) => ['learning', 'mastered'].includes(wordStatus(profile.words[wordKey(entry)])));
    return gatekeeperQuestions({
      kind: gatekeeperFor(tier), tier, words: bankWords, answered, known, seen, directionFor,
      owlEntries: bossEntries({ misses: [...misses.values()], trouble: troubleWords(profile, bankWords), words: bankWords }),
      retry: (entry, direction) => createRetryChallenge({ entry, direction, bankId: settings.bankId, difficultyId: settings.difficultyId, layoutId: settings.layoutId, id: game.retryId++, nativeLanguage: settings.nativeLanguage }),
      nextId: () => game.retryId++,
    }).map((challenge) => ({ ...challenge, retry: false, boss: true }));
  }
  const entries = bossEntries({ misses: [...journey.misses.values()], trouble: troubleWords(profile, bankWords), words: bankWords });
  return entries.map((entry, index) => ({
    ...createRetryChallenge({ entry, direction: directionFor(index), bankId: settings.bankId, difficultyId: settings.difficultyId, layoutId: settings.layoutId, id: game.retryId++, nativeLanguage: settings.nativeLanguage }),
    retry: false, boss: true,
  }));
}

function beginStop() {
  const journey = game.journey;
  const stop = currentStop();
  const route = ROUTES[stop.routeId];
  const isBoss = stop.routeId === 'boss';
  game.queue = isBoss ? bossQueue() : createChallenges({
    bankId: settings.bankId, difficultyId: journey.tutorial ? 'easy' : settings.difficultyId, layoutId: stop.layoutId,
    count: journey.tutorial ? TUTORIAL_QUESTIONS : stopLength(stop.layoutId, settings.difficultyId), exclude: journey.used, order: orderByNeed(profile), nativeLanguage: settings.nativeLanguage,
  }).map((challenge) => ({ ...challenge, retry: false }));
  if (!isBoss) game.queue.forEach((challenge) => challenge.entries.forEach((entry) => journey.used.add(wordKey(entry))));
  Object.assign(game, { index: -1, resolved: 0, rows: [], challenge: null, nextAt: null, between: null });
  ensureGlyphs(game.queue.flatMap((challenge) => challenge.waves.flatMap((wave) => wave.options)));
  if (isBoss) {
    const count = game.queue.length;
    const kind = journey.climb ? gatekeeperFor(journey.climb.tier) : 'owl';
    // In the climb the hearts count down to the pass mark; the journey's owl needs every answer.
    const pass = journey.climb ? passMark(count) : count;
    const [longWord, longMeaning] = pickLongWord(game.lastLongWord);
    game.lastLongWord = longWord;
    game.boss = { kind, hp: pass, total: pass, questions: count, correct: 0, hitT: 0, laughT: 0, enterT: 0, defeatedT: 0, word: longWord, wordMeaning: longMeaning };
    journey.bossTotal += count;
    const missed = journey.misses.size;
    if (journey.climb) {
      setBanner('boss', tr('第 {n} 阶 · 守门人', { n: journey.climb.tier }), tr(GATEKEEPER_INFO[kind].name),
        `${tr(GATEKEEPER_INFO[kind].rule)} · ${tr('{n} 题答对 {pass} 题就能说服它', { n: count, pass })}`);
    } else {
      setBanner('boss', tr('终点 · 守门人'), tr('猫头鹰博士'), missed ? tr('把这趟错过的词再考一遍：{n} 题全对才能说服它', { n: count }) : tr('你一路没错，它要随便考你 {n} 个词', { n: count }));
    }
    audio.play('hoot');
  } else if (journey.tutorial) {
    setBanner('ready', tr('新手引导'), tr('试跑一段'), tr('{n} 道题 · 不计入档案', { n: TUTORIAL_QUESTIONS }));
  } else if (stop.routeId === 'start') {
    setBanner('ready', `${journey.climb ? `${tr('第 {n} 阶', { n: journey.climb.tier })} · ` : ''}${tr('第 {n} 站 · {place}', { n: 1, place: tr(BIOMES[stop.biomeId].label) })}`, tr('准备出发'), `${settings.speed.toFixed(1)}× · ${tr(DIFFICULTIES[settings.difficultyId].label)} · ${settings.modeId === 'endless'
      ? tr('一直跑，暂停后可结算')
      : tr('共 {n} 站 + 守门人', { n: JOURNEY.stops })}`);
  } else {
    setBanner('ready', `${journey.climb ? `${tr('第 {n} 阶', { n: journey.climb.tier })} · ` : ''}${tr('第 {n} 站 · {place}', { n: journey.stopIndex + 1, place: tr(route.name) })}`, tr(BIOMES[stop.biomeId].label), tr(route.summary));
    audio.play('tick');
  }
  game.intro = { at: game.clock, duration: isBoss ? 2 : 1.5 };
  setPhase('intro');
  renderHud();
}

function updateIntro() {
  if (game.clock - game.intro.at < game.intro.duration) return;
  game.intro = null;
  setPhase('running');
  activate(0);
}

function activate(index) {
  const challenge = game.queue[index];
  challenge.progress = createProgress();
  challenge.completed = false;
  game.index = index;
  game.challenge = challenge;
  game.nextAt = null;
  game.lastHit = null;
  const road = roadFor(renderer.view.width);
  const spacing = ROAD_TIMING.waveSpacing * fieldHeight();
  game.rows = challenge.waves.map((wave, waveIndex) => ({
    waveIndex, wave, exited: false, offsetX: 0,
    y: spawnTop() - GATE.height - waveIndex * spacing,
    gates: gateSlots(wave.options.length, road.left, road.width).map((slot, lane) => ({ ...slot, lane, text: wave.options[lane], state: 'idle', stateT: 0, alpha: 1, fade: false })),
  }));
  if (!challenge.boss) spawnCoins();
  if (game.journey?.tutorial) coachFor(index);
  renderAsk();
  renderHud();
  if (challenge.direction === 'meaning') audio.speak(challenge.entries.map((entry) => entry.word).join(', '), entryLanguage(challenge.entries[0]).locale);
}

/** Coin lines trail behind each question, so the quiet stretch between questions still asks for steering. */
function spawnCoins() {
  const road = roadFor(renderer.view.width);
  const last = game.rows.at(-1);
  for (let group = 0; group < rules().coinRate; group += 1) {
    const x0 = road.left + 14 + Math.random() * (road.width - 28);
    const drift = (Math.random() - 0.5) * 10;
    const y0 = last.y - 34 - group * 46;
    for (let i = 0; i < 4; i += 1) {
      game.coins.push({ x: clamp(x0 + drift * i, road.left + 6, road.left + road.width - 6), y: y0 - i * 11, phase: Math.random() * 4 });
    }
  }
}

function fadeGate(gate, delay = 0) {
  gate.fade = true;
  gate.fadeDelay = delay;
}

/** Score text rises from the gate that was hit, above its sign, so it never covers a word. */
function floater(text, color, x = game.lastHit?.x ?? game.runner.x, y = game.lastHit?.y ?? game.runner.y - 4) {
  game.floaters.push({ text, color, x, y, life: 0.9, max: 0.9 });
}

function onHit(row, lane) {
  const challenge = game.challenge;
  if (!hitGate(challenge, challenge.progress, row.waveIndex, lane)) return;
  const gate = row.gates[lane];
  const good = row.wave.correctLanes.includes(lane);
  gate.state = good ? 'hit-good' : 'hit-bad';
  gate.stateT = 0;
  fadeGate(gate, 0.35);
  const cx = gate.x + row.offsetX + gate.width / 2;
  const cy = row.y + GATE.boardHeight / 2;
  game.lastHit = { x: cx, y: Math.max(game.playTop + 2, row.y - 14) };
  burst(game.particles, cx, cy, good ? 'good' : 'bad');
  if (good) game.runner.cheerT = 0.45;
  else {
    game.runner.hurtT = 0.55;
    game.shake = 0.3;
    game.flash = 0.22;
  }
  row.gates.forEach((other) => { if (other !== gate) { other.alpha = 0.35; other.state = 'dim'; } });
  if (challenge.progress.status === 'completed') { complete(); return; }
  audio.play('collect');
  floater(`✓ ${challenge.progress.collectedTargets.size}/${challenge.requiredCount}`, '#a7f070');
  renderAsk();
}

function recordAttempt(challenge) {
  const journey = game.journey;
  const collected = challenge.progress.collectedTargets;
  const tier = journey.climb;
  challenge.entries.forEach((entry, index) => {
    // A spelling question collects letters, not entries: it counts only when the whole word is spelled.
    const ok = challenge.kind === 'spell' ? challenge.progress.outcome === 'correct' : collected.has(index);
    // Keys carry the language, so homographs such as English and French `chat` are tracked apart in mixed runs.
    const key = wordKey(entry);
    if (tier && !challenge.boss) {
      if (!tier.seen.includes(entry)) tier.seen.push(entry);
      if (ok && !challenge.retry) tier.answered.push({ entry, direction: challenge.direction });
      if (!ok) tier.misses.set(key, { entry, count: (tier.misses.get(key)?.count ?? 0) + 1, order: tier.misses.get(key)?.order ?? tier.misses.size });
    }
    journey.lastResult.set(key, ok);
    if (!challenge.retry && !challenge.boss && !journey.answerSeen.has(key)) {
      journey.answers.push({ word: key, correct: ok });
      journey.answerSeen.add(key);
    }
    if (ok) return;
    const miss = journey.misses.get(key) ?? { entry, count: 0, order: journey.misses.size };
    miss.count += 1;
    journey.misses.set(key, miss);
  });
}

function complete() {
  const challenge = game.challenge;
  const { progress } = challenge;
  const journey = game.journey;
  const stop = currentStop();
  const route = rules();
  challenge.completed = true;
  challenge.collected = progress.collectedTargets.size;
  challenge.wrong = progress.outcome === 'wrong';
  const shielded = challenge.wrong && journey.items.shield > 0;
  const multiplier = route.multiplier * (journey.climb ? tierMultiplier(journey.climb.tier) : 1);
  const result = scoreChallenge(game.score, game.streak, challenge, { multiplier, noPenalty: route.noPenalty, shielded });
  const { outcome } = result;
  if (result.blocked === 'shield') journey.items.shield -= 1;
  game.score = result.score;
  game.streak = result.streak;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  game.resolved += 1;
  recordAttempt(challenge);
  if (!challenge.retry && !challenge.boss) {
    game.firstTotal += 1;
    stop.firstTotal += 1;
    if (outcome === 'correct') { game.firstCorrect += 1; stop.firstCorrect += 1; }
  }

  let retryNote = '';
  if (outcome !== 'correct' && !challenge.boss) {
    if (challenge.retry) retryNote = tr('终点的守门人还会再考它');
    else {
      const retries = missedEntries(challenge, progress.collectedTargets).map((entry) => createRetryChallenge({
        entry, direction: challenge.direction, bankId: settings.bankId, difficultyId: settings.difficultyId, layoutId: stop.layoutId, id: game.retryId++, nativeLanguage: settings.nativeLanguage,
      }));
      if (retries.length) {
        game.queue = scheduleRetries(game.queue, game.index, retries);
        const wait = game.queue.indexOf(retries[0]) - game.index - 1;
        retryNote = wait === 0 ? tr('下一题马上再考你一次') : tr('过 {n} 题再考你一次', { n: wait });
      }
    }
  }

  // The result is final: every other gate stops counting. After a miss, the right gates light up.
  for (const row of game.rows) {
    row.gates.forEach((gate, lane) => {
      if (gate.state === 'hit-good' || gate.state === 'hit-bad') return;
      if (outcome !== 'correct' && row.wave.correctLanes.includes(lane) && !row.exited) {
        gate.state = 'reveal';
        gate.alpha = 1;
      } else fadeGate(gate);
    });
  }

  if (challenge.boss) {
    const owlX = ART_WIDTH / 2;
    const owlY = game.playTop + OWL.height / 2;
    if (outcome === 'correct') {
      journey.bossCorrect += 1;
      game.boss.correct += 1;
      game.boss.hp = Math.max(0, game.boss.hp - 1);
      game.boss.hitT = 0.45;
      burst(game.particles, owlX, owlY, 'good');
      floater('−♥', '#b13e53', owlX + 16, owlY - 6);
      audio.play('hit');
      if (game.boss.hp === 0 && !game.boss.defeatedT) {
        game.boss.defeatedT = 0.001;
        burst(game.particles, owlX, owlY, 'poof');
        audio.play('finish');
      }
    } else {
      game.boss.laughT = 0.9;
      audio.play('hoot');
    }
  }

  if (outcome === 'correct') {
    audio.play('correct');
    floater(`+${result.change}`, '#ffcd75');
    if (result.bonus) {
      audio.play('combo');
      floater(tr('连对 +{n}', { n: result.bonus }), '#ef7d57', game.lastHit?.x, (game.lastHit?.y ?? game.runner.y) - 12);
      burst(game.particles, game.runner.x, game.runner.y, 'star');
    }
  } else if (outcome === 'wrong') {
    if (result.blocked === 'shield') {
      audio.play('block');
      floater(tr('护盾挡下'), '#73eff7');
    } else {
      audio.play('wrong');
      floater(result.change ? `${result.change}` : tr('不扣分'), result.change ? '#b13e53' : '#94b0c2');
    }
  } else {
    audio.play('skip');
    floater(tr('跳过'), '#94b0c2', game.runner.x, game.runner.y - 12);
  }
  if (outcome !== 'correct' || challenge.direction === 'word') audio.speak(challenge.entries.map((entry) => entry.word).join(', '), entryLanguage(challenge.entries[0]).locale);
  renderResult(challenge, result, retryNote);
  renderHud();
  renderItems();
  if (journey.tutorial && game.index === 0) coach(outcome === 'correct' ? tr('答对了！路上的金币顺手捡，补给站能买道具') : tr('没关系，没答对的词过几题会再考你一次'));
  game.nextAt = game.clock + ROAD_TIMING.resultMs[outcome] / 1000;
}

function advance() {
  game.nextAt = null;
  game.rows = [];
  // A climb gatekeeper stops asking once the outcome is settled: convinced, or too few questions left.
  const settled = climb() && game.boss && (game.boss.hp === 0 || game.boss.hp > game.queue.length - game.index - 1);
  if (settled || game.index + 1 >= game.queue.length) endStop();
  else if (game.journey.tutorial && game.index + 1 === TUTORIAL_QUESTIONS - 1) showSpeedCoach();
  else activate(game.index + 1);
}

function endStop() {
  const journey = game.journey;
  const stop = currentStop();
  stop.score = game.score - stop.scoreAtStart;
  stop.coins = journey.coins - stop.coinsAtStart;
  game.challenge = null;
  if (journey.tutorial) finishTutorial();
  else if (stop.routeId === 'boss' && game.journey.climb) resolveGatekeeper();
  else if (stop.routeId === 'boss') finishJourney();
  else enterBetween();
}

/** Convinced: up one tier, with a coin reward. Not convinced: the same tier again. Either way the road goes on. */
function resolveGatekeeper() {
  const journey = game.journey;
  const tier = journey.climb;
  const boss = game.boss;
  const convinced = boss.hp === 0;
  const record = { kind: boss.kind, tier: tier.tier, correct: boss.correct, total: boss.questions, convinced };
  tier.gatekeepers.push(record);
  currentStop().gatekeeper = record;
  if (convinced) {
    tier.tier += 1;
    tier.topTier = Math.max(tier.topTier, tier.tier);
    journey.coins += CLIMB.reward;
  }
  Object.assign(tier, { stopsInTier: 0, answered: [], seen: [] });
  tier.misses.clear();
  game.boss = null;
  enterBetween();
  game.lastHit = { x: game.runner.x, y: game.runner.y - 16 };
  if (convinced) {
    floater(tr('升到第 {n} 阶！', { n: tier.tier }), '#a7f070');
    floater(tr('+{n} 金币', { n: CLIMB.reward }), '#ffcd75', game.runner.x, game.runner.y - 28);
    audio.play('finish');
  } else floater(tr('留在第 {n} 阶，再爬一次', { n: tier.tier }), '#ffcd75');
}

/**
 * Between stops the road brings a fork (except before the gatekeeper) and then a supply stall.
 * Both are chosen by running: the side you are on when the fork arrives, the stall you touch.
 */
function enterBetween() {
  const road = roadFor(renderer.view.width);
  const beforeBoss = climb() ? climb().stopsInTier >= CLIMB.stopsPerTier : nextStopKind(settings.modeId, game.journey.stops.length) === 'boss';
  const here = game.transition?.to ?? game.biomeId;
  let top = game.playTop;
  let fork = null;
  let options = null;
  if (!beforeBoss) {
    options = drawRoutes({ currentBiome: here, layoutId: settings.layoutId, biomes: Object.keys(BIOMES), ...(climb() ? { riskyRoutes: riskyRoutesFor(climb().tier, settings.layoutId) } : {}) });
    const half = Math.floor(road.width / 2);
    fork = {
      kind: 'fork', y: top - FORK.height,
      signs: options.map((option, side) => {
        const route = ROUTES[option.routeId];
        return {
          side, x: side === 0 ? road.left + 1 : road.left + half + 2, width: half - 3, risky: route.risky, state: 'idle', alpha: 1,
          title: tr(BIOMES[option.biomeId].label), subtitle: route.multiplier !== 1 ? `${tr(route.name)} ×${route.multiplier}` : tr(route.name),
        };
      }),
    };
    top = fork.y - Math.round(fieldHeight() * 0.3);
  }
  const stallWidth = Math.round(road.width * 0.3);
  const margin = Math.round(road.width * 0.1);
  const shop = {
    kind: 'shop', y: top - STALL.height,
    stalls: [['shield', road.left + margin], ['hourglass', road.left + road.width - margin - stallWidth]].map(([itemId, x]) => ({
      itemId, x, width: stallWidth, price: SHOP[itemId], state: 'idle', alpha: 1, affordable: true,
    })),
  };
  game.between = {
    fork, shop, options, decided: beforeBoss, shopDone: false, nextAt: null, shopBannerAt: beforeBoss ? game.clock : null,
    chosen: beforeBoss ? { routeId: 'boss', biomeId: here } : null,
  };
  game.rows = fork ? [fork, shop] : [shop];
  setPhase('crossroads');
  if (fork) renderForkBanner(options);
  renderHud();
  audio.play('tick');
}

function renderShopBanner() {
  const beforeBoss = game.between.chosen?.routeId === 'boss';
  setBanner('shop', beforeBoss ? tr('补给站 · 前面就是守门人') : tr('补给站 · 撞上摊位就买，绕开就不买'), tr('钱包 {n} 金币', { n: wallet() }),
    tr('◀ 护盾 {shield}：挡一次答错 · 沙漏 {hourglass}：慢动作 ▶', SHOP));
}

function decideFork(side) {
  const between = game.between;
  const journey = game.journey;
  const option = between.options[side];
  const route = ROUTES[option.routeId];
  between.decided = true;
  between.chosen = option;
  between.fork.signs[side].state = 'chosen';
  between.fork.signs[1 - side].alpha = 0.3;
  journey.items = grantItems(journey.items, route.reward);
  journey.coins += route.reward.coins ?? 0;
  if (route.risky) journey.riskyRoutes += 1;
  const sign = between.fork.signs[side];
  game.lastHit = { x: sign.x + sign.width / 2, y: Math.max(game.playTop + 2, between.fork.y - 12) };
  floater(`→ ${tr(BIOMES[option.biomeId].label)}`, '#a7f070');
  if (Object.keys(route.reward).length) floater(`+${rewardText(route.reward)}`, '#ffcd75', game.lastHit.x, game.lastHit.y - 12);
  burst(game.particles, game.lastHit.x, between.fork.y + 10, 'good');
  audio.play('choose');
  game.transition = { from: game.transition?.to ?? game.biomeId, to: option.biomeId, start: game.distance };
  if (game.transition.from === game.transition.to) game.transition = null;
  between.shopBannerAt = game.clock + 1.1;
  setBanner('ready', tr('岔路口 · 已选定'), tr(BIOMES[option.biomeId].label), tr('{route}：{summary} · 奖励 {reward}', { route: tr(route.name), summary: tr(route.summary), reward: rewardText(route.reward) }));
  renderItems();
  renderHud();
}

function tryBuy(stall) {
  const journey = game.journey;
  const result = buyItem({ items: journey.items, wallet: wallet(), itemId: stall.itemId });
  game.lastHit = { x: stall.x + stall.width / 2, y: Math.max(game.playTop + 2, game.between.shop.y - 12) };
  if (result.ok) {
    journey.items = result.items;
    journey.spent += result.price;
    stall.state = 'bought';
    stall.fade = true;
    stall.fadeDelay = 0.5;
    floater(`+${tr(ITEM_NAMES[stall.itemId])}`, '#a7f070');
    floater(tr('−{n} 金币', { n: result.price }), '#ffcd75', game.lastHit.x, game.lastHit.y - 12);
    burst(game.particles, game.lastHit.x, game.between.shop.y + STALL.height - 8, 'good');
    audio.play('buy');
  } else {
    stall.state = result.reason;
    floater(result.reason === 'poor' ? tr('还差 {n} 金币', { n: result.price - wallet() }) : tr('带不下了，最多 {n} 个', { n: JOURNEY.itemCap }), '#b13e53');
    audio.play('deny');
  }
  renderItems();
  renderHud();
  renderShopBanner();
}

function updateBetween(dt, velocity) {
  const between = game.between;
  const journey = game.journey;
  for (const row of game.rows) row.y += velocity * dt;
  for (const stall of between.shop.stalls) {
    stall.affordable = wallet() >= stall.price && journey.items[stall.itemId] < JOURNEY.itemCap;
    if (!stall.fade) continue;
    if (stall.fadeDelay > 0) { stall.fadeDelay -= dt; continue; }
    stall.alpha = Math.max(0, stall.alpha - dt / 0.3);
    if (stall.alpha === 0) stall.state = 'gone';
  }
  const runner = game.runner;
  if (between.fork && !between.decided && between.fork.y + FORK.height >= runner.y + RUNNER.hitbox.dy) decideFork(runner.x < ART_WIDTH / 2 ? 0 : 1);
  if (between.shopBannerAt !== null && game.clock >= between.shopBannerAt) {
    between.shopBannerAt = null;
    renderShopBanner();
  }
  const { shop } = between;
  if (!between.shopDone) {
    if (shop.y >= game.playTop) {
      const hitbox = runnerHitbox();
      for (const stall of shop.stalls) {
        if (stall.state !== 'idle') continue;
        const rect = { left: stall.x + 1, right: stall.x + stall.width - 1, top: shop.y, bottom: shop.y + STALL.height };
        if (touchedGate(hitbox, [rect]) !== null) tryBuy(stall);
      }
    }
    if (shop.y > runner.y + RUNNER.height) {
      between.shopDone = true;
      between.nextAt = game.clock + 0.4;
    }
  }
  if (between.shopDone && between.decided && game.clock >= between.nextAt) addStop(between.chosen);
}

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function finishJourney() {
  const journey = game.journey;
  const stop = currentStop();
  if (stop && stop.routeId !== 'boss') {
    stop.score = game.score - stop.scoreAtStart;
    stop.coins = journey.coins - stop.coinsAtStart;
  }
  // Ending the climb mid-gatekeeper leaves that fight unfinished: shown in the recap, never counted as convinced.
  if (journey.climb && stop?.routeId === 'boss' && !stop.gatekeeper && game.boss) {
    stop.gatekeeper = { kind: game.boss.kind, tier: journey.climb.tier, correct: game.boss.correct, total: game.boss.questions, convinced: false, unfinished: true };
  }
  // The run's own bank first: a custom list may give a word another meaning than the built-in banks.
  const runIndex = new Map(words().map((entry) => [wordKey(entry), entry]));
  const entryFor = (key) => runIndex.get(key) ?? WORD_INDEX.get(key);
  const stillMissed = [...journey.lastResult].filter(([, ok]) => !ok).map(([key]) => entryFor(key));
  const recovered = [...journey.misses.keys()].filter((key) => journey.lastResult.get(key)).map(entryFor);
  const run = {
    date: today(), modeId: settings.modeId, bankId: settings.bankId, difficultyId: settings.difficultyId, layoutId: settings.layoutId, characterId: settings.characterId,
    score: game.score, coins: journey.coins, spent: journey.spent, bestStreak: game.bestStreak, firstTotal: game.firstTotal, firstCorrect: game.firstCorrect,
    recovered: recovered.length, riskyRoutes: journey.riskyRoutes, biomes: [...new Set(journey.stops.map((stop) => stop.biomeId))],
    boss: journey.climb
      ? { total: journey.bossTotal, correct: journey.bossCorrect, defeated: journey.climb.gatekeepers.some((item) => item.correct === item.total) }
      : { total: journey.bossTotal, correct: journey.bossCorrect, defeated: journey.bossTotal > 0 && journey.bossCorrect === journey.bossTotal },
    climb: journey.climb ? { startTier: journey.climb.startTier, topTier: journey.climb.topTier, gatekeepers: journey.climb.gatekeepers.map(({ kind, tier, convinced }) => ({ kind, tier, convinced })) } : undefined,
    answers: journey.answers,
  };
  const result = recordJourney(profile, run);
  profile = result.profile;
  cloud.record(run);
  setPhase('results');
  audio.play('finish');
  game.coins = [];
  game.slowT = 0;
  const { html, mood } = settlementHtml({
    run, result, stops: journey.stops, stillMissed, recovered, newlyMastered: result.newlyMastered.map(entryFor),
  });
  el.resultsPanel.innerHTML = html;
  paintPortrait(el.resultsPanel.querySelector('.portrait'), settings.characterId, mood);
  paintIcons(el.resultsPanel);
  if (mood === 'happy') game.runner.cheerT = 0.45;
  el.resultsScreen.hidden = false;
  el.resultsScreen.scrollTop = 0;
  el.resultsScreen.querySelector('#again-button')?.focus({ preventScroll: true });
  renderTitleProfile();
  renderItems();
}

/* ---------- Per-frame update ---------- */

function runnerHitbox() {
  const { hitbox } = RUNNER;
  const left = game.runner.x - RUNNER.width / 2 + hitbox.dx;
  const top = game.runner.y + hitbox.dy;
  return { left, right: left + hitbox.width, top, bottom: top + hitbox.height };
}

function gateRect(row, gate) {
  const x = gate.x + row.offsetX;
  return { left: x + 1, right: x + gate.width - 1, top: row.y, bottom: row.y + GATE.height };
}

function moveRunner(dt, velocity) {
  const runner = game.runner;
  const { minX, maxX, minY, maxY } = bounds();
  if (controllable()) {
    const horizontal = (game.keys.has('right') ? 1 : 0) - (game.keys.has('left') ? 1 : 0);
    const vertical = (game.keys.has('down') ? 1 : 0) - (game.keys.has('up') ? 1 : 0);
    if (horizontal || vertical) {
      runner.tx = clamp(runner.x + horizontal * 16, minX, maxX);
      runner.ty = clamp(runner.y + vertical * 14, minY, maxY);
    }
  } else if (game.phase === 'title' || game.phase === 'results') {
    // Title and results: the runner jogs on its own behind the panel.
    runner.tx = ART_WIDTH / 2 + Math.sin(game.clock * 0.7) * 26;
    runner.ty = homeY();
  }
  const keyboard = controllable() && game.keys.size > 0;
  const easing = 1 - Math.exp(-dt / (keyboard ? 0.09 : 0.15));
  runner.x = clamp(runner.x + (runner.tx - runner.x) * easing, minX, maxX);
  runner.y = clamp(runner.y + (runner.ty - runner.y) * easing, minY, maxY);
  // On the road the runner always runs; on the farm the legs move only while walking somewhere.
  const walking = game.phase !== 'farm' || Math.hypot(runner.tx - runner.x, runner.ty - runner.y) > 0.8;
  if (walking) runner.stride += dt * (6 + velocity / 6);
  runner.hurtT = Math.max(0, runner.hurtT - dt);
  runner.cheerT = Math.max(0, runner.cheerT - dt);
  runner.dustT -= dt;
  if (walking && runner.dustT <= 0 && !reducedMotion) {
    runner.dustT = 0.14;
    burst(game.particles, runner.x + (Math.random() < 0.5 ? -3 : 2), runner.y + RUNNER.height - 1, 'dust', velocity);
  }
}

function updateRows(dt, velocity) {
  const sway = rules().sway;
  for (const row of game.rows) {
    row.y += velocity * dt;
    row.offsetX = sway ? Math.round(Math.sin(game.clock * 1.8 + row.waveIndex * 1.3) * 10) : 0;
    for (const gate of row.gates) {
      gate.stateT += dt;
      if (!gate.fade) continue;
      if (gate.fadeDelay > 0) { gate.fadeDelay -= dt; continue; }
      gate.alpha = Math.max(0, (gate.alpha ?? 1) - dt / 0.3);
      if (gate.alpha === 0) gate.state = 'gone';
    }
  }
  if (game.nextAt !== null) {
    if (game.clock >= game.nextAt) advance();
    return;
  }
  const challenge = game.challenge;
  const hitbox = runnerHitbox();
  for (const row of game.rows) {
    if (row.exited) continue;
    const rects = row.gates.map((gate) => gateRect(row, gate));
    if (expireWave(challenge, challenge.progress, row.waveIndex, rects, renderer.view.height)) {
      row.exited = true;
      if (challenge.progress.status === 'completed') { complete(); return; }
      continue;
    }
    // A wave only counts once it has fully come out from under the banner (or the owl).
    if (row.y < spawnTop() || challenge.progress.handledWaves.has(row.waveIndex)) continue;
    const lane = touchedGate(hitbox, rects);
    if (lane !== null) {
      onHit(row, lane);
      if (challenge.completed) return;
    }
  }
}

function updateCoins(dt, velocity) {
  const { x, y } = game.runner;
  for (let i = game.coins.length - 1; i >= 0; i -= 1) {
    const coin = game.coins[i];
    coin.y += velocity * dt;
    const dx = coin.x - x;
    const dy = coin.y + COIN_SIZE / 2 - (y + RUNNER.height / 2);
    if (dx * dx + dy * dy < 90 && coin.y > game.playTop) {
      game.coins.splice(i, 1);
      game.journey.coins += 1;
      burst(game.particles, coin.x, coin.y + 3, 'coin');
      audio.play('coin');
      el.coins.textContent = wallet();
    } else if (coin.y > renderer.view.height + 4) game.coins.splice(i, 1);
  }
}

function update(dt) {
  const velocity = scrollSpeed(fieldHeight(), currentSpeed());
  game.clock += dt;
  game.distance += velocity * dt;
  moveRunner(dt, velocity);
  updateParticles(game.particles, dt);
  weather(game.particles, game.transition?.to ?? game.biomeId, renderer.view, dt, velocity);
  for (let i = game.floaters.length - 1; i >= 0; i -= 1) {
    game.floaters[i].life -= dt;
    if (game.floaters[i].life <= 0) game.floaters.splice(i, 1);
  }
  game.shake = Math.max(0, game.shake - dt);
  game.flash = Math.max(0, game.flash - dt);
  if (game.slowT > 0) {
    game.slowT = Math.max(0, game.slowT - dt);
    if (game.slowT === 0) renderItems();
  }
  if (game.transition && game.distance - game.transition.start > renderer.view.height + 8) {
    game.biomeId = game.transition.to;
    game.transition = null;
  }
  if (game.boss) {
    const boss = game.boss;
    boss.enterT += dt;
    boss.hitT = Math.max(0, boss.hitT - dt);
    boss.laughT = Math.max(0, boss.laughT - dt);
    if (boss.defeatedT > 0) boss.defeatedT += dt;
  }
  if (game.journey && game.phase !== 'title' && game.phase !== 'results') updateCoins(dt, velocity);
  if (game.phase === 'intro') updateIntro();
  if (game.phase === 'crossroads') updateBetween(dt, velocity);
  if (game.phase === 'running') updateRows(dt, velocity);
  if (game.phase === 'farm') updateFarmFocus();
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  const dt = game.lastFrame ? clamp((timestamp - game.lastFrame) / 1000, 0, 0.05) : 0;
  game.lastFrame = timestamp;
  if (game.phase !== 'paused' && !game.hold) update(dt);
  draw();
  syncMusic();
}

function draw() {
  const fog = rules().fog && (game.phase === 'running' || game.phase === 'intro');
  renderer.render({
    biomeId: game.biomeId, distance: game.distance, time: game.clock, rows: game.rows, coins: game.coins, playTop: game.playTop,
    runner: { ...game.runner, species: settings.characterId },
    farm: game.phase === 'farm' ? farmScene() : null,
    particles: game.particles, floaters: game.floaters,
    transition: game.transition && { to: game.transition.to, boundary: game.distance - game.transition.start },
    fogLine: fog ? Math.round(game.playTop + fieldHeight() * 0.28) : 0,
    boss: game.boss && game.boss.defeatedT < 0.8 ? game.boss : null,
    slow: game.slowT,
    shake: reducedMotion ? 0 : game.shake, flash: reducedMotion ? 0 : game.flash,
  });
  if (game.phase === 'title') drawTitlePortrait();
}

/* ---------- Music follows the scene: every place has its own tune, and so do the gatekeeper and the settlement ---------- */

function musicCue() {
  if (game.phase === 'title') return 'title';
  if (game.phase === 'results') return 'results';
  if (game.boss) return 'boss';
  // Once a fork is chosen, the next place's tune starts while its ground scrolls in.
  return game.between?.chosen?.biomeId ?? currentStop()?.biomeId ?? game.biomeId;
}

/** Fast roads play a little faster, the hourglass slows the music with the road, fog and the pause panel muffle it. */
function musicMood() {
  if (game.phase === 'title' || game.phase === 'results') return { tempo: 1, muffle: 0 };
  const route = game.between?.chosen ? ROUTES[game.between.chosen.routeId] : rules();
  const slow = game.slowT > 0;
  const foggy = route.fog && !game.between;
  return {
    tempo: (1 + route.speed * 0.4) * (slow ? 0.8 : 1),
    muffle: game.phase === 'paused' ? 1 : Math.max(slow ? 0.3 : 0, foggy ? 0.4 : 0),
  };
}

function syncMusic() {
  audio.setScene(musicCue(), musicMood());
}

/* ---------- Phases, pause and overlays ---------- */

function setPhase(phase) {
  game.phase = phase;
  el.stage.dataset.phase = phase;
  // Straight away rather than on the next frame: a tab hidden mid-run gets no more frames until it returns.
  syncMusic();
}

function pause() {
  // The farm runs on the clock, not on the road, so there is nothing to pause.
  if (!controllable() || game.phase === 'farm') return;
  game.pausedFrom = game.phase;
  setPhase('paused');
  el.pauseScreen.hidden = false;
  el.quitButton.textContent = settings.modeId === 'endless' && game.firstTotal > 0 ? tr('结束无尽模式并结算') : tr('结束本轮，回到起点');
  el.resumeButton.focus({ preventScroll: true });
}

function resume() {
  if (game.phase !== 'paused') return;
  audio.unlock();
  setPhase(game.pausedFrom || 'running');
  el.pauseScreen.hidden = true;
  game.lastFrame = 0;
}

function showTitle(openSetup = false) {
  setPhase('title');
  Object.assign(game, { rows: [], challenge: null, journey: null, coins: [], boss: null, between: null, transition: null, slowT: 0 });
  game.biomeId = (BANK_BIOME[settings.bankId] || 'town');
  el.pauseScreen.hidden = true;
  el.resultsScreen.hidden = true;
  el.profileScreen.hidden = true;
  el.welcomeScreen.hidden = true;
  el.speedScreen.hidden = true;
  el.coach.hidden = true;
  el.farmBar.hidden = true;
  el.farmScreen.hidden = true;
  el.titleScreen.hidden = false;
  renderFarmBadge();
  toggleSetup(openSetup);
  el.storeScreen.hidden = true;
  el.fullVersionButton.hidden = !hasStore() || hasFullVersion();
  renderTitleProfile();
  renderItems();
  el.startButton.focus({ preventScroll: true });
}

function toggleSetup(open) {
  el.setup.hidden = !open;
  el.toggleSetup.setAttribute('aria-expanded', String(open));
  el.toggleSetup.textContent = open ? tr('收起设置 ▴') : tr('调整路线 ▾');
}

/* ---------- Title screen: summary, chips and a live preview behind the panel ---------- */

const LAYOUT_TEXT = { classic: ['2 门', '每题 2 选 1'], '2+2': ['2+2', '前后两组 · 4 门'], '2+3': ['2+3', '前后两组 · 5 门'] };

function renderSummary() {
  const bank = findBank(settings.bankId, settings.nativeLanguage);
  const character = CHARACTERS[settings.characterId];
  const perStop = stopLength(settings.layoutId, settings.difficultyId);
  const startTier = startTiers().includes(settings.startTier) ? settings.startTier : 1;
  const route = settings.modeId === 'endless'
    ? `${tr('无尽 · 每站 {n} 题', { n: perStop })}${startTier > 1 ? ` · ${tr('从第 {n} 阶出发', { n: startTier })}` : ''}`
    : tr('{stops} 站×{n} 题 + 守门人', { stops: JOURNEY.stops, n: perStop });
  el.setupSummary.textContent = `${tr(character.name)} · ${bankLabel(bank)} · ${tr(DIFFICULTIES[settings.difficultyId].label)} · ${route} · ${tr(LAYOUT_TEXT[settings.layoutId][0])} · ${settings.speed.toFixed(1)}×`;
  el.titlePitch.innerHTML = settings.modeId === 'endless'
    ? tr('碰写着正确答案的门，不会就从门缝绕开。<br />每两站一位守门人，说服它就升一阶，越往上越快。')
    : tr('碰写着正确答案的门，不会就从门缝绕开。<br />每到岔路口挑一条路，终点有守门人等你。');
}

function renderTitleProfile() {
  const level = levelFor(profile.xp);
  el.profileButton.querySelector('b').textContent = `Lv.${level.level}`;
  el.profileButton.querySelector('span').textContent = tr('{title} · 个人档案', { title: tr(level.title) });
  renderStartChips();
}

function chip(name, value, title, detail, checked, type = 'radio') {
  const label = document.createElement('label');
  label.className = 'chip';
  label.innerHTML = `<input type="${type}" name="${name}" value="${value}"${checked ? ' checked' : ''} /><span><b></b><small></small></span>`;
  label.querySelector('b').textContent = title;
  label.querySelector('small').textContent = detail;
  return label;
}

function paintPortrait(canvas, species, mood) {
  // Soft portraits are painted at 8× and shown at up to 64 CSS pixels, so they get a sharper canvas.
  const size = settings.artStyle === 'soft' ? 128 : 16;
  if (canvas.width !== size) canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = settings.artStyle === 'soft';
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(renderer.characterArt(species).portrait[mood], 0, 0, canvas.width, canvas.height);
}

let lastPortrait = '';
function drawTitlePortrait() {
  // Blink between calm and happy so the chosen character feels alive.
  const mood = Math.floor(game.clock / 1.6) % 3 === 2 ? 'happy' : 'calm';
  const key = `${settings.characterId}|${mood}`;
  if (key === lastPortrait) return;
  lastPortrait = key;
  paintPortrait(el.titlePortrait, settings.characterId, mood);
}

const STYLE_TEXT = { pixel: ['像素', '复古方块'], soft: ['精致', '柔和线条，毛茸茸的角色'] };

function buildSetup() {
  el.characterChips.replaceChildren(...Object.entries(CHARACTERS).map(([id, character]) => {
    const node = chip('character', id, tr(character.name), `${tr(character.species)} · ${tr(character.blurb)}`, id === settings.characterId);
    const portrait = document.createElement('canvas');
    portrait.width = 16;
    portrait.height = 16;
    portrait.setAttribute('aria-hidden', 'true');
    paintPortrait(portrait, id, 'calm');
    node.querySelector('span').prepend(portrait);
    return node;
  }));
  el.styleChips.replaceChildren(...ART_STYLES.map((id) => chip('style', id, tr(STYLE_TEXT[id][0]), tr(STYLE_TEXT[id][1]), id === settings.artStyle)));
  el.nativeChips.replaceChildren(...NATIVE_LANGUAGES.map((language) => chip('native', language.id, language.label,
    tr('界面和释义'), language.id === settings.nativeLanguage)));
  el.nativeChips.closest('fieldset').hidden = NATIVE_LANGUAGES.length < 2;
  el.styleChips.closest('fieldset').hidden = ART_STYLES.length < 2;
  const mixable = mixableLanguages(settings.nativeLanguage);
  el.mixToggleLabel.hidden = mixable.length < 2;
  el.languageChips.closest('fieldset').hidden = mixable.length < 2 && TARGET_LANGUAGES.filter((language) => nativeBanks().some((bank) => bank.language === language.id)).length < 2;
  el.mixToggle.checked = settings.mixing;
  if (settings.mixing) renderMixChips(mixable);
  else {
    const targets = TARGET_LANGUAGES.filter((language) => nativeBanks().some((bank) => bank.language === language.id));
    el.languageChips.replaceChildren(...targets.map((language) => chip('language', language.id, languageName(language.id), language.locale, language.id === bankLanguage(settings.bankId).id)));
    el.bankChips.replaceChildren(...nativeBanks().filter((bank) => bank.language === bankLanguage(settings.bankId).id).map((bank) => chip('bank', bank.id, bankLabel(bank),
      bank.sourceCount ? tr('{n} 词', { n: bank.count }) : tr('{n} 词 · {description}', { n: bank.count, description: tr(bank.description) }), bank.id === settings.bankId)));
  }
  // Outside the iOS app the full version cannot be bought, so the field only exists where it can be.
  el.listsField.hidden = !hasFullVersion() && !hasStore();
  el.listsLocked.hidden = hasFullVersion();
  el.listChips.replaceChildren(...customBanksFor(settings.nativeLanguage).map((bank) => chip('bank', bank.id, bank.label,
    tr('{language} · {n} 词', { language: languageName(bank.language), n: bank.count }), bank.id === settings.bankId)));
  el.bankNote.hidden = settings.nativeLanguage !== 'zh';
  el.bankNoteNative.hidden = settings.nativeLanguage === 'zh';
  el.modeChips.replaceChildren(...Object.entries(MODES).map(([id, label]) => chip('mode', id, tr(label),
    id === 'endless' ? tr('逐阶爬升 · 三位守门人轮流把关') : tr('{n} 站岔路 · 守门人复习', { n: JOURNEY.stops }), id === settings.modeId)));
  renderStartChips();
  renderDifficultyChips();
  el.layoutChips.replaceChildren(...Object.keys(TRACK_LAYOUTS).map((id) => chip('layout', id, tr(LAYOUT_TEXT[id][0]), tr(LAYOUT_TEXT[id][1]), id === settings.layoutId)));
  el.voiceToggle.checked = settings.voice;
  renderSpeed();
  renderSummary();
}

/** Mixing: learning languages become checkboxes, and each chosen language gets its own row of levels. */
function renderMixChips(mixable) {
  const selection = mixSelection();
  el.languageChips.replaceChildren(...mixable.map((language) => chip('mixlang', language, languageName(language),
    TARGET_LANGUAGES.find((item) => item.id === language).locale, language in selection, 'checkbox')));
  el.bankChips.replaceChildren(...Object.entries(selection).map(([language, level]) => {
    const row = document.createElement('div');
    row.className = 'mix-row';
    const name = document.createElement('b');
    name.textContent = languageName(language);
    row.append(name, ...nativeBanks().filter((bank) => bank.language === language && bank.level).map((bank) => chip(`level-${language}`, bank.level, bank.level,
      '', bank.level === level)));
    return row;
  }));
  if (Object.keys(selection).length < 2) {
    const hint = document.createElement('p');
    hint.className = 'bank-note';
    hint.textContent = tr('再选一种语言就能混合；最多 4 种');
    el.bankChips.append(hint);
  }
}

/** Endless mode can start from any checkpoint already reached with this bank. */
function renderStartChips() {
  const tiers = startTiers();
  if (!tiers.includes(settings.startTier)) settings.startTier = 1;
  el.startField.hidden = settings.modeId !== 'endless' || tiers.length < 2;
  el.startChips.replaceChildren(...tiers.map((tier) => chip('start', String(tier), tr('第 {n} 阶', { n: tier }),
    `${tr(GATEKEEPER_INFO[gatekeeperFor(tier)].name)} · +${tierSpeed(tier).toFixed(1)}× · ×${tierMultiplier(tier)}`, tier === settings.startTier)));
}

function renderDifficultyChips() {
  const target = isMixed() ? Object.keys(mixSelection()).map((language) => languageName(language)).join('/') : languageName(bankLanguage(settings.bankId).id);
  const names = { target, native: languageName(settings.nativeLanguage) };
  const directions = { meaning: tr('{target} → {native}', names), alternate: tr('{target}与{native}交替', names), word: tr('{native} → {target}', names) };
  el.difficultyChips.replaceChildren(...Object.entries(DIFFICULTIES).map(([id, difficulty]) => chip(
    'difficulty', id, tr(difficulty.label), `${tr('每站 {n} 题', { n: stopLength(settings.layoutId, id) })} · ${directions[difficulty.direction]}`, id === settings.difficultyId,
  )));
}

el.setup.addEventListener('change', (event) => {
  const { name, value } = event.target;
  if (name === 'native') {
    const level = bankLevel();
    settings.nativeLanguage = value;
    applyNativeLanguage();
    if (!findBank(settings.bankId, value)) settings.bankId = defaultBankFor(value, level);
    if (mixableLanguages(value).length < 2) settings.mixing = false;
    game.biomeId = BANK_BIOME[settings.bankId] || 'town';
    buildSetup();
    toggleSetup(true);
    renderTitleProfile();
    setSound(settings.sound);
    if (cloudMessage) el.cloudStatus.textContent = tr(cloudMessage);
  }
  if (name === 'language') {
    const level = bankLevel();
    settings.bankId = nativeBanks().find((bank) => bank.language === value && bank.level === level)?.id
      ?? nativeBanks().find((bank) => bank.language === value).id;
    game.biomeId = 'town';
    buildSetup();
  }
  if (event.target === el.mixToggle) {
    settings.mixing = el.mixToggle.checked;
    if (settings.mixing && !Object.keys(mixSelection()).length) settings.bankId = defaultBankFor(settings.nativeLanguage, bankLevel());
    if (!settings.mixing && isMixed()) settings.bankId = mixParts(settings.bankId)[0];
    game.biomeId = 'town';
    buildSetup();
  }
  if (name === 'mixlang') {
    const selection = mixSelection();
    if (event.target.checked && Object.keys(selection).length < 4) selection[value] = bankLevel();
    // At least one language stays chosen; a fifth is refused.
    else if (!event.target.checked && Object.keys(selection).length > 1) delete selection[value];
    setMixSelection(selection);
    buildSetup();
  }
  if (name?.startsWith('level-')) {
    setMixSelection({ ...mixSelection(), [name.slice('level-'.length)]: value });
    renderDifficultyChips();
    renderStartChips();
  }
  if (name === 'character') settings.characterId = value;
  if (name === 'style') {
    settings.artStyle = value;
    applyArtStyle();
    layout();
    buildSetup();
  }
  if (name === 'bank') {
    settings.bankId = value;
    renderDifficultyChips();
    renderStartChips();
    game.biomeId = (BANK_BIOME[value] || 'town');
    // A list replaces the language and level rows, so they are redrawn without a choice.
    if (value.startsWith(CUSTOM_PREFIX) || settings.mixing) { settings.mixing = false; buildSetup(); }
  }
  if (name === 'mode') { settings.modeId = value; renderStartChips(); }
  if (name === 'start') settings.startTier = Number(value);
  if (name === 'difficulty') settings.difficultyId = value;
  if (name === 'layout') { settings.layoutId = value; renderDifficultyChips(); }
  if (event.target === el.voiceToggle) { settings.voice = el.voiceToggle.checked; audio.setVoice(settings.voice); }
  if (event.target === el.musicToggle) setMusic(el.musicToggle.checked);
  lastPortrait = '';
  renderSummary();
  saveSettings();
});
el.setup.addEventListener('submit', (event) => event.preventDefault());
el.setupSpeed.addEventListener('input', () => setSpeed(Number(el.setupSpeed.value)));
el.pauseSpeed.addEventListener('input', () => setSpeed(Number(el.pauseSpeed.value)));
el.pauseMusic.addEventListener('change', () => setMusic(el.pauseMusic.checked));

/* ---------- Settlement and profile panels ---------- */

const profileView = { bankId: 'mixed', filter: 'mastered', page: 0, confirmReset: false, from: 'title' };
// History may name banks from another native language, so labels come from every bank.
const ALL_BANKS = [...BANK_INFO, ...CHINESE_BANKS];

function renderProfile() {
  const own = customBanksFor(settings.nativeLanguage);
  el.profilePanel.innerHTML = profileHtml({ profile, banks: [...nativeBanks(), ...own], allBanks: [...ALL_BANKS, ...own], ...profileView });
  paintPortrait(el.profilePanel.querySelector('.portrait'), settings.characterId, 'happy');
  paintIcons(el.profilePanel);
}

function openProfile(from) {
  Object.assign(profileView, { from, bankId: settings.bankId, filter: 'mastered', page: 0, confirmReset: false });
  renderProfile();
  el.titleScreen.hidden = true;
  el.resultsScreen.hidden = true;
  el.profileScreen.hidden = false;
  el.profileScreen.scrollTop = 0;
  el.profilePanel.querySelector('[data-close]')?.focus({ preventScroll: true });
}

function closeProfile() {
  el.profileScreen.hidden = true;
  if (profileView.from === 'results') el.resultsScreen.hidden = false;
  else showTitle(false);
}

el.profilePanel.addEventListener('click', async (event) => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.classList.contains('say')) { audio.unlock(); audio.speak(target.dataset.word, target.dataset.language); return; }
  if (target.dataset.bank) { profileView.bankId = target.dataset.bank; profileView.page = 0; }
  if (target.dataset.filter) { profileView.filter = target.dataset.filter; profileView.page = 0; }
  if (target.dataset.page) profileView.page = Math.max(0, profileView.page + (target.dataset.page === 'next' ? 1 : -1));
  if (target.dataset.close) { closeProfile(); return; }
  if (target.id === 'reset-profile') {
    if (profileView.confirmReset) {
      if (await cloud.reset()) profileView.confirmReset = false;
    } else profileView.confirmReset = true;
  } else profileView.confirmReset = false;
  renderProfile();
});

el.resultsPanel.addEventListener('click', (event) => {
  const say = event.target.closest('.say');
  if (say) { audio.unlock(); audio.speak(say.dataset.word, say.dataset.language); }
  if (event.target.closest('#again-button')) startJourney();
  if (event.target.closest('#change-button')) showTitle(true);
  if (event.target.closest('[data-open="profile"]')) openProfile('results');
});

/* ---------- My word lists (full version) ---------- */

const listView = { mode: 'overview', id: null, draft: null, confirmDelete: null, notice: '' };
const listLanguages = () => TARGET_LANGUAGES.map((language) => language.id).filter((id) => id !== settings.nativeLanguage);
const ownLists = () => customLists.filter((list) => list.native === settings.nativeLanguage);

function checkDraft() {
  const parsed = parseEntries(listView.draft.text);
  const errors = listErrors({ ...listView.draft, native: settings.nativeLanguage, entries: parsed.entries },
    { languages: listLanguages(), listCount: customLists.length, editing: Boolean(listView.id) });
  return { parsed, errors };
}

function renderListPreview(notice = '') {
  const check = checkDraft();
  el.listsPanel.querySelector('.list-preview').innerHTML = listPreviewHtml({ ...check, notice });
  el.listsPanel.querySelector('[data-save]').disabled = check.errors.length > 0;
}

function renderLists() {
  if (listView.mode === 'edit') {
    el.listsPanel.innerHTML = listEditorHtml({ draft: listView.draft, languages: listLanguages(), native: settings.nativeLanguage, editing: Boolean(listView.id) });
    renderListPreview();
  } else el.listsPanel.innerHTML = listsHtml({ lists: ownLists(), confirmDelete: listView.confirmDelete, notice: listView.notice });
}

function openLists() {
  Object.assign(listView, { mode: 'overview', id: null, draft: null, confirmDelete: null, notice: '' });
  renderLists();
  el.titleScreen.hidden = true;
  el.listsScreen.hidden = false;
  el.listsScreen.scrollTop = 0;
}

function closeLists() {
  if (listView.mode === 'edit') { listView.mode = 'overview'; renderLists(); return; }
  el.listsScreen.hidden = true;
  buildSetup();
  showTitle(true);
}

function editList(list) {
  const fallback = settings.nativeLanguage === 'zh' ? 'en' : 'zh';
  listView.id = list?.id ?? null;
  listView.draft = list ? { name: list.name, language: list.language, text: entriesText(list.entries) } : { name: '', language: bankLanguage(settings.bankId).id === settings.nativeLanguage ? fallback : bankLanguage(settings.bankId).id, text: '' };
  Object.assign(listView, { mode: 'edit', confirmDelete: null, notice: '' });
  renderLists();
  el.listsScreen.scrollTop = 0;
}

function storeLists(next) {
  customLists = next;
  refreshCustomBanks();
  listView.notice = saveLists(customLists) ? '' : tr('词表没能保存到这台设备，请检查存储空间后重试');
}

el.listsPanel.addEventListener('click', (event) => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.close !== undefined || target.dataset.cancel !== undefined) { closeLists(); return; }
  if (target.dataset.new !== undefined) { editList(null); return; }
  if (target.dataset.edit) { editList(customLists.find((list) => list.id === target.dataset.edit)); return; }
  if (target.dataset.play) {
    Object.assign(settings, { bankId: target.dataset.play, mixing: false });
    saveSettings();
    el.listsScreen.hidden = true;
    buildSetup();
    showTitle(false);
    return;
  }
  if (target.dataset.delete) {
    const id = target.dataset.delete;
    if (listView.confirmDelete !== id) { listView.confirmDelete = id; renderLists(); return; }
    storeLists(customLists.filter((list) => list.id !== id));
    // Word progress stays in the profile; only the list goes.
    if (settings.bankId === id) { settings.bankId = defaultBankFor(settings.nativeLanguage); saveSettings(); }
    listView.confirmDelete = null;
    renderLists();
  }
});

el.listsPanel.addEventListener('input', (event) => {
  if (event.target.name === 'list-name') listView.draft.name = event.target.value;
  else if (event.target.name === 'list-text') listView.draft.text = event.target.value;
  else return;
  renderListPreview();
});

el.listsPanel.addEventListener('change', async (event) => {
  if (event.target.name === 'list-language') { listView.draft.language = event.target.value; renderListPreview(); }
  if (event.target.name === 'list-file') {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    // WKWebView shows no alert() without native support, so the message goes into the preview.
    if (file.size > 1024 * 1024) { renderListPreview(tr('文件太大，请选择 1MB 以内的 CSV 或 TXT')); return; }
    const text = await file.text();
    const box = el.listsPanel.querySelector('textarea');
    listView.draft.text = box.value.trim() ? `${box.value.replace(/\s+$/, '')}\n${text}` : text;
    box.value = listView.draft.text;
    if (!listView.draft.name.trim()) {
      listView.draft.name = file.name.replace(/\.[^.]+$/, '').slice(0, 24);
      el.listsPanel.querySelector('[name="list-name"]').value = listView.draft.name;
    }
    renderListPreview();
  }
});

el.listsPanel.addEventListener('submit', (event) => {
  event.preventDefault();
  const { parsed, errors } = checkDraft();
  if (errors.length) return;
  const list = makeList({ id: listView.id ?? undefined, ...listView.draft, native: settings.nativeLanguage, entries: parsed.entries });
  storeLists(listView.id ? customLists.map((item) => (item.id === list.id ? list : item)) : [...customLists, list]);
  Object.assign(listView, { mode: 'overview', id: null, draft: null });
  renderLists();
});

onFullVersionChange(() => {
  refreshCustomBanks();
  if (!findBank(settings.bankId, settings.nativeLanguage)) settings.bankId = defaultBankFor(settings.nativeLanguage);
  if (!hasFullVersion() && !el.listsScreen.hidden) { el.listsScreen.hidden = true; showTitle(false); }
  if (game.phase === 'title' && el.storeScreen.hidden && el.listsScreen.hidden) el.fullVersionButton.hidden = !hasStore() || hasFullVersion();
  if (!el.storeScreen.hidden) renderStore();
  buildSetup();
});

/* ---------- Full version purchase (iOS) ---------- */

const storeView = { price: null, priceFailed: false, busy: false, message: '' };
/** What a purchase or restore came to; a cancelled purchase needs no message, the player closed the sheet. */
const storeMessage = (code) => ({
  purchased: tr('购买成功，完整版已解锁'), pending: tr('等待批准；批准后会自动解锁'), unavailable: tr('暂时连不上 App Store，请稍后再试'),
  failed: tr('购买没有完成，请稍后再试'), restored: tr('已恢复完整版'), none: tr('这个 Apple 账户还没有购买过完整版'), restoreFailed: tr('恢复失败，请稍后再试'),
})[code] ?? '';

function renderStore() {
  el.storePanel.innerHTML = storeHtml({ owned: hasFullVersion(), ...storeView, message: storeMessage(storeView.message) });
}

async function openStore() {
  Object.assign(storeView, { busy: false, message: '', priceFailed: false });
  el.titleScreen.hidden = true;
  el.storeScreen.hidden = false;
  el.storeScreen.scrollTop = 0;
  renderStore();
  if (storeView.price) return;
  try {
    const status = await callNative('store.status');
    storeView.price = status.price ?? null;
    storeView.priceFailed = !status.price;
    setFullVersion(status.owned);
  } catch { storeView.priceFailed = true; }
  if (!el.storeScreen.hidden) renderStore();
}

function closeStore() {
  if (storeView.busy) return;
  el.storeScreen.hidden = true;
  showTitle(!el.setup.hidden);
}

async function storeAction(type) {
  storeView.busy = true;
  storeView.message = '';
  renderStore();
  let reply;
  try { reply = await callNative(type); } catch { reply = { result: type === 'store.buy' ? 'failed' : 'restoreFailed' }; }
  const result = type === 'store.restore' && reply.result === 'failed' ? 'restoreFailed' : reply.result;
  storeView.busy = false;
  storeView.message = result;
  if (typeof reply.owned === 'boolean') setFullVersion(reply.owned);
  renderStore();
}

el.storePanel.addEventListener('click', (event) => {
  const target = event.target.closest('button');
  if (!target || target.disabled) return;
  if (target.dataset.close !== undefined) closeStore();
  if (target.dataset.buy !== undefined) void storeAction('store.buy');
  if (target.dataset.restore !== undefined) void storeAction('store.restore');
  if (target.dataset.lists !== undefined) { el.storeScreen.hidden = true; openLists(); }
});

/* ---------- Input ---------- */

function artPoint(event) {
  const rect = el.world.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * renderer.view.width,
    y: ((event.clientY - rect.top) / rect.height) * renderer.view.height,
  };
}

function steerTo(x, y) {
  const { minX, maxX, minY, maxY } = bounds();
  game.runner.tx = clamp(x, minX, maxX);
  game.runner.ty = clamp(y, minY, maxY);
}

el.stage.addEventListener('pointermove', (event) => {
  if (!controllable()) return;
  const point = artPoint(event);
  if (event.pointerType === 'mouse') steerTo(point.x, point.y - RUNNER.height / 2);
  else if (game.drag?.id === event.pointerId) steerTo(point.x + game.drag.dx, point.y + game.drag.dy);
});
el.stage.addEventListener('pointerdown', (event) => {
  if (!controllable() || event.target.closest('button, .overlay, .hud, .items')) return;
  const point = artPoint(event);
  if (event.pointerType === 'mouse') { steerTo(point.x, point.y - RUNNER.height / 2); return; }
  // Touch drags relative to the runner, so the finger never covers the character or the gates near it.
  game.drag = { id: event.pointerId, dx: game.runner.x - point.x, dy: game.runner.y - point.y };
  try { el.stage.setPointerCapture(event.pointerId); } catch { /* capture is a nicety; dragging still works without it */ }
});
const endDrag = (event) => { if (game.drag?.id === event.pointerId) game.drag = null; };
el.stage.addEventListener('pointerup', endDrag);
el.stage.addEventListener('pointercancel', endDrag);

const KEY_DIRECTIONS = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down' };
window.addEventListener('keydown', (event) => {
  if (event.target instanceof Element && event.target.matches('input[type="range"]') && event.key.startsWith('Arrow')) return;
  // Typing a list name or words must not steer, start a run or toggle the sound.
  if (event.target instanceof Element && event.target.matches('textarea, input[type="text"]')) return;
  const key = event.key.toLowerCase();
  const direction = KEY_DIRECTIONS[key];
  if (direction && controllable()) { event.preventDefault(); game.keys.add(direction); return; }
  if (key === ' ' && controllable()) { event.preventDefault(); useHourglass(); return; }
  if (key === 'enter') {
    if (event.target instanceof Element && event.target.matches('button:not(#start-button):not(#again-button):not(#resume-button)')) return;
    if (!el.profileScreen.hidden || !el.listsScreen.hidden || !el.storeScreen.hidden || !el.welcomeScreen.hidden || !el.speedScreen.hidden) return;
    event.preventDefault();
    if (game.phase === 'title' || game.phase === 'results') startJourney();
    else if (game.phase === 'paused') resume();
  }
  if (key === 'escape' && game.phase === 'farm') {
    if (!el.farmScreen.hidden) closeFarmPanel();
    else leaveFarm();
    return;
  }
  if (key === 'escape' || key === 'p') {
    if (!el.profileScreen.hidden) closeProfile();
    else if (!el.listsScreen.hidden) closeLists();
    else if (!el.storeScreen.hidden) closeStore();
    else if (game.phase === 'paused') resume();
    else pause();
  }
  if (key === 'm' && !(event.target instanceof HTMLInputElement)) setSound(!settings.sound);
  if (key === 'b' && !(event.target instanceof HTMLInputElement)) setMusic(!settings.music);
  if (key === '-' || key === '_') setSpeed(settings.speed - 0.1);
  if (key === '=' || key === '+') setSpeed(settings.speed + 0.1);
});
window.addEventListener('keyup', (event) => {
  const direction = KEY_DIRECTIONS[event.key.toLowerCase()];
  if (direction) game.keys.delete(direction);
});
window.addEventListener('blur', () => game.keys.clear());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  game.lastFrame = 0;
});
window.addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);

el.startButton.addEventListener('click', startJourney);
el.toggleSetup.addEventListener('click', () => toggleSetup(el.setup.hidden));
el.profileButton.addEventListener('click', () => openProfile('title'));
el.manageLists.addEventListener('click', () => (hasFullVersion() ? openLists() : openStore()));
el.fullVersionButton.addEventListener('click', openStore);
el.resumeButton.addEventListener('click', resume);
el.quitButton.addEventListener('click', () => {
  if (game.journey?.tutorial) endGuide();
  if (settings.modeId === 'endless' && game.firstTotal > 0 && !game.journey?.tutorial) finishJourney();
  else showTitle(false);
});
el.pauseButton.addEventListener('click', () => (game.phase === 'paused' ? resume() : pause()));
el.soundButton.addEventListener('click', () => { audio.unlock(); setSound(!settings.sound); });
el.speedDown.addEventListener('click', () => setSpeed(settings.speed - 0.1));
el.speedUp.addEventListener('click', () => setSpeed(settings.speed + 0.1));
el.hourglassItem.addEventListener('click', useHourglass);

/* ---------- The word farm: plant learned words, water them by answering, harvest once mastered ---------- */

let farm = loadFarm();
const farmView = { focus: null, barKey: '', mode: null, slot: null, notice: '', question: null };

function storeFarm(next) {
  farm = next;
  saveFarm(farm);
}

const farmWallet = () => walletBalance(profile, farm);
const entryFor = (key) => WORD_INDEX.get(key) ?? words().find((entry) => wordKey(entry) === key) ?? null;
// A plot label fits under a 40-pixel plot.
const plotLabel = (key) => { const word = entryFor(key)?.word ?? key.replace(/^[a-z]{2}:/, ''); return [...word].length > 9 ? `${[...word].slice(0, 8).join('')}…` : word; };

/** The action bar's height in art pixels. */
function farmBarHeight() {
  return el.farmBar.hidden ? 0 : Math.ceil(el.farmBar.offsetHeight / (el.world.getBoundingClientRect().height / renderer.view.height || 1)) + 6;
}

function renderFarmBadge() {
  const count = needsCare(farm, Date.now());
  el.farmBadge.hidden = count === 0;
  el.farmBadge.textContent = String(count);
}

function farmScene() {
  const now = Date.now();
  const count = plotCount(farm);
  const plots = [];
  for (let slot = 0; slot < MAX_PLOTS; slot += 1) {
    const state = plotState(farm, slot, now);
    const plot = plotAt(farm, slot);
    plots.push({
      slot, state, price: state === 'locked' && slot === count ? nextPlotPrice(farm) : 0,
      ...(plot ? { stage: plot.stage, look: plot.look, wilted: plot.wilted, label: plotLabel(plot.wordKey) } : {}),
    });
  }
  return { plots, decorations: Object.keys(DECORATIONS).filter((id) => ownsDecoration(farm, id)), focus: farmView.focus };
}

function renderFarmBanner() {
  setBanner('farm', tr('我的农场'), tr('钱包 {n} 金币', { n: farmWallet() }), '');
}

function waitText(ms) {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  if (minutes < 60) return tr('{m} 分钟', { m: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? tr('{h} 小时 {m} 分', { h: hours, m: minutes % 60 }) : tr('{h} 小时', { h: hours });
  return hours % 24 ? tr('{d} 天 {h} 小时', { d: Math.floor(hours / 24), h: hours % 24 }) : tr('{d} 天', { d: hours / 24 });
}

function farmButton(label, action, primary = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.dataset.farm = action;
  if (primary) button.className = 'primary';
  return button;
}

/** The bar under the field: what the plot next to the runner needs, and the button that does it. */
function renderFarmBar() {
  const now = Date.now();
  const slot = farmView.focus;
  const state = slot === null ? null : plotState(farm, slot, now);
  const plot = slot === null ? null : plotAt(farm, slot);
  const actions = [];
  let status = tr('走到地边，就能播种、浇水和收获');
  if (state === 'locked') {
    status = tr('扩一块地要 {n} 金币', { n: nextPlotPrice(farm) });
    actions.push(farmButton(tr('扩地'), 'expand', true));
  } else if (state === 'empty') {
    status = freeSeedsLeft(farm) ? tr('空地 · 免费种子还剩 {n} 颗', { n: freeSeedsLeft(farm) }) : tr('空地 · 一颗种子 {n} 金币', { n: FARM_PRICES.seed });
    actions.push(farmButton(tr('播种'), 'seeds', true));
  } else if (state === 'growing') {
    status = `${plotLabel(plot.wordKey)} · ${plot.wilted ? tr('蔫了，') : ''}${tr('{time}后可以浇水', { time: waitText(plot.nextAt - now) })}`;
  } else if (state === 'thirsty') {
    status = `${plotLabel(plot.wordKey)} · ${plot.wilted ? tr('蔫了，再浇一次吧') : tr('该浇水了')}`;
    actions.push(farmButton(tr('浇水'), 'water', true));
  } else if (state === 'ripe') {
    status = `${plotLabel(plot.wordKey)} · ${tr('成熟了！')}`;
    actions.push(farmButton(tr('收获 +{n} 金币', { n: FARM_PRICES.harvest }), 'harvest', true));
  }
  actions.push(farmButton(tr('商店'), 'shop'), farmButton(tr('离开农场'), 'leave'));
  el.farmStatus.textContent = status;
  el.farmActions.replaceChildren(...actions);
}

function updateFarmFocus() {
  const now = Date.now();
  const reach = Math.min(MAX_PLOTS, plotCount(farm) + 1);
  // The body, not the feet: standing just under a plot means that plot, not the one the feet touch below.
  const focus = slotNear(game.runner.x, game.runner.y + RUNNER.height * 0.55, game.playTop, reach);
  const plot = focus === null ? null : plotAt(farm, focus);
  // Redrawn when the plot, its state or the minutes left change, not every frame.
  const key = `${focus}|${focus === null ? '' : plotState(farm, focus, now)}|${plot ? Math.ceil((plot.nextAt - now) / 60000) : ''}`;
  farmView.focus = focus;
  if (key !== farmView.barKey) {
    farmView.barKey = key;
    renderFarmBar();
  }
}

function enterFarm() {
  audio.unlock();
  Object.assign(game, { rows: [], challenge: null, journey: null, coins: [], boss: null, between: null, transition: null, slowT: 0, floaters: [] });
  game.biomeId = 'town';
  el.titleScreen.hidden = true;
  Object.assign(farmView, { focus: null, barKey: '', mode: null });
  setPhase('farm');
  el.farmBar.hidden = false;
  // Start on the path below the plots.
  game.runner.x = game.runner.tx = ART_WIDTH / 2;
  game.runner.y = game.runner.ty = Math.min(bounds().maxY, plotRect(MAX_PLOTS - 1, game.playTop).y + 34);
  renderFarmBanner();
  renderFarmBar();
}

function leaveFarm() {
  showTitle(false);
}

function farmFloater(text, color) {
  floater(text, color, game.runner.x, game.runner.y - 6);
}

function farmSeeds() {
  const planted = new Set(farm.plots.map((plot) => plot.wordKey));
  const seeds = seedKeys(profile, farm, wordStatus).map((key) => ({ key, entry: entryFor(key) })).filter((seed) => seed.entry).slice(0, 12);
  // New players have few unmastered words, so the current word book tops the list up with fresh ones.
  if (seeds.length < 4) {
    for (const entry of words()) {
      const key = wordKey(entry);
      if (seeds.length >= 6) break;
      if (!planted.has(key) && !profile.words[key] && !seeds.some((seed) => seed.key === key)) seeds.push({ key, entry, fresh: true });
    }
  }
  return seeds.map(({ key, entry, fresh }) => ({ key, word: entry.word, meaning: entry.meaning, fresh }));
}

function renderFarmPanel() {
  const { mode, question } = farmView;
  if (mode === 'seeds') el.farmPanel.innerHTML = farmSeedsHtml({ seeds: farmSeeds(), wallet: farmWallet(), freeSeeds: freeSeedsLeft(farm), notice: farmView.notice });
  else if (mode === 'shop') {
    el.farmPanel.innerHTML = farmShopHtml({
      wallet: farmWallet(), look: farm.look, notice: farmView.notice,
      ownedLooks: Object.keys(CROP_LOOKS).filter((id) => ownsLook(farm, id)), ownedDecorations: Object.keys(DECORATIONS).filter((id) => ownsDecoration(farm, id)),
    });
  } else if (mode === 'water') el.farmPanel.innerHTML = farmQuestionHtml(question);
}

function openFarmPanel(mode) {
  Object.assign(farmView, { mode, slot: farmView.focus, notice: '' });
  if (mode === 'water') {
    const entry = entryFor(plotAt(farm, farmView.slot).wordKey);
    if (!entry) return;
    const challenge = createRetryChallenge({ entry, direction: 'meaning', bankId: settings.bankId, difficultyId: 'easy', layoutId: 'classic', id: game.retryId++, nativeLanguage: settings.nativeLanguage });
    farmView.question = { entry, prompt: entry.word, options: challenge.waves[0].options, correctLanes: challenge.waves[0].correctLanes, picked: null, result: '' };
    audio.speak(entry.word, entryLanguage(entry).locale);
  }
  game.drag = null;
  game.keys.clear();
  el.farmScreen.hidden = false;
  el.farmScreen.scrollTop = 0;
  renderFarmPanel();
}

function closeFarmPanel() {
  el.farmScreen.hidden = true;
  farmView.mode = null;
  farmView.barKey = '';
  renderFarmBanner();
}

function poorNotice(price) {
  return tr('还差 {n} 金币', { n: price - farmWallet() });
}

/** One watering: the crop grows or wilts, and the answer counts toward the word like any other review. */
function answerWatering(lane) {
  const question = farmView.question;
  const correct = question.correctLanes.includes(lane);
  const now = Date.now();
  const result = water(farm, farmView.slot, correct, now);
  if (!result.ok) return;
  storeFarm(result.farm);
  const run = {
    date: today(), modeId: 'farm', bankId: settings.bankId, difficultyId: 'easy', layoutId: 'classic', characterId: settings.characterId,
    score: 0, coins: 0, spent: 0, bestStreak: 0, firstTotal: 0, firstCorrect: 0, recovered: 0, riskyRoutes: 0, biomes: [],
    boss: { total: 0, correct: 0, defeated: false }, answers: [{ word: wordKey(question.entry), correct }],
  };
  profile = recordJourney(profile, run).profile;
  cloud.record(run);
  audio.play(correct ? 'correct' : 'wrong');
  const meaning = `${question.entry.word} = ${question.entry.meaning}`;
  question.picked = lane;
  question.result = !correct ? `${meaning} · ${tr('蔫了，{time}后再浇一次', { time: waitText(GROWTH.wiltRetry) })}`
    : result.ripe ? tr('成熟了！可以收获了') : tr('长大了一截！{time}后再来浇水', { time: waitText(plotAt(farm, farmView.slot).nextAt - now) });
  if (correct) game.runner.cheerT = 0.45;
  renderFarmPanel();
}

el.farmButton.addEventListener('click', enterFarm);
el.farmActions.addEventListener('click', (event) => {
  const action = event.target.closest('[data-farm]')?.dataset.farm;
  if (!action) return;
  const now = Date.now();
  const slot = farmView.focus;
  if (action === 'leave') leaveFarm();
  if (action === 'shop' || action === 'seeds' || action === 'water') openFarmPanel(action);
  if (action === 'expand') {
    const result = buyPlot(profile, farm, now);
    if (result.ok) { storeFarm(result.farm); audio.play('buy'); farmFloater(tr('多了一块地'), '#a7f070'); } else { audio.play('deny'); farmFloater(poorNotice(nextPlotPrice(farm)), '#b13e53'); }
  }
  if (action === 'harvest') {
    const result = harvest(farm, slot, now);
    if (result.ok) { storeFarm(result.farm); audio.play('coin'); farmFloater(tr('+{n} 金币', { n: result.coins }), '#ffcd75'); game.runner.cheerT = 0.45; }
  }
  farmView.barKey = '';
  renderFarmBanner();
});
el.farmPanel.addEventListener('click', (event) => {
  const target = event.target.closest('button');
  if (!target || target.disabled) return;
  const now = Date.now();
  if (target.dataset.close !== undefined) { closeFarmPanel(); return; }
  if (target.dataset.answer !== undefined) answerWatering(Number(target.dataset.answer));
  if (target.dataset.plant) {
    const result = plant(profile, farm, farmView.slot, target.dataset.plant, now);
    if (result.ok) {
      storeFarm(result.farm);
      audio.play('buy');
      closeFarmPanel();
      farmFloater(tr('种下了'), '#a7f070');
      return;
    }
    farmView.notice = result.reason === 'poor' ? poorNotice(seedPrice(farm)) : '';
  }
  if (target.dataset.look) {
    const result = buyLook(profile, farm, target.dataset.look, now);
    if (result.ok) { storeFarm(result.farm); farmView.notice = ''; } else farmView.notice = poorNotice(CROP_LOOKS[target.dataset.look].price);
  }
  if (target.dataset.decoration) {
    const result = buyDecoration(profile, farm, target.dataset.decoration, now);
    if (result.ok) { storeFarm(result.farm); audio.play('buy'); farmView.notice = ''; } else if (result.reason === 'poor') farmView.notice = poorNotice(DECORATIONS[target.dataset.decoration].price);
  }
  renderFarmPanel();
});

/* ---------- First-run guide: pick a word book, a short coached run, then a speed check-in ---------- */

const TUTORIAL_QUESTIONS = 3;
const LEVEL_HINTS = { A1: '入门', A2: '基础', B1: '进阶', B2: '中高级', C1: '高级', C2: '精通' };
const SPEED_PRESETS = [[0.8, '慢一点'], [1, '标准'], [1.3, '快一点']];
// The language whose levels the picker shows; it can differ from the saved bank until a level is chosen.
let welcomeLanguage = null;

function coach(text) {
  el.coach.textContent = text;
  el.coach.hidden = false;
}

function coachFor(index) {
  const name = tr(CHARACTERS[settings.characterId].name);
  if (index === 0) coach(coarsePointer ? tr('按住屏幕左右拖，带{name}碰写着正确答案的门', { name }) : tr('移动鼠标或按方向键，带{name}碰写着正确答案的门', { name }));
  else if (index === 1) coach(tr('不会的题，从两扇门中间的空隙穿过去就算跳过'));
  else if (index === 2) coach(tr('现在是 {n}×，感受一下', { n: settings.speed.toFixed(1) }));
  // Missed words come back as retries at the end of the stop; by then the road needs no more coaching.
  else el.coach.hidden = true;
}

/** `book`: first run, then the coached run. `pick`: just change the word book from the title. `done`: after the run. */
function showWelcome(step) {
  el.titleScreen.hidden = true;
  el.coach.hidden = true;
  el.welcomeScreen.hidden = false;
  el.welcomePanel.dataset.step = step;
  if (step === 'done') {
    const bank = findBank(settings.bankId, settings.nativeLanguage);
    el.welcomePanel.innerHTML = `<h2></h2><p class="welcome-summary"></p><p class="pitch"></p>
      <button type="button" class="btn btn-primary" data-guide="start"></button><button type="button" class="btn btn-ghost" data-guide="title"></button>`;
    el.welcomePanel.querySelector('h2').textContent = tr('准备好了！');
    el.welcomePanel.querySelector('.welcome-summary').textContent = tr('词书：{bank} · 速度：{n}×', { bank: bankLabel(bank), n: settings.speed.toFixed(1) });
    el.welcomePanel.querySelector('.pitch').textContent = tr('一趟旅程有 {n} 站，终点是守门人。到岔路口时跑到哪一边，就走哪条路。', { n: JOURNEY.stops });
    el.welcomePanel.querySelector('[data-guide="start"]').textContent = tr('开始第一趟旅程');
    el.welcomePanel.querySelector('[data-guide="title"]').textContent = tr('回到首页');
    el.welcomePanel.querySelector('[data-guide="start"]').focus({ preventScroll: true });
    return;
  }
  welcomeLanguage = bankLanguage(settings.bankId).id;
  const openBooks = el.welcomePanel.querySelector('.welcome-books')?.open ?? false;
  el.welcomePanel.innerHTML = `<h2></h2><p class="pitch"></p>
    <button type="button" class="btn btn-primary" data-guide="next"></button>
    <details class="welcome-books"><summary></summary>
    <fieldset class="welcome-exams"><legend></legend><div class="chips"></div></fieldset>
    <fieldset><legend></legend><div class="chips welcome-languages"></div><div class="chips welcome-levels" style="margin-top: 6px"></div></fieldset>
    </details><button type="button" class="btn btn-ghost" data-guide="skip"></button>`;
  el.welcomePanel.querySelector('h2').textContent = tr('边跑边背单词');
  el.welcomePanel.querySelector('.pitch').textContent = tr('拖着狐狸，撞进写着正确意思的门。');
  el.welcomePanel.querySelector('.welcome-books').open = openBooks;
  el.welcomePanel.querySelector('summary').textContent = tr('词书：{bank} · 点这里换', { bank: bankLabel(findBank(settings.bankId) ?? nativeBanks()[0]) });
  const [examLegend, levelLegend] = el.welcomePanel.querySelectorAll('legend');
  examLegend.textContent = tr('考试词库');
  levelLegend.textContent = tr('按等级');
  // Exam banks carry the size of their source list; only Chinese speakers have them.
  const exams = nativeBanks().filter((bank) => bank.sourceCount);
  el.welcomePanel.querySelector('.welcome-exams').hidden = !exams.length;
  el.welcomePanel.querySelector('.welcome-exams .chips').replaceChildren(...exams.map((bank) => chip('guide-bank', bank.id, bankLabel(bank),
    tr('{n} 词', { n: bank.count }), bank.id === settings.bankId)));
  const targets = TARGET_LANGUAGES.filter((language) => nativeBanks().some((bank) => bank.language === language.id && bank.level));
  el.welcomePanel.querySelector('.welcome-languages').replaceChildren(...targets.map((language) => chip('guide-language', language.id, languageName(language.id), '', language.id === welcomeLanguage)));
  el.welcomePanel.querySelector('.welcome-languages').hidden = targets.length < 2;
  renderWelcomeLevels();
  const next = el.welcomePanel.querySelector('[data-guide="next"]');
  next.textContent = step === 'book' ? tr('开跑') : tr('就背这个');
  el.welcomePanel.querySelector('[data-guide="skip"]').textContent = step === 'book' ? tr('跳过试跑，去首页') : tr('回到首页');
  next.focus({ preventScroll: true });
}

function renderWelcomeLevels() {
  el.welcomePanel.querySelector('.welcome-levels').replaceChildren(...nativeBanks().filter((bank) => bank.language === welcomeLanguage && bank.level)
    .map((bank) => chip('guide-bank', bank.id, bank.level, tr(LEVEL_HINTS[bank.level]), bank.id === settings.bankId)));
}

function chooseBank(bankId) {
  settings.bankId = bankId;
  settings.mixing = false;
  game.biomeId = (BANK_BIOME[bankId] || 'town');
  buildSetup();
  saveSettings();
}

/** Leaving the guide any way marks it seen, so it never comes back on its own. */
function endGuide() {
  settings.onboarded = true;
  saveSettings();
  el.coach.hidden = true;
  el.speedScreen.hidden = true;
}

function showSpeedCoach() {
  setPhase('coach');
  el.coach.hidden = true;
  el.speedScreen.hidden = false;
  renderSpeed();
  el.speedContinue.focus({ preventScroll: true });
}

function finishTutorial() {
  endGuide();
  setPhase('title');
  Object.assign(game, { rows: [], challenge: null, journey: null, coins: [], boss: null, between: null });
  renderItems();
  showWelcome('done');
}

el.welcomePanel.addEventListener('change', (event) => {
  const { name, value } = event.target;
  if (name === 'guide-language') {
    welcomeLanguage = value;
    renderWelcomeLevels();
  }
  if (name === 'guide-bank') {
    chooseBank(value);
    // A bank lives in one group only, so the other group's choice is cleared by hand.
    el.welcomePanel.querySelectorAll('input[name="guide-bank"]').forEach((input) => { input.checked = input.value === value; });
    const summary = el.welcomePanel.querySelector('.welcome-books summary');
    if (summary) summary.textContent = tr('词书：{bank} · 点这里换', { bank: bankLabel(findBank(value) ?? nativeBanks()[0]) });
  }
});
el.welcomePanel.addEventListener('click', (event) => {
  const action = event.target.closest('[data-guide]')?.dataset.guide;
  if (!action) return;
  const step = el.welcomePanel.dataset.step;
  // A language picked without a level starts at that language's first level.
  if (action === 'next' && bankLanguage(settings.bankId).id !== welcomeLanguage) {
    const first = nativeBanks().find((bank) => bank.language === welcomeLanguage && bank.level);
    if (first) chooseBank(first.id);
  }
  if (action === 'next' && step === 'book') startJourney(true);
  else if (action === 'start') startJourney();
  else {
    if (step === 'book') endGuide();
    showTitle(false);
  }
});
el.speedPresets.replaceChildren(...SPEED_PRESETS.map(([speed, label]) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.speed = String(speed);
  button.textContent = `${tr(label)} ${speed.toFixed(1)}×`;
  button.addEventListener('click', () => setSpeed(speed));
  return button;
}));
el.coachSpeed.addEventListener('input', () => setSpeed(Number(el.coachSpeed.value)));
el.speedContinue.addEventListener('click', () => {
  el.speedScreen.hidden = true;
  setPhase('running');
  game.lastFrame = 0;
  activate(game.index + 1);
});
el.changeBook.addEventListener('click', () => showWelcome('pick'));
el.replayGuide.addEventListener('click', () => showWelcome('book'));

/* ---------- Boot ---------- */

paintIcons();
setSound(settings.sound);
setMusic(settings.music);
buildSetup();
game.biomeId = (BANK_BIOME[settings.bankId] || 'town');
layout();
showTitle(false);
if (!settings.onboarded) showWelcome('book');
el.importProfile.addEventListener('click', () => { void cloud.importLocal(); });
// Browsers only start audio after a click, tap or key press, so the title tune begins with the first one.
// pointerup rather than pointerdown: a touch only counts as a user gesture when the finger lifts.
// The listeners stay, so audio that a phone call or the system suspended comes back on the next touch.
window.addEventListener('pointerup', () => audio.unlock());
window.addEventListener('keydown', () => audio.unlock());
void cloud.init();
renderHud();
ensureGlyphs([
  // Only the chosen bank: with about 6,000 words per language, every bank would pull in most of the CJK font slices.
  ...words().flatMap((word) => [word.word, word.meaning]),
  ...Object.values(BIOMES).map((biome) => biome.label), ...Object.values(ROUTES).map((route) => route.name),
  '0123456789+-−×.✓/跳过连对◀▶·♥→护盾挡下沙漏慢动作秒不扣分金币唔…咕！服了还差带不下最多个满',
]);
document.fonts?.addEventListener?.('loadingdone', () => renderer.clearText());
document.fonts?.ready.then(layout);
// `?debug` exposes the game so automated checks can advance frames by hand.
if (new URLSearchParams(location.search).has('debug')) window.__wordHop = {
  game, settings, renderer, audio, layout, startJourney, pause, resume, useHourglass, musicCue, musicMood, setFullVersion,
  get profile() { return profile; },
  get farm() { return farm; },
  setFarm(next) { storeFarm(next); farmView.barKey = ''; },
  hold(on = true) { game.hold = on; },
  step(seconds = 1 / 60, count = 1) {
    for (let i = 0; i < count; i += 1) { game.lastFrame = 0; if (game.phase !== 'paused') update(seconds); }
    game.lastFrame = 0;
    draw();
    syncMusic();
  },
};
requestAnimationFrame(frame);
window.wordHopReady = true;
