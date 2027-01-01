#!/usr/bin/env node
/*
 * verify_haigane_ch2.js — 長編「灰鐘の修道院」第2話「霧沼の見張り塔」(haigane-ch2) の受入 (依頼書 2027-01-01_haigane-ch2.md 7 章)。
 *   骨組みは verify_haigane_ch1.js から写した (配信は内蔵 http・本番は起動時 1 回読んで凍結・変異はメモリ上だけ)。
 * 節 (--parts で一部だけ流せる):
 *   inn   (1) 受け口: 1 話クリア前は不可 / クリア後は可 / ?haiganech2=0 で不可。1 話の選択の保存は残る
 *   build (2) 3 場面が組み上がる・敵の数と種類と数値・報酬の表。(8) 1 話の部屋・敵・報酬は基準 (3a359fb) と同じ
 *   fight (3)〜(7) 戦う道 (卵を約束・箱に失敗)     deal … 取引の成功 (約束しない・箱に成功)
 *   fail  取引の失敗                                 lose … 来襲で負けると卵の返却は残らない
 *   hand  手で進める: カード 8 枚が決めた順に 1 回ずつ画面に出る・戦闘中は出ない
 * ⚠ fight/deal/fail は勝ち負けを見るものではないので、味方の HP だけを足す (敵の数値は変えない)。強さは probe_haigane_ch2_balance.js。
 * 使い方: node tools/verify_haigane_ch2.js [--parts inn,build] [--mutate 名前] [--negative [--subset a,b]] [--port 10842]
 *   ⭐ --negative は変異を 1 本ずつ別のブラウザで流す。変異は関わる節 (parts) だけを流し、予告した行が 1 本でも緑なら exit 1。
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const makeProfile = require('./_pptr_profile');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const has = (n) => argv.indexOf('--' + n) >= 0;
function arg(name, def) { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; }
const SPEED = parseInt(arg('speed', '30'), 10);
const MAXS = parseInt(arg('max', '700'), 10);
const PORT = parseInt(arg('port', '10842'), 10);
const ALL_PARTS = ['inn', 'build', 'fight', 'deal', 'fail', 'lose', 'hand'];
const PARTS = arg('parts', '').split(',').map(x => x.trim()).filter(Boolean);
const ONLY_MUT = arg('mutate', '');
const SUBSET = arg('subset', '').split(',').map(x => x.trim()).filter(Boolean);
let CURRENT_MUT = null;
/* 1 話の部屋・敵・報酬の指紋。基準 3a359fb を同じ読み方 (CH1_SNAPSHOT) で測った値 */
const CH1_BASE = '0d2415ddfadeb218';

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[drv] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) if (fs.existsSync(c)) return c;
  console.error('[drv] ブラウザが見つかりません'); process.exit(2);
}
const FROZEN = ['index.html', 'tavern.html', 'js/handout-cards.js'];
const PRISTINE = {};
for (const rel of FROZEN) PRISTINE[rel] = fs.readFileSync(path.join(ROOT, rel), 'utf8');

