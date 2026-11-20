import { wordKey } from './word-key.js';
import { DIFFICULTIES } from './engine.js';
import { JOURNEY, ROUTES } from './journey.js';
import { ALL_ACHIEVEMENTS as ACHIEVEMENTS, levelFor, masteredCount, MASTERY_STREAK, STATUS_LABEL, wordStatus } from './profile.js';
import { BIOMES } from './sprites.js';
import { bankLabel, languageName, tr } from './i18n.js';
import { LIST_LIMITS } from './custom-lists.js';
import { CROP_LOOKS, DECORATIONS, FARM_PRICES } from './farm.js';
import { GATEKEEPER_INFO } from './climb.js';

/**
 * HTML for the settlement and profile panels. Profile data comes from local storage, which the player can
 * edit, so every value is escaped before it reaches the page.
 */
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

const say = (word, language = 'en') => `<button type="button" class="say" data-language="${escapeHtml(language)}" data-word="${escapeHtml(word)}" aria-label="${escapeHtml(tr('朗读 {word}', { word }))}"><span class="icon" data-icon="sound"></span></button>`;

function wordRow(entry, tag = '') {
  const pinyin = entry.pinyin ? ` <small class="pinyin">${escapeHtml(entry.pinyin)}</small>` : '';
  return `<div class="word-row">${say(entry.word, entry.language)}<b>${escapeHtml(entry.word)}${pinyin}</b><span>${escapeHtml(entry.meaning)}</span>${tag ? `<span class="tag">${escapeHtml(tag)}</span>` : ''}</div>`;
}

function starsHtml(stars) {
  return `<p class="stars" aria-label="${escapeHtml(tr('{n} 颗星', { n: stars }))}">${[0, 1, 2].map((i) => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('')}</p>`;
}

function xpBar(level) {
  return `<div class="xp-bar" aria-hidden="true"><i style="width:${Math.round((level.into / level.span) * 100)}%"></i></div>`;
}

export function starsFor(run) {
  const rate = run.firstTotal ? run.firstCorrect / run.firstTotal : 0;
  return rate >= 0.9 ? 3 : rate >= 0.65 ? 2 : run.firstCorrect > 0 ? 1 : 0;
}