/* ══ 変異 (負のコントロール)。anchor は対象ファイルにちょうど 1 箇所 ══ */
const MUTATIONS = {
  openalways: { file: 'tavern.html', parts: ['inn'], expect: ['(1a)'], why: '1 話クリア前でも 2 話を受けられる',
    anchor: 'try { return progress.cleared.has(ch.unlockedBy); } catch (e) { return false; }', patch: 'return true;' },
  switchdead: { file: 'tavern.html', parts: ['inn'], expect: ['(1c)'], why: '?haiganech2=0 が効かない',
    anchor: 'return (q || sessionStorage.getItem(SS_HAIGANE_CH2)) !== "0";', patch: 'return true;' },
  nofrog: { file: 'index.html', parts: ['build'], expect: ['(2-n1)'], why: '礼拝室の大蛙が居ない',
    anchor: '.concat([haigane2Slot("tower", L.tower.vera, "veraCrow"), haigane2Slot("tower", L.tower.chapelFrog, "marshFrog")]),',
    patch: '.concat([haigane2Slot("tower", L.tower.vera, "veraCrow")]),' },
  raid3: { file: 'index.html', parts: ['build'], expect: ['(2-n2)'], why: '和解しなくても来襲が 3 体',
    anchor: 'const who = (veraDeal ? L.cultists.slice(0, -1) : L.cultists)', patch: 'const who = L.cultists.slice(0, -1)' },
  enemystat: { file: 'index.html', parts: ['build'], expect: ['(2-stat)'], why: 'ヴェラの HP が表と違う',
    anchor: 'hp: 32, speed: 0.95,', patch: 'hp: 33, speed: 0.95,' },
  ch1gold: { file: 'index.html', parts: ['build'], expect: ['(8-ch1)'], why: '1 話の報酬が変わる',
    anchor: 'clearGold: 145,   // 村長の報酬', patch: 'clearGold: 146,   // 村長の報酬' },
  raidsame: { file: 'index.html', parts: ['deal'], expect: ['(4-deal)'], why: '和解しても来襲が減らない',
    anchor: 'RUN.byId.n2.mapDef = haigane2RaidMap(true);', patch: '' },
  dealnosave: { file: 'index.html', parts: ['deal'], expect: ['(3-deal-save)'], why: '和解が残らない',
    anchor: 'haiganeChoices.veraDeal = true;', patch: '' },
  eggalways: { file: 'index.html', parts: ['deal'], expect: ['(5-noegg)'], why: '約束していないのに卵を返す (カード 6 も出る)',
    anchor: 'if (sceneFlags.h2_egg) {  ', patch: 'if (true) {  ' },
  coldalways: { file: 'index.html', parts: ['deal'], expect: ['(6-ok)'], why: '判定に成功しても冷気を受ける',
    anchor: '} else if (res) showBanner("🎲 判定成功", 1500);\n      sceneFlags.h2_box = true;',
    patch: '} else if (res) haigane2ColdSplash();\n      sceneFlags.h2_box = true;' },
  cardauto: { file: 'index.html', parts: ['deal'], expect: ['(7-auto)'], why: '自動周回でもカードが画面に出る',
    anchor: 'haiganeShownOnce.add(id);', patch: 'haiganeShownOnce.add(id); if (window.__autoplay) { DFHandout.show(id); return; }' },
  egglost: { file: 'index.html', parts: ['fight'], expect: ['(5-egg)'], why: '約束して勝っても卵の返却が残らない',
    anchor: 'haiganeChoices.eggReturned = true;', patch: '' },
  nocold: { file: 'index.html', parts: ['fight'], expect: ['(6-cold)'], why: '判定に失敗しても冷気を受けない',
    anchor: 'showBanner("… 判定失敗", 1200);\n        haigane2ColdSplash();', patch: 'showBanner("… 判定失敗", 1200);' },
  boxshut: { file: 'index.html', parts: ['fight'], expect: ['(6-open)'], why: '判定に失敗すると箱が開かない',
    anchor: 'if (gameOver) return;\n      } else if (res) showBanner("🎲 判定成功", 1500);', patch: 'return;\n      } else if (res) showBanner("🎲 判定成功", 1500);' },
  noscroll: { file: 'index.html', parts: ['fight'], expect: ['(3-reward)'], why: '巻物を渡さない',
    anchor: 'addScroll("scroll-burning-hands", { silent: true });   // 勝利画面の', patch: '// 勝利画面の' },
  stuckbox: { file: 'index.html', parts: ['fight'], max: 420, expect: ['(3-fight)'], why: '箱の場面が始まらず塔から出られない (最後までクリアできない)',
    anchor: 'ready: () => campDone() && !haigane2Alive(), run: runHaigane2Box', patch: 'ready: () => false, run: runHaigane2Box' },
  failfriend: { file: 'index.html', parts: ['fail'], expect: ['(4-fail)'], why: '取引に失敗しても和解になる',
    anchor: 'あたしは安売りはしないのさ。——やっちまいな！」");\n      haigane2CampFight();', patch: 'あたしは安売りはしないのさ。——やっちまいな！」");\n      await haigane2CampDeal();' },
  losskeeps: { file: 'index.html', parts: ['lose'], expect: ['(5-lose)'], why: '負けても選択が残る',
    anchor: 'choices:  (win && String(scenarioId).indexOf("haigane") === 0) ? haiganeChoices : undefined,', patch: 'choices:  haiganeChoices,' },
  nocard3: { file: 'index.html', parts: ['hand'], expect: ['(7-hand)'], why: '屋上の刻文のカードが出ない',
    anchor: 'await haigane2Card(3);', patch: '' },
};
function servedBytes(rel) {
  const s = PRISTINE[rel], m = CURRENT_MUT && MUTATIONS[CURRENT_MUT];
  if (!m || m.file !== rel) return s;
  const eol = s.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
  return s.replace(m.anchor.split('\n').join(eol), () => m.patch.split('\n').join(eol));
}
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\//, '');
        const fp = path.join(ROOT, rel);
        if (FROZEN.indexOf(rel) >= 0) { res.setHeader('Content-Type', MIME[path.extname(rel)]); res.setHeader('Cache-Control', 'no-store'); res.end(servedBytes(rel)); return; }
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end('404'); return; }
        res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.statusCode = 500; res.end('500'); }
    });
    srv.on('error', reject);
    srv.listen(port, () => resolve(srv));
  });
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

let results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log('  ' + (ok ? 'PASS' : 'FAIL') + ' ' + name + (detail !== undefined ? '  — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''));
}

// 起動のたびに記録を初期化し、必要な印だけを入れる (1 タブ 1 回)
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfH2Purged')) return;
    [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => {
      if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
    }));
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfH2Purged', '1');
  } catch (e) {}
}
const XP_LV4 = 6000;
const PLAYED = { cleared: ['goblin-mine', 'haigane-ch1'], xp: XP_LV4 };
const AUTO = 'autoplay=' + SPEED + '&dev=1&recruittalk=0';

async function newPage(browser, seedCfg, errors) {
  const ctx = await (browser.createBrowserContext ? browser.createBrowserContext() : browser.createIncognitoBrowserContext());
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e.message)));
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, seedCfg);
  page.__ctx = ctx;
  return page;
}
async function openTavern(page, query) {
  await page.goto('http://localhost:' + PORT + '/tavern.html?' + query, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof departToScenario === 'function' && window.__haiganeTV && window.__haiganeTV.buildSynthetic", { timeout: 30000 });
  await sleep(300);
}
async function depart(page, id) {
  await page.evaluate((sid) => {
    prepScenario = window.__haiganeTV.buildSynthetic(sid);
    regeneratePartyMembers(); departToScenario();
  }, id || 'haigane-ch2');
  await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function' && typeof HAIGANE2_EVENTS !== 'undefined'", { timeout: 60000 });
}
async function savedCampaign(page) {          // 宿へ戻って、残ったものを読む
  await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__haiganeTV'); await sleep(300);
  return page.evaluate(() => ({ ch: window.__haiganeTV.loadCampaign().choices || {}, done: JSON.parse(localStorage.getItem('dragonfighters.cleared') || '[]') }));
}

/* 道の選び方を差し替える。vera: 0=戦う 1=取引 / egg: 0=約束 1=しない / persuade・search: 判定の成否 (null=そのまま振る) */
const STEER = (o) => {
  window.__h2log = { nodes: {}, cards: [], checks: [], choices: [], camp: null, hpBox: null };
  const log = window.__h2log;
  const pick = (msg) => msg.indexOf('卵') >= 0 ? o.egg : msg.indexOf('話をしようじゃないか') >= 0 ? o.vera : 0;
  if (o.force) {
    const orig = showCharChoice;
    showCharChoice = function (msg, c) { const i = pick(msg); log.choices.push([msg.slice(0, 16), i]); return Promise.resolve(c[i] ? i : 0); };
    void orig;
    const sk = SkillCheck.resolveSkillCheck;
    SkillCheck.resolveSkillCheck = async function (k, dc, party, opts) {
      const want = k === 'persuasion' ? o.persuade : k === 'investigation' ? o.search : null;
      if (want == null) return sk.apply(this, arguments);
      log.checks.push([k, dc, want]);
      return { success: want, crit: false, fumble: false, total: want ? dc + 1 : dc - 1, dc: dc, rep: { name: 'probe' } };
    };
  }
  const rec = haiganeShowCard;
  haiganeShowCard = function (id) { log.cards.push({ id, node: currentNodeId, fight: !!(encounterActive || encounterRunning) }); return rec(id); };
  const splash = typeof haigane2ColdSplash === 'function' ? haigane2ColdSplash : null;
  if (splash) haigane2ColdSplash = function () {
    const before = [hp].concat(allies.map(a => a.hp)); splash();
    log.hpBox = before.map((v, i) => v - (i ? allies[i - 1].hp : hp));
  };
};
const TICK = (tough) => {
  const log = window.__h2log;
  if (tough && !gameOver) { if (hp > 0) hp = Math.max(hp, maxHp); for (const a of allies) if (a.alive) a.hp = Math.max(a.hp, a.maxHp || a.def.hp || a.hp); }
  if (currentNodeId && !log.nodes[currentNodeId] && !nodeBusy) log.nodes[currentNodeId] = enemies.map(e => e.type);
  const shown = document.getElementById('resultOverlay');
  let last = null; try { last = JSON.parse(sessionStorage.getItem('dragonfighters.lastResult') || 'null'); } catch (e) {}
  return { node: currentNodeId, over: gameOver, cleared: dungeonCleared, result: !!(shown && shown.classList.contains('show')), last,
           fired: HAIGANE2_EVENTS.filter(v => { const s = nodeState[v.node]; return s && s.eventsFired && s.eventsFired.has(v.key); }).map(v => v.key),
           scroll: scrollStock['scroll-burning-hands'] || 0, log, choices: haiganeChoices,
           pos: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], goal: heroForcedGoal,
           st: { enc: encounterActive, run: encounterRunning, dlg: dialogPaused, sk: skillCheckActive, path: heroPath.length, stuck: heroStuckTicks, allies: allies.map(a => [Math.floor((a.x + 48) / TILE_SIZE), Math.floor((a.y + 48) / TILE_SIZE), a.alive ? 1 : 0].join('/')) },
           left: enemies.filter(e => e.alive).map(e => e.type + (e.inactive ? '(待)' : '') + (e.passiveNpc ? '(済)' : '')) };
};