/** The journey settlement: route recap, totals, experience, records, achievements and the words to revisit. */
export function settlementHtml({ run, result, stops, stillMissed, recovered, newlyMastered }) {
  const endless = run.modeId === 'endless';
  const stars = starsFor(run);
  const perfect = run.firstTotal > 0 && run.firstCorrect === run.firstTotal;
  const title = tr(endless ? '无尽挑战结算' : perfect && run.boss.defeated ? '完美旅程！' : run.boss.defeated ? '说服了守门人！' : stars >= 2 ? '到站啦！' : '到站，再练练');
  const shownStops = endless ? stops.slice(-8) : stops;
  const recap = shownStops.map((stop, index) => {
    const route = ROUTES[stop.routeId];
    if (stop.routeId === 'boss') {
      // Climb stops carry their own gatekeeper; the journey has one owl at the finish.
      const keeper = stop.gatekeeper;
      const name = tr(GATEKEEPER_INFO[keeper?.kind ?? 'owl'].name);
      const label = keeper ? tr('第 {n} 阶', { n: keeper.tier }) : tr('守门人');
      const [correct, total, convinced] = keeper ? [keeper.correct, keeper.total, keeper.convinced] : [run.boss.correct, run.boss.total, run.boss.defeated];
      const verdict = convinced ? tr('说服了') : keeper?.unfinished ? tr('没比完') : tr('没说服');
      return `<li class="stop stop-boss"><span class="stop-no">${keeper ? '▲' : tr('终')}</span><b>${name}</b><small>${label}</small><span class="stop-score">${correct}/${total} · ${verdict}</span></li>`;
    }
    const multiplier = route.multiplier !== 1 ? ` ×${route.multiplier}` : '';
    return `<li class="stop" data-biome="${stop.biomeId}"><span class="stop-no">${endless ? stops.length - shownStops.length + index + 1 : index + 1}</span><b>${tr(BIOMES[stop.biomeId].label)}</b><small class="${route.risky ? 'risky' : ''}">${tr(route.name)}${multiplier}</small><span class="stop-score">${stop.firstCorrect}/${stop.firstTotal} · ${stop.score >= 0 ? '+' : ''}${stop.score}${stop.coins ? ` · ${tr('{n} 币', { n: stop.coins })}` : ''}</span></li>`;
  }).join('');
  const levelUp = result.after.level > result.before.level;
  const badges = [
    ...result.records.map((record) => `<li class="badge badge-record"><span class="icon" data-icon="star"></span><b>${record.previous === null ? tr('首个纪录') : tr('新纪录')}</b>${escapeHtml(tr(record.label))} ${record.value}${record.previous === null ? '' : tr('（原 {n}）', { n: record.previous })}</li>`),
    ...result.unlocked.map((id) => ACHIEVEMENTS.find((achievement) => achievement.id === id)).map((achievement) => `<li class="badge"><span class="icon medal" data-icon="medal"></span><b>${tr('新成就')}</b>${tr(achievement.name)} · ${tr(achievement.desc)}</li>`),
  ];
  const lists = [];
  if (stillMissed.length) lists.push(`<h3>${tr('还没记住 · 下次会优先考')}</h3>${stillMissed.map((entry) => wordRow(entry)).join('')}`);
  if (recovered.length) lists.push(`<h3>${tr('错过又找回')}</h3>${recovered.map((entry) => wordRow(entry, '✓')).join('')}`);
  if (newlyMastered.length) lists.push(`<h3>${tr('这次新掌握')}</h3>${newlyMastered.map((entry) => wordRow(entry, tr('已掌握'))).join('')}`);
  return {
    mood: stars >= 2 || run.boss.defeated ? 'happy' : stars === 1 ? 'calm' : 'sad',
    html: `
      <div class="results-head">
        <canvas class="portrait" width="16" height="16" aria-hidden="true"></canvas>
        <div><h2>${title}</h2>${starsHtml(stars)}</div>
      </div>
      ${endless ? `<p class="fineprint">${run.climb ? `${tr('最高到第 {n} 阶', { n: run.climb.topTier })} · ` : ''}${tr('完成 {n} 站', { n: stops.length })}${stops.length > 8 ? ` · ${tr('只显示最近 8 站')}` : ''}</p>` : ''}
      <ol class="route-recap">${recap}</ol>
      <div class="stats">
        <div class="stat"><b>${run.score}</b><span>${tr('积分')}</span></div>
        <div class="stat"><b>${run.coins}</b><span>${tr('金币')}${run.spent ? ` · ${tr('花 {n}', { n: run.spent })}` : ''}</span></div>
        <div class="stat"><b>${run.firstCorrect}/${run.firstTotal}</b><span>${endless ? tr('答对题数') : tr('首次答对')}</span></div>
        <div class="stat"><b>${run.bestStreak}</b><span>${tr('最长连对')}</span></div>
      </div>
      <div class="xp">
        <div class="xp-line"><b>${tr('+{n} 经验', { n: result.xp })}</b><span>Lv.${result.after.level} ${tr(result.after.title)}</span></div>
        ${xpBar(result.after)}
        ${levelUp ? `<p class="level-up">${tr('升级！')}Lv.${result.before.level} → Lv.${result.after.level}</p>` : ''}
      </div>
      ${badges.length ? `<ul class="badges">${badges.join('')}</ul>` : ''}
      ${lists.length ? `<div class="word-list">${lists.join('')}</div>` : `<p class="perfect">${tr('一个都没错，这组词你已经会了。')}</p>`}
      <button type="button" class="btn btn-primary" id="again-button">${endless ? tr('再来一局') : tr('再走一趟')} <kbd>Enter</kbd></button>
      <div class="panel-links"><button type="button" class="btn btn-ghost" data-open="profile">${tr('个人档案')}</button><button type="button" class="btn btn-ghost" id="change-button">${tr('换模式 / 词库 / 难度')}</button></div>`,
  };
}

const FILTERS = ['mastered', 'learning', 'trouble', 'new'];

/** A bank's display name, including mixes such as `mix:de-A2+es-A1`; unknown ids are shown as they are. */
function bankName(bankId, allBanks) {
  const parts = bankId.startsWith('mix:') ? bankId.slice(4).split('+') : [bankId];
  const banks = parts.map((id) => allBanks.find((bank) => bank.id === id));
  return banks.every(Boolean) ? banks.map(bankLabel).join(' + ') : bankId;
}

/** Mixed runs have no bank of their own in the list, so their records are listed from the profile. */
function mixedRecords(profile, allBanks) {
  const ids = new Set([...Object.keys(profile.bestScore), ...Object.keys(profile.bestTier ?? {})]
    .filter((key) => key.startsWith('mix:')).map((key) => key.replace(/:endless$/, '')));
  return [...ids].map((id) => ({ id, mix: true, label: bankName(id, allBanks) }));
}