const CH1_SNAPSHOT = () => JSON.stringify([SCENARIOS['haigane-ch1'], ROOM_PAINTINGS_DEF['haigane-ch1'],
  Object.values(RUN.byId).map(n => [n.id, n.kind, n.mapDef, n.exits]), ['goblin', 'forestWolf', 'bugbearGrash'].map(k => ENEMY_TYPES[k])]);

async function runRoad(browser, label, steer, max) {
  const errors = [];
  const page = await newPage(browser, PLAYED, errors);
  await openTavern(page, AUTO);
  await depart(page);
  await page.evaluate(STEER, steer);
  await page.evaluate(() => { window.__vhCards = 0; setInterval(() => { window.__vhCards = Math.max(window.__vhCards, document.querySelectorAll('.dfhoBackdrop').length); }, 50); });
  const t0 = Date.now(); let t = {}, shown = 0;
  while ((Date.now() - t0) / 1000 < (max || MAXS)) {
    await sleep(400);
    try { t = await page.evaluate(TICK, true); shown = await page.evaluate(() => window.__vhCards); } catch (e) { continue; }
    if (t.over || t.result) break;
  }
  // カード 6 は戦闘が畳まれてから出る。勝利画面のあと少し待ってから読み直す
  if (t.result) { await sleep(1500); t = await page.evaluate(TICK, true); shown = await page.evaluate(() => window.__vhCards); }
  console.log('[' + label + '] ' + (t.result && t.cleared ? 'クリア' : t.over ? '全滅' : '時間切れ') + ' ' + Math.round((Date.now() - t0) / 1000) + 's 場面=' + t.node + ' 残り=' + (t.left || []).join(',') + ' 出来事=' + (t.fired || []).join(','));
  return { page, t, errors, shown, save: await savedCampaign(page) };
}
const ids = (t) => t.log.cards.map(c => c.id);
const sorted = (t) => ids(t).slice().sort((a, b) => a - b).join();
const raidN = (t) => (t.log.nodes.n2 || []).filter(x => x === 'grayHandCultist').length;
const clearOk = (r) => !!(r.t.cleared && !r.t.over && r.save.done.indexOf('haigane-ch2') >= 0);

const PART = {
  async inn(browser) {
    const inn = async (seedCfg, query) => {
      const errors = [], page = await newPage(browser, seedCfg, errors);
      await openTavern(page, query);
      const r = await page.evaluate(async () => {
        window.__haiganeTV.openInn(); await new Promise(f => setTimeout(f, 500));
        const keys = [...document.querySelectorAll('#haiganeInnViewport .mwNpc')].map(n => n.getAttribute('data-mw-npc'));
        window.__haiganeTV.onNpcTap('bram'); await new Promise(f => setTimeout(f, 400));
        return { keys, btns: [...document.querySelectorAll('.dfhoBackdrop button')].map(b => b.textContent), open: window.__haiganeTV.nextChapterId() };
      });
      r.ch2 = r.btns.some(b => /見張り塔/.test(b)); r.ch1 = r.btns.some(b => /狼煙の村/.test(b)); r.toby = r.keys.indexOf('toby') >= 0;
      return { page, r, errors };
    };
    let x = await inn({ cleared: ['goblin-mine'], xp: XP_LV4 }, 'dev=1');
    check('(1a) 1 話をクリアしていなければ 2 話は受けられない (1 話だけ・トビーも居ない)', x.r.open === 'haigane-ch1' && !x.r.ch2 && x.r.ch1 && !x.r.toby && !x.errors.length, x.r);
    await x.page.__ctx.close();
    x = await inn(PLAYED, 'dev=1');
    check('(1b) 1 話をクリアしていれば受けられる (1 話ももう一度・トビーが立つ)', x.r.open === 'haigane-ch2' && x.r.ch2 && x.r.ch1 && x.r.toby && !x.errors.length, x.r);
    const prep = await x.page.evaluate(async () => {
      const b = [...document.querySelectorAll('.dfhoBackdrop button')].find(e => /見張り塔/.test(e.textContent)); if (b) b.click();
      await new Promise(f => setTimeout(f, 400));
      return { id: window.__haiganeTV.prepScenarioId(), lv: prepScenario && prepScenario.recommendedLevel, n: prepScenario && prepScenario.recruit };
    });
    check('(1b-prep) 押すと 2 話の準備画面 (推奨 4・4 人)', prep.id === 'haigane-ch2' && prep.lv === 4 && prep.n === 4, prep);
    await x.page.__ctx.close();
    x = await inn(PLAYED, 'dev=1&haiganech2=0');
    check('(1c) ?haiganech2=0 で受けられない (トビーも居ない)', x.r.open === 'haigane-ch1' && !x.r.ch2 && !x.r.toby && !x.errors.length, x.r);
    await x.page.__ctx.close();
    // 1 話の選択の保存は変わらず、2 話の結果が来ても残る
    const page = await newPage(browser, { cleared: ['goblin-mine'], xp: XP_LV4 }, []);
    await openTavern(page, 'dev=1');
    const put = (o) => page.evaluate((v) => sessionStorage.setItem('dragonfighters.lastResult', JSON.stringify(v)), o);
    await put({ scenarioId: 'haigane-ch1', scenarioTitle: '狼煙の村', cleared: true, campaign: 'haigane', choices: { sparedSnek: true } });
    const a = await savedCampaign(page);
    await put({ scenarioId: 'haigane-ch2', scenarioTitle: '霧沼の見張り塔', cleared: true, campaign: 'haigane', choices: { veraDeal: true } });
    const b = await savedCampaign(page);
    check('(8-save) 1 話の選択の保存はそのまま・2 話の結果が来ても残る',
      JSON.stringify(a.ch) === '{"haigane-ch1":{"sparedSnek":true}}' && b.ch['haigane-ch1'].sparedSnek === true && b.ch['haigane-ch2'].veraDeal === true, { a: a.ch, b: b.ch });
    await page.__ctx.close();
  },

  async build(browser) {
    const errors = [], page = await newPage(browser, PLAYED, errors);
    const warns = []; page.on('console', m => { const x = m.text(); if (/^\[graph\] [a-z][a-z0-9-]*:/.test(x)) warns.push(x); });
    await openTavern(page, 'dev=1&recruittalk=0'); await depart(page); await sleep(500);
    const g = await page.evaluate(() => {
      // 配置は本番の器から読む (slots + boss)。歩けるマスかは絵の表 (blocked) で見る
      const foes = (n) => (n.mapDef.rooms[0].enemySlots || []).concat(n.mapDef.rooms[0].bossSlot ? [n.mapDef.rooms[0].bossSlot] : []);
      const kinds = {}, bad = [];
      for (const n of Object.values(RUN.byId)) {
        const list = foes(n); kinds[n.id] = list.map(s => s[2]).sort();
        const p = ROOM_PAINTINGS_DEF['haigane-ch2'][n.id === 'n1' ? 'a2big' : 'a1big'], r = p.tileBounds;
        for (const s of list) if (p.blocked[s[1] - r[0]][s[0] - r[1]] !== '.') bad.push([n.id].concat(s));
      }
      const st = (k) => { const e = ENEMY_TYPES[k]; return [e.hp, e.ac, e.atkBonus, e.dmgDice, e.dmgBonus, e.attacksPerTurn || 1, e.xp]; };
      const c = SCENARIOS['haigane-ch2'];
      return { kinds, bad, kind: Object.values(RUN.byId).map(n => n.id + ':' + n.kind), now: enemies.map(e => e.type),
        stat: { marshFrog: st('marshFrog'), veraCrow: st('veraCrow'), grayHandCultist: st('grayHandCultist') },
        reward: [c.clearGold, c.clearXp, c.clearReward, c.trapCount, c.hiddenChestCount], ev: HAIGANE2_EVENTS.map(e => e.node + ':' + e.key) };
    });
    check('(2-run) 場面 3 つが組み上がる・pageerror 0・地図の警告 0', g.kind.join() === 'n0:start,n1:combat,n2:boss' && !errors.length && !warns.length, { kind: g.kind, errors, warns });
    check('(2-n0) 霧沼 = 大蛙 2', g.kinds.n0.join() === 'marshFrog,marshFrog' && g.now.join() === 'marshFrog,marshFrog', g.kinds.n0);
    check('(2-n1) 塔の中 = 盗賊 3・ヴェラ・大蛙', g.kinds.n1.join() === 'bandit,bandit,bandit,marshFrog,veraCrow', g.kinds.n1);
    check('(2-n2) 来襲 = 教団員 4', g.kinds.n2.join() === 'grayHandCultist,grayHandCultist,grayHandCultist,grayHandCultist', g.kinds.n2);
    check('(2-tile) 敵は全員、歩けるマスに立つ', g.bad.length === 0, g.bad);
    check('(2-stat) 敵の数値が依頼書の表どおり [HP,AC,命中,ダメージ,+,攻撃回数,XP]', JSON.stringify(g.stat) === JSON.stringify({
      marshFrog: [18, 11, 3, '1d6', 1, 1, 100], veraCrow: [32, 11, 4, '1d6', 2, 2, 200], grayHandCultist: [9, 12, 3, '1d6', 1, 1, 100] }), g.stat);
    check('(2-reward) 金貨 80・経験値 600・巻物の名前・罠と宝箱は置かない', g.reward[0] === 80 && g.reward[1] === 600 && /バーニングハンズ/.test(g.reward[2]) && g.reward[3] === 0 && g.reward[4] === 0, g.reward);
    await page.__ctx.close();
    const p1 = await newPage(browser, PLAYED, errors);
    await openTavern(p1, 'dev=1&recruittalk=0'); await depart(p1, 'haigane-ch1');
    const snap = await p1.evaluate(CH1_SNAPSHOT), sha = crypto.createHash('sha256').update(snap).digest('hex').slice(0, 16);
    const ev = await p1.evaluate(() => HAIGANE2_EVENTS.length);
    check('(8-ch1) 1 話の部屋・敵・報酬が基準と同じ・2 話の出来事は混ざらない', sha === CH1_BASE && ev === 0, sha + ' / ' + snap.length + ' 字 / 出来事 ' + ev);
    await p1.__ctx.close();
  },

  async fight(browser, max) {
    const r = await runRoad(browser, '戦う道', { force: true, egg: 0, vera: 0, search: false }, max), t = r.t;
    check('(3-fight) 戦う道で最後までクリア・pageerror 0', clearOk(r) && !r.errors.length, r.errors);
    check('(3-surrender) 倒したあとに降伏の場面', t.fired.indexOf('h2_surrender') >= 0, t.fired);
    check('(3-reward) 巻物・バーニングハンズ 1 本', t.scroll === 1, t.scroll);
    check('(4-fight) 来襲 4 体・和解は残らない', raidN(t) === 4 && !(r.save.ch['haigane-ch2'] || {}).veraDeal, t.log.nodes.n2);
    check('(5-egg) 約束して勝つとカード 6 が出て、返したことが残る', ids(t).filter(i => i === 6).length === 1 && (r.save.ch['haigane-ch2'] || {}).eggReturned === true, r.save.ch);
    check('(6-cold) 箱の判定に失敗すると全員が冷気 1〜4', Array.isArray(t.log.hpBox) && t.log.hpBox.length === 4 && t.log.hpBox.every(d => d >= 1 && d <= 4), t.log.hpBox);
    check('(6-open) 失敗しても箱は開く (鐘舌のカード 5)', ids(t).indexOf(5) >= 0, ids(t));
    await r.page.__ctx.close();
  },

  async deal(browser) {
    const r = await runRoad(browser, '取引の成功', { force: true, egg: 1, vera: 1, persuade: true, search: true }), t = r.t, mine = r.save.ch['haigane-ch2'] || {};
    check('(3-deal) 取引の成功で最後までクリア・pageerror 0', clearOk(r) && !r.errors.length, r.errors);
    check('(3-deal-save) 和解したことが残る・降伏の場面は出ない', mine.veraDeal === true && t.fired.indexOf('h2_surrender') < 0, mine);
    check('(4-deal) 来襲は 3 体', raidN(t) === 3, t.log.nodes.n2);
    check('(5-noegg) 約束しなければカード 6 は出ず、返したことも残らない', ids(t).indexOf(6) < 0 && !mine.eggReturned && !mine.eggPromised, { cards: ids(t), mine });
    check('(6-ok) 箱の判定に成功すれば冷気なしで開く', t.log.hpBox === null && ids(t).indexOf(5) >= 0, t.log.hpBox);
    check('(7-auto) 自動周回ではカードを画面に出さない (記録だけ・7 枚が 1 回ずつ)', r.shown === 0 && sorted(t) === '2,3,4,5,14,18,19', { shown: r.shown, ids: ids(t) });
    await r.page.__ctx.close();
  },

  async fail(browser) {
    const r = await runRoad(browser, '取引の失敗', { force: true, egg: 0, vera: 1, persuade: false, search: true }), t = r.t;
    check('(3-fail) 取引の失敗で最後までクリア・pageerror 0', clearOk(r) && !r.errors.length, r.errors);
    check('(4-fail) 来襲 4 体・和解は残らない', raidN(t) === 4 && !(r.save.ch['haigane-ch2'] || {}).veraDeal, t.log.nodes.n2);
    await r.page.__ctx.close();
  },

  /* 来襲の場面へ直に入り、味方の HP を 1 に保って負ける */
  async lose(browser) {
    const errors = [], page = await newPage(browser, PLAYED, errors);
    await openTavern(page, AUTO); await depart(page);
    await page.waitForFunction('gameStarted && !nodeBusy', { timeout: 60000 });
    await page.evaluate(() => { sceneFlags.h2_shussa = 'promised'; sceneFlags.h2_egg = true; haiganeChoices.eggPromised = true; enterNode('n2', 'right'); });
    const t0 = Date.now(); let t = {}, returned = false;
    while ((Date.now() - t0) / 1000 < 240) {
      await sleep(200);
      try {
        t = await page.evaluate(() => {
          if (currentNodeId === 'n2' && !gameOver) { if (hp > 1) hp = 1; for (const a of allies) if (a.alive && a.hp > 1) a.hp = 1; for (const e of enemies) if (e.alive) e.hp = 99; }
          return { node: currentNodeId, over: gameOver, cleared: dungeonCleared, ret: !!haiganeChoices.eggReturned, last: JSON.parse(sessionStorage.getItem('dragonfighters.lastResult') || 'null') };
        });
      } catch (e) { continue; }
      returned = returned || t.ret;
      if (t.last) break;
    }
    const save = await savedCampaign(page);
    check('(5-lose) 卵を返しても、負ければ何も残らない', returned && t.over && !t.cleared && t.last && t.last.defeated === true && !t.last.choices && !save.ch['haigane-ch2'] && save.done.indexOf('haigane-ch2') < 0 && !errors.length,
      { returned, over: t.over, last: t.last && { defeated: t.last.defeated, choices: t.last.choices }, save: save.ch, errors });
    await page.__ctx.close();
  },

  /* autoplay なし。戦闘は敵の HP を 1 にして早く終わらせ、歩きはおまかせ。選ぶ札は「約束」と「取引」 */
  async hand(browser) {
    const errors = [], page = await newPage(browser, PLAYED, errors);
    await openTavern(page, 'dev=1&recruittalk=0'); await depart(page);
    await page.evaluate(STEER, { force: false });
    const seen = [], chosen = []; let t = {}, most = 0, inFight = 0, art = true, doneAt = 0;
    const t0 = Date.now();
    while ((Date.now() - t0) / 1000 < 420) {
      await sleep(250);
      const s = await page.evaluate(() => {
        if (!gameStarted) { document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
        const busy = encounterActive || encounterRunning;
        for (const e of enemies) if (e.alive && !e.inactive && !e.passiveNpc && busy && e.hp > 1) e.hp = 1;
        const bd = document.querySelectorAll('.dfhoBackdrop'), dlg = document.getElementById('choiceDialog');
        return { narr: narrationPlaying, busy, cards: bd.length, art: bd[0] ? ((bd[0].querySelector('.dfhoArt') || { style: {} }).style.backgroundImage || '') : null,
                 btns: dlg && dlg.classList.contains('show') ? [...dlg.querySelectorAll('button')].map(b => b.textContent) : null };
      });
      t = await page.evaluate(TICK, true);
      if (s.narr) await page.keyboard.press('Enter');
      most = Math.max(most, s.cards);
      if (s.cards) {
        if (s.busy) inFight++;
        const id = ids(t)[ids(t).length - 1];
        if (seen[seen.length - 1] !== id) { seen.push(id); art = art && /haigane_card_\d\d\.png/.test(s.art); await sleep(300); }
        await page.evaluate(() => { const b = document.querySelector('.dfhoBackdrop .dfhoCloseBtn'); if (b) b.click(); });
      } else if (s.btns) {
        const k = Math.max(0, s.btns.findIndex(b => /取引を持ちかける/.test(b)));
        chosen.push(s.btns[k]); await page.evaluate((n) => document.querySelectorAll('#choiceDialog.show button')[n].click(), k);
      } else await page.evaluate(() => { const a = document.querySelector('.exitArrow'); if (a) { a.click(); return; }
        const b = [...document.querySelectorAll('button')].find(x => /振る|ロール/.test(x.textContent) && x.offsetParent); if (b) b.click(); });
      if (t.result && !s.cards && !doneAt) doneAt = Date.now();
      if (t.over || (doneAt && !s.cards && Date.now() - doneAt > 3000)) break;
    }
    check('(7-hand) カード 8 枚が決めた順に 1 回ずつ画面に出る', seen.join() === '18,14,19,2,3,4,5,6' && t.cleared, seen);
    check('(7-nofight) 戦闘中はカードを出さない・一度に 1 枚・絵つき・pageerror 0', inFight === 0 && most === 1 && art && !errors.length, { inFight, most, art, errors });
    check('(7-pick) 約束と取引の札が画面に出て選べる', chosen.some(c => /約束する/.test(c)) && chosen.some(c => /取引/.test(c)), chosen);
    await page.__ctx.close();
  },
};

/* 静的検査: 変異の目印がちょうど 1 箇所・ほかの tools/*.js に出てこない */
function staticChecks() {
  results = [];
  const self = path.basename(__filename);
  const others = fs.readdirSync(path.join(ROOT, 'tools')).filter(f => f.endsWith('.js') && f !== self).map(f => [f, fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8')]);
  const clash = [], wrong = [];
  for (const k of Object.keys(MUTATIONS)) {
    const m = MUTATIONS[k], src = PRISTINE[m.file].split('\r\n').join('\n'), n = src.split(m.anchor).length - 1;
    if (n !== 1) wrong.push(k + '=' + n);
    for (const [f, txt] of others) if (txt.indexOf(m.anchor) >= 0) clash.push(k + '→' + f);
  }
  check('(0-anchor) 変異 ' + Object.keys(MUTATIONS).length + ' 本の目印が本体に 1 箇所ずつ', wrong.length === 0, wrong);
  check('(0-unique) 目印がほかの tools/*.js に出てこない', clash.length === 0, clash);
  return results;
}
async function runPass(puppeteer, browserPath, parts, max) {
  results = [];
  const browser = await puppeteer.launch({ executablePath: browserPath, headless: !has('headful'),
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio',
           '--autoplay-policy=no-user-gesture-required', '--user-data-dir=' + makeProfile('df_haigane2v_')] });
  try {
    for (const p of parts) { console.log('\n── ' + p + ' ──'); try { await PART[p](browser, max); } catch (e) { check('(FATAL:' + p + ') 例外なく通る', false, String((e && e.message) || e)); } }
  } finally { await browser.close(); }
  return results;
}
function verdict(name, res) {
  const ex = MUTATIONS[name].expect, seen = ex.filter(x => res.some(r => !r.ok && r.name.indexOf(x) === 0));
  return { name, ex, seen, extra: res.filter(r => !r.ok && !ex.some(x => r.name.indexOf(x) === 0)).map(r => r.name.split(' ')[0]), ok: seen.length === ex.length };
}

(async () => {
  const puppeteer = loadPuppeteer(), browserPath = findBrowser();
  const unknown = PARTS.filter(p => !PART[p]).concat(SUBSET.concat(ONLY_MUT || []).filter(m => !MUTATIONS[m]));
  if (unknown.length) { console.error('[vh2] 知らない名前: ' + unknown); process.exit(2); }
  let srv;
  try { srv = await startServer(PORT); } catch (e) { console.error('[vh2] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  const statics = staticChecks();
  if (has('negative') || ONLY_MUT) {
    const names = ONLY_MUT ? [ONLY_MUT] : SUBSET.length ? SUBSET : Object.keys(MUTATIONS), out = [];
    for (const n of names) {
      CURRENT_MUT = n; console.log('\n══ 変異 ' + n + ' (' + MUTATIONS[n].why + ') ══');
      out.push(verdict(n, await runPass(puppeteer, browserPath, MUTATIONS[n].parts, MUTATIONS[n].max)));
    }
    srv.close();
    console.log('\n══ 否定テスト 総括 ══');
    for (const v of out) console.log('  ' + (v.ok ? 'OK ' : 'NG ') + v.name + '  予告=' + v.ex + '  赤=' + (v.seen.join() || '(なし)') + (v.extra.length ? '  ほかの赤=' + v.extra : ''));
    const bad = out.filter(v => !v.ok).length + statics.filter(r => !r.ok).length;
    console.log('  → ' + (out.filter(v => v.ok).length) + '/' + out.length + ' 本が予告どおり赤');
    process.exit(bad ? 1 : 0);
  }
  const all = statics.concat(await runPass(puppeteer, browserPath, PARTS.length ? PARTS : ALL_PARTS));
  srv.close();
  const pass = all.filter(r => r.ok).length;
  console.log('\n  ' + pass + '/' + all.length + (pass === all.length ? '  PASSED   FAILED 0' : '  FAILED ' + (all.length - pass)));
  process.exit(pass === all.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(3); });