/** The profile: level, lifetime numbers, best scores, achievements, the word book and recent journeys. */
export function profileHtml({ profile, banks, allBanks = banks, bankId, filter, page = 0, confirmReset }) {
  const level = levelFor(profile.xp);
  const rate = profile.questions ? Math.round((profile.firstCorrect / profile.questions) * 100) : 0;
  const bank = banks.find((item) => item.id === bankId) ?? banks[0];
  // The English mixed review only exists for Chinese speakers; it leads their list.
  const notebookBanks = banks.some((item) => item.id === 'mixed')
    ? [{ id: 'mixed', label: '英语综合复习' }, ...banks.filter((item) => item.id !== 'mixed')]
    : banks;
  const byStatus = Object.fromEntries(FILTERS.map((status) => [status, bank.words.filter((word) => wordStatus(profile.words[wordKey(word)]) === status)]));
  const shown = byStatus[filter];
  const pageSize = 80;
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visibleWords = shown.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const unlocked = ACHIEVEMENTS.filter((achievement) => profile.achievements[achievement.id]).length;
  const history = profile.history.slice(0, 5).map((item) => {
    const label = bankName(item.bankId, allBanks);
    return `<li><span>${escapeHtml(item.date)}</span><b>${escapeHtml(label)}</b><span>${item.modeId === 'endless' ? tr('无尽') : tr('旅程')} · ${escapeHtml(tr(DIFFICULTIES[item.difficultyId]?.label ?? ''))}</span><span>${item.firstCorrect}/${item.firstTotal}</span><span class="history-score">${tr('{n} 分', { n: item.score })}${item.topTier ? ` · ▲${item.topTier}` : item.boss ? ` · ${tr('守门人')} ✓` : ''}</span></li>`;
  }).join('');
  return `
    <div class="results-head">
      <canvas class="portrait" width="16" height="16" aria-hidden="true"></canvas>
      <div class="profile-level"><h2>Lv.${level.level} ${tr(level.title)}</h2>${xpBar(level)}<small>${tr('再得 {xp} 经验升到 Lv.{level}', { xp: level.span - level.into, level: level.level + 1 })}</small></div>
    </div>
    <div class="stats stats-six">
      <div class="stat"><b>${profile.journeys}</b><span>${tr('已结算局数')}</span></div>
      <div class="stat"><b>${rate}%</b><span>${tr('首答正确率')}</span></div>
      <div class="stat"><b>${profile.bestStreak}</b><span>${tr('最长连对')}</span></div>
      <div class="stat"><b>${profile.coins}</b><span>${tr('金币')}</span></div>
      <div class="stat"><b>${profile.bossesDefeated}</b><span>${tr('说服守门人')}</span></div>
      <div class="stat"><b>${masteredCount(profile)}</b><span>${tr('已掌握词')}</span></div>
    </div>
    <h3>${tr('各词库最高分')}</h3>
    <div class="best-grid">${[...banks, ...mixedRecords(profile, allBanks)].map((item) => `<div><span>${escapeHtml(item.mix ? item.label : bankLabel(item))}</span><b>${tr('旅程')} ${profile.bestScore[item.id] ?? '—'} · ${tr('无尽')} ${profile.bestScore[`${item.id}:endless`] ?? '—'}${profile.bestTier?.[item.id] > 1 ? ` ▲${profile.bestTier[item.id]}` : ''}</b></div>`).join('')}</div>
    <h3>${tr('成就')} ${unlocked}/${ACHIEVEMENTS.length}</h3>
    <ul class="achievements">${ACHIEVEMENTS.map((achievement) => `<li class="${profile.achievements[achievement.id] ? 'got' : ''}"><span class="icon medal" data-icon="medal"></span><b>${tr(achievement.name)}</b><small>${tr(achievement.desc)}</small></li>`).join('')}</ul>
    <h3>${tr('单词本')}</h3>
    <div class="chips" role="group" aria-label="${tr('选择词库')}">${notebookBanks.map((item) => `<button type="button" class="mini-chip${item.id === bank.id ? ' on' : ''}" data-bank="${item.id}" aria-pressed="${item.id === bank.id}">${escapeHtml(bankLabel(item))}</button>`).join('')}</div>
    <div class="chips" role="group" aria-label="${tr('按掌握程度筛选')}">${FILTERS.map((status) => `<button type="button" class="mini-chip status-${status}${status === filter ? ' on' : ''}" data-filter="${status}" aria-pressed="${status === filter}">${tr(STATUS_LABEL[status])} ${byStatus[status].length}</button>`).join('')}</div>
    <div class="word-list">${visibleWords.length ? visibleWords.map((word) => {
      const stats = profile.words[wordKey(word)];
      return wordRow(word, stats ? tr('对 {correct} · 错 {wrong}', stats) : '');
    }).join('') : `<p class="empty">${filter === 'mastered' ? tr('还没有已掌握的词。一个词连续 {n} 次首答正确，就会出现在这里。', { n: MASTERY_STREAK }) : tr('这一栏还没有词。')}</p>`}</div>
    ${pages > 1 ? `<div class="word-pages"><button type="button" data-page="prev"${currentPage === 0 ? ' disabled' : ''}>${tr('上一页')}</button><span>${tr('第 {page}/{pages} 页 · 共 {n} 词', { page: currentPage + 1, pages, n: shown.length })}</span><button type="button" data-page="next"${currentPage === pages - 1 ? ' disabled' : ''}>${tr('下一页')}</button></div>` : ''}
    ${history ? `<h3>${tr('最近旅程')}</h3><ul class="history">${history}</ul>` : ''}
    <button type="button" class="btn btn-primary" data-close="profile">${tr('返回')}</button>
    <div class="panel-links"><button type="button" class="btn btn-ghost danger" id="reset-profile">${confirmReset ? tr('再点一次，确认清除全部记录') : tr('清除全部记录')}</button></div>
    <p class="fineprint">${tr('游客档案保存在本机；用 ChatGPT 登录后结算记录同步到账户。旅程模式为 {stops} 站加守门人，无尽模式可随时结束并结算。一个词连续 {n} 次首答正确算「已掌握」。', { stops: JOURNEY.stops, n: MASTERY_STREAK })}</p>`;
}

/* ---------- My word lists (iOS full version) ---------- */

/** The player's lists for this native language, each with practise, edit and a two-step delete. */
export function listsHtml({ lists, confirmDelete, notice = '' }) {
  const rows = lists.map((list) => `<li>
      <div><b>${escapeHtml(list.name)}</b><small>${escapeHtml(tr('{language} · {n} 词', { language: languageName(list.language), n: list.entries.length }))}</small></div>
      <button type="button" class="mini-chip" data-play="${escapeHtml(list.id)}">${tr('练习')}</button>
      <button type="button" class="mini-chip" data-edit="${escapeHtml(list.id)}">${tr('编辑')}</button>
      <button type="button" class="mini-chip danger" data-delete="${escapeHtml(list.id)}">${confirmDelete === list.id ? tr('确认删除') : tr('删除')}</button>
    </li>`).join('');
  return `
    <h2>${tr('我的词表')}</h2>
    ${notice ? `<p class="list-notice" role="status">${escapeHtml(notice)}</p>` : ''}
    ${rows ? `<ul class="custom-lists">${rows}</ul>` : `<p class="empty">${tr('还没有词表。粘贴或导入自己的单词，就能用它跑旅程和无尽模式。')}</p>`}
    <button type="button" class="btn btn-primary" data-new>${tr('新建词表')}</button>
    <div class="panel-links"><button type="button" class="btn btn-ghost" data-close>${tr('返回')}</button></div>
    <p class="fineprint">${tr('每张词表 {min}～{max} 个词，最多 {lists} 张。删除词表不会清除这些词的掌握记录。', { min: LIST_LIMITS.minWords, max: LIST_LIMITS.maxWords, lists: LIST_LIMITS.maxLists })}</p>`;
}

/** The editor. The preview below the text box is refreshed on its own so typing keeps the caret in place. */
export function listEditorHtml({ draft, languages, native, editing }) {
  const chips = languages.map((id) => `<label class="chip"><input type="radio" name="list-language" value="${id}"${id === draft.language ? ' checked' : ''} /><span><b>${escapeHtml(languageName(id))}</b></span></label>`).join('');
  return `
    <h2>${editing ? tr('编辑词表') : tr('新建词表')}</h2>
    <form class="list-editor" novalidate>
      <label class="field"><span>${tr('名称')}</span><input type="text" name="list-name" maxlength="${LIST_LIMITS.maxName}" value="${escapeHtml(draft.name)}" autocomplete="off" /></label>
      <fieldset><legend>${tr('学习语言')}</legend><div class="chips">${chips}</div></fieldset>
      <label class="field"><span>${tr('单词和{native}释义，每行一个', { native: languageName(native) })}</span>
        <textarea name="list-text" rows="10" spellcheck="false" autocapitalize="off">${escapeHtml(draft.text)}</textarea></label>
      <p class="bank-note">${tr('单词和释义之间可以用空格、Tab、=、-、冒号或逗号隔开。')}</p>
      <label class="btn btn-ghost file-pick">${tr('从文件导入（CSV / TXT）')}<input type="file" name="list-file" accept=".csv,.txt,.tsv,text/csv,text/plain" /></label>
      <div class="list-preview" aria-live="polite"></div>
      <button type="submit" class="btn btn-primary" data-save>${tr('保存')}</button>
      <div class="panel-links"><button type="button" class="btn btn-ghost" data-cancel>${tr('取消')}</button></div>
    </form>`;
}

/** What the text currently gives: the word count, the lines that were skipped and what still blocks saving. */
export function listPreviewHtml({ parsed, errors, notice = '' }) {
  const reasons = { format: tr('没找到释义'), long: tr('太长，门牌放不下'), duplicate: tr('重复') };
  const messages = {
    name: tr('请填写名称'),
    language: tr('请选择学习语言'),
    few: tr('至少需要 {n} 个词，且释义各不相同', { n: LIST_LIMITS.minWords }),
    many: tr('最多 {n} 个词', { n: LIST_LIMITS.maxWords }),
    count: tr('最多 {n} 张词表', { n: LIST_LIMITS.maxLists }),
  };
  const shown = parsed.problems.slice(0, 8).map((problem) => `<li>${escapeHtml(tr('第 {line} 行', { line: problem.line }))} · ${reasons[problem.reason]}${problem.first ? escapeHtml(tr('（同第 {line} 行）', { line: problem.first })) : ''}<small>${escapeHtml(problem.text)}</small></li>`).join('');
  const more = parsed.problems.length > 8 ? `<li>${escapeHtml(tr('还有 {n} 行没收录', { n: parsed.problems.length - 8 }))}</li>` : '';
  return `${notice ? `<p class="list-notice" role="alert">${escapeHtml(notice)}</p>` : ''}
    <p class="list-count"><b>${escapeHtml(tr('识别出 {n} 个词', { n: parsed.entries.length }))}</b>${parsed.problems.length ? ` · ${escapeHtml(tr('{n} 行没收录', { n: parsed.problems.length }))}` : ''}</p>
    ${shown ? `<ul class="list-problems">${shown}${more}</ul>` : ''}
    ${errors.length ? `<ul class="list-errors">${errors.map((code) => `<li>${messages[code]}</li>`).join('')}</ul>` : ''}`;
}

/* ---------- The word farm ---------- */

const walletLine = (wallet) => `<p class="farm-wallet">${escapeHtml(tr('钱包 {n} 金币', { n: wallet }))}</p>`;

/** Seeds to plant: unmastered words first, then a few new ones from the current word book. */
export function farmSeedsHtml({ seeds, wallet, freeSeeds = 0, notice = '' }) {
  const rows = seeds.map((seed) => `<li>
      <div><b>${escapeHtml(seed.word)}</b><small>${escapeHtml(seed.meaning)}${seed.fresh ? ` · ${tr('新词')}` : ''}</small></div>
      <button type="button" class="mini-chip" data-plant="${escapeHtml(seed.key)}">${tr('种下')}</button>
    </li>`).join('');
  return `
    <h2>${tr('播种')}</h2>
    ${walletLine(wallet)}
    ${freeSeeds ? `<p class="farm-result">${escapeHtml(tr('新农场送你 {n} 颗免费种子', { n: freeSeeds }))}</p>` : ''}
    ${notice ? `<p class="list-notice" role="status">${escapeHtml(notice)}</p>` : ''}
    ${rows ? `<ul class="farm-seeds">${rows}</ul>` : `<p class="empty">${tr('还没有种子。跑一趟旅程，学过还没掌握的词就会变成种子。')}</p>`}
    <p class="bank-note">${escapeHtml(tr('一颗种子 {n} 金币。种下 4 小时后第一次浇水，之后隔 1 天、3 天各浇一次，答对 3 次就成熟。', { n: FARM_PRICES.seed }))}</p>
    <div class="panel-links"><button type="button" class="btn btn-ghost" data-close>${tr('返回')}</button></div>`;
}

/** Watering: the word, two meanings, and after the answer what it did to the crop. */
export function farmQuestionHtml({ prompt, options, picked = null, correctLanes, result = '' }) {
  const answered = picked !== null;
  const buttons = options.map((option, lane) => {
    const state = !answered ? '' : correctLanes.includes(lane) ? ' right' : lane === picked ? ' wrong' : '';
    return `<button type="button" class="${state.trim()}" data-answer="${lane}"${answered ? ' disabled' : ''}>${escapeHtml(option)}</button>`;
  }).join('');
  return `
    <h2>${tr('浇水')}</h2>
    <p class="farm-prompt">${escapeHtml(prompt)}</p>
    <div class="farm-options">${buttons}</div>
    ${answered ? `<p class="farm-result" role="status">${escapeHtml(result)}</p><button type="button" class="btn btn-primary" data-close>${tr('继续')}</button>` : `<p class="bank-note">${tr('选出它的意思，答对作物就长大一截。')}</p>`}`;
}

/** Crop looks and decorations: owned ones can be chosen, the rest bought. */
export function farmShopHtml({ wallet, look, ownedLooks, ownedDecorations, notice = '' }) {
  const lookRows = Object.entries(CROP_LOOKS).map(([id, item]) => {
    const owned = ownedLooks.includes(id);
    const label = id === look ? tr('正在用') : owned ? tr('换成这个') : tr('{n} 金币', { n: item.price });
    return `<li><div><b>${escapeHtml(tr(item.name))}</b><small>${tr('成熟时的样子')}</small></div>
      <button type="button" class="mini-chip" data-look="${id}"${id === look ? ' disabled' : ''}>${escapeHtml(label)}</button></li>`;
  }).join('');
  const decorRows = Object.entries(DECORATIONS).map(([id, item]) => {
    const owned = ownedDecorations.includes(id);
    return `<li><div><b>${escapeHtml(tr(item.name))}</b></div>
      <button type="button" class="mini-chip" data-decoration="${id}"${owned ? ' disabled' : ''}>${owned ? '✓' : escapeHtml(tr('{n} 金币', { n: item.price }))}</button></li>`;
  }).join('');
  return `
    <h2>${tr('农场商店')}</h2>
    ${walletLine(wallet)}
    ${notice ? `<p class="list-notice" role="status">${escapeHtml(notice)}</p>` : ''}
    <h3>${tr('作物外观')}</h3>
    <ul class="farm-shop">${lookRows}</ul>
    <h3>${tr('装饰')}</h3>
    <ul class="farm-shop">${decorRows}</ul>
    <div class="panel-links"><button type="button" class="btn btn-ghost" data-close>${tr('返回')}</button></div>`;
}

/* ---------- Full version (iOS) ---------- */

/**
 * The full-version page. The price always comes from StoreKit (App Review requires it); `syncReady` turns on the
 * iCloud line once sync ships, so the page never sells a feature the build does not have.
 */
export function storeHtml({ owned, price, priceFailed, busy, message, syncReady = false }) {
  const features = [
    [tr('自定义词表'), tr('粘贴或导入自己的单词，用来跑旅程和无尽模式。')],
    ...(syncReady ? [[tr('iCloud 同步'), tr('学习档案和词表在你的设备间同步。')]] : []),
    [tr('以后的新内容'), tr('之后加入完整版的内容，不用再付费。')],
  ];
  const priceLine = owned ? tr('完整版已解锁，谢谢支持！') : price ? tr('{price} · 一次购买，永久有效', { price }) : priceFailed ? tr('暂时读不到价格，请检查网络') : tr('正在读取价格…');
  return `
    <h2>${tr('完整版')}</h2>
    <p class="store-price">${escapeHtml(priceLine)}</p>
    <ul class="store-features">${features.map(([name, text]) => `<li><b>${name}</b>${text}</li>`).join('')}</ul>
    ${message ? `<p class="store-message" role="status">${escapeHtml(message)}</p>` : ''}
    ${owned
      ? `<button type="button" class="btn btn-primary" data-lists>${tr('去建词表')}</button>`
      : `<button type="button" class="btn btn-primary" data-buy${busy || !price ? ' disabled' : ''}>${busy ? tr('请稍候…') : tr('购买完整版')}</button>`}
    <div class="panel-links">
      ${owned ? '' : `<button type="button" class="btn btn-ghost" data-restore${busy ? ' disabled' : ''}>${tr('恢复购买')}</button>`}
      <button type="button" class="btn btn-ghost" data-close>${tr('返回')}</button>
    </div>
    <p class="fineprint">${tr('不是订阅，不会自动续费；可通过家人共享使用。现有的玩法和词库全部继续免费。')}</p>`;
}
