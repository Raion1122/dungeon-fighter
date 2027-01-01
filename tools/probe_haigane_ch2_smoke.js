#!/usr/bin/env node
/*
 * probe_haigane_ch2_smoke.js — 長編「灰鐘の修道院」第2話「霧沼の見張り塔」(haigane-ch2) の煙検査。
 * ⭐ 受入の本番 (verify_haigane_ch2.js) と強さの測定は別。ここは「通しで終わるか・道が分かれるか・受け口が合っているか」だけを見る。
 *   ① 通し        … ?autoplay で素のまま 1 周 (候補 0 = 卵を約束・戦う)
 *   ② 取引の成功  … 説得を成功させる → 来襲 3 体      ③ 取引の失敗 … 説得を失敗させる → 戦い → 来襲 4 体
 *   ④ 約束しない・箱の判定に失敗 … 卵は残らず、冷気を受けても箱は開く
 *   ⑤ 手で進める  … autoplay なしで、場面のカード 8 枚と選ぶ札が画面に出て、押して閉じられる
 *   ⑥ 宿の受け口  … 1 話クリア前 / ?haiganech2=0 では受けられない・クリア後は受けられる・トビー
 * ⚠ ②〜⑤ は勝ち負けを見るものではないので、味方の HP を足して倒れにくくしてある。敵の数値は変えない。
 * 使い方: node tools/probe_haigane_ch2_smoke.js [--only 1,2,5] [--speed 30] [--max 700] [--port 10823] [--shots 出力先]
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const makeProfile = require('./_pptr_profile');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
function arg(name, def) { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; }
const SPEED = parseInt(arg('speed', '30'), 10);
const MAXS = parseInt(arg('max', '700'), 10);
const PORT = parseInt(arg('port', '10823'), 10);
const ONLY = arg('only', '1,2,3,4,5,6').split(',');
const SHOTS = arg('shots', null);
const TRACE = argv.indexOf('--trace') >= 0;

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
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        const fp = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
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

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) pass++; else fail++;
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

async function newPage(browser, seed, errors) {
  const ctx = await (browser.createBrowserContext ? browser.createBrowserContext() : browser.createIncognitoBrowserContext());
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e.message)));
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, seed);
  page.__ctx = ctx;
  return page;
}
async function openTavern(page, query) {
  await page.goto('http://localhost:' + PORT + '/tavern.html?' + query, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof departToScenario === 'function' && window.__haiganeTV && window.__haiganeTV.buildSynthetic", { timeout: 30000 });
  await sleep(300);
}
async function depart(page) {
  await page.evaluate(() => {
    prepScenario = window.__haiganeTV.buildSynthetic('haigane-ch2');
    regeneratePartyMembers(); departToScenario();
  });
  await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function' && typeof HAIGANE2_EVENTS !== 'undefined'", { timeout: 60000 });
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

async function run(browser, label, steer, tough, url) {
  const errors = [];
  const page = await newPage(browser, PLAYED, errors);
  await openTavern(page, url || ('autoplay=' + SPEED + '&dev=1&recruittalk=0'));
  await depart(page);
  await page.evaluate(STEER, steer);
  const t0 = Date.now();
  let t = null;
  while ((Date.now() - t0) / 1000 < MAXS) {
    await sleep(400);
    try { t = await page.evaluate(TICK, tough); } catch (e) { continue; }
    if (TRACE) console.log(Math.round((Date.now() - t0) / 1000) + 's ' + t.node + ' ' + t.pos + ' goal=' + JSON.stringify(t.goal) + ' ' + t.fired.length + ' ' + t.left.join(',') + ' ' + JSON.stringify(t.st));
    if (t.over || t.result) break;
  }
  console.log('\n[' + label + '] ' + (t.result && t.cleared ? 'クリア' : t.over ? '全滅' : '時間切れ') + '  ' + Math.round((Date.now() - t0) / 1000) + 's  場面=' + t.node
    + '  位置=' + t.pos + '  残り=' + t.left.join(',') + '  出来事=' + t.fired.join(','));
  check(label + ': pageerror 0', errors.length === 0, errors.slice(0, 3));
  return { page, t, errors };
}
const ids = (t) => t.log.cards.map(c => c.id);
const count = (t, n, type) => (t.log.nodes[n] || []).filter(x => x === type).length;

(async () => {
  const puppeteer = loadPuppeteer();
  let srv;
  try { srv = await startServer(PORT); } catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio',
           '--autoplay-policy=no-user-gesture-required', '--user-data-dir=' + makeProfile('df_haigane2_')] });
  const want = (n) => ONLY.indexOf(String(n)) >= 0;
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  try {
    if (want(1)) {
      const { page, t } = await run(browser, '① 通し', { force: false }, false);
      check('① 1 周してクリア', t.cleared && !t.over, t.choices);
      check('① 敵の顔ぶれ', JSON.stringify(t.log.nodes) === JSON.stringify({
        n0: ['marshFrog', 'marshFrog'], n1: ['bandit', 'bandit', 'bandit', 'veraCrow', 'marshFrog'],
        n2: ['grayHandCultist', 'grayHandCultist', 'grayHandCultist', 'grayHandCultist'] }), t.log.nodes);
      check('① 出来事 9 件がすべて起きた', t.fired.length === 9, t.fired);
      await shot(page, 'auto_result'); await page.__ctx.close();
    }
    if (want(2)) {
      const { page, t } = await run(browser, '② 取引の成功', { force: true, egg: 0, vera: 1, persuade: true, search: true }, true);
      check('② クリア', t.cleared && !t.over);
      check('② 来襲は 3 体', count(t, 'n2', 'grayHandCultist') === 3, t.log.nodes.n2);
      check('② 結果が残る', t.last && t.last.campaign === 'haigane' && t.last.choices.veraDeal === true && t.last.choices.eggPromised === true && t.last.choices.eggReturned === true, t.last && t.last.choices);
      check('② 降伏の場面は出ない', t.fired.indexOf('h2_surrender') < 0);
      check('② カード 8 枚が 1 回ずつ・戦闘中は 0', ids(t).slice().sort((a, b) => a - b).join() === '2,3,4,5,6,14,18,19' && !t.log.cards.some(c => c.fight), t.log.cards.map(c => c.node + ':' + c.id + (c.fight ? '(戦闘中)' : '')));
      check('② 判定に成功なら冷気なし', t.log.hpBox === null);
      check('② 巻物 1 本', t.scroll === 1, t.scroll);
      // 帰還: 酒場 (宿) へ戻すと campaign に残る
      await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=1', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction('window.__haiganeTV'); await sleep(300);
      const saved = await page.evaluate(() => ({ c: window.__haiganeTV.loadCampaign().choices['haigane-ch2'], done: JSON.parse(localStorage.getItem('dragonfighters.cleared')) }));
      check('② 宿に戻ると選択とクリアが保存されている', saved.c && saved.c.veraDeal === true && saved.c.eggReturned === true && saved.done.indexOf('haigane-ch2') >= 0, saved);
      await page.__ctx.close();
    }
    if (want(3)) {
      const { page, t } = await run(browser, '③ 取引の失敗', { force: true, egg: 0, vera: 1, persuade: false, search: true }, true);
      check('③ クリア', t.cleared && !t.over);
      check('③ 来襲は 4 体・和解は残らない', count(t, 'n2', 'grayHandCultist') === 4 && !t.choices.veraDeal, t.choices);
      check('③ 倒したあとに降伏の場面', t.fired.indexOf('h2_surrender') >= 0);
      await page.__ctx.close();
    }
    if (want(4)) {
      const { page, t } = await run(browser, '④ 戦う・約束しない・箱に失敗', { force: true, egg: 1, vera: 0, search: false }, true);
      check('④ クリア', t.cleared && !t.over);
      check('④ 来襲は 4 体', count(t, 'n2', 'grayHandCultist') === 4);
      check('④ 卵は残らず、カード 6 も出ない', !t.choices.eggPromised && !t.choices.eggReturned && ids(t).indexOf(6) < 0, t.choices);
      check('④ 全員が冷気 1〜4 を受け、箱は開いた', Array.isArray(t.log.hpBox) && t.log.hpBox.every(d => d >= 1 && d <= 4) && ids(t).indexOf(5) >= 0, t.log.hpBox);
      await page.__ctx.close();
    }
    if (want(5)) {
      // 手で進める: 戦闘は敵の HP を 1 にして早く終わらせ、歩きはおまかせに任せる
      const errors = [];
      const page = await newPage(browser, PLAYED, errors);
      await openTavern(page, 'dev=1&recruittalk=0');
      await depart(page);
      await page.evaluate(STEER, { force: false });
      const seen = [], chosen = [], shots = {};
      const t0 = Date.now(); let t = null, maxCards = 0, started = false, doneAt = 0;
      while ((Date.now() - t0) / 1000 < 420) {
        await sleep(250);
        const s = await page.evaluate(() => {
          const vis = (el) => !!el && getComputedStyle(el).display !== 'none';
          // 始めの語り・始めの画面は押して進める
          if (!gameStarted) { document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
          const card = document.querySelectorAll('.dfhoBackdrop');
          const dlg = document.getElementById('choiceDialog');
          const btns = dlg && dlg.classList.contains('show') ? [...dlg.querySelectorAll('button')].map(b => b.textContent) : null;
          const arrows = [...document.querySelectorAll('.exitArrow')].filter(vis).length;
          const busy = encounterActive || encounterRunning;
          for (const e of enemies) if (e.alive && !e.inactive && !e.passiveNpc && busy && e.hp > 1) e.hp = 1;
          return { started: gameStarted, narr: narrationPlaying, cards: card.length, img: card[0] ? (card[0].querySelector('.dfhoArt') || { style: {} }).style.backgroundImage || '' : null, btns, arrows, busy, over: gameOver,
                   dm: (() => { const d = document.getElementById('dmMessage'); return d && d.classList.contains('show') ? d.textContent : ''; })() };
        });
        t = await page.evaluate(TICK, true);
        if (!started && s.started) started = true;
        if (TRACE && (seen.tick = (seen.tick || 0) + 1) % 20 === 0) { console.log(Math.round((Date.now() - t0) / 1000) + 's', t.node, t.pos.join(), JSON.stringify(s).slice(0, 200), t.fired.length, t.left.join()); await shot(page, 'trace'); }
        if (s.narr) { await page.keyboard.press('Enter'); }
        maxCards = Math.max(maxCards, s.cards);
        if (s.cards) {
          const nowId = ids(t)[ids(t).length - 1];
          if (seen[seen.length - 1] !== nowId) { seen.push(nowId); await sleep(500); await shot(page, 'card_' + nowId); shots[nowId] = s.img; }
          await page.evaluate(() => { const b = document.querySelector('.dfhoBackdrop .dfhoCloseBtn'); if (b) b.click(); });
        } else if (s.btns) {
          const i = s.btns.findIndex(b => /取引を持ちかける/.test(b)); const k = i >= 0 ? i : 0;
          chosen.push(s.btns[k]); await shot(page, 'choice_' + chosen.length);
          await page.evaluate((n) => document.querySelectorAll('#choiceDialog.show button')[n].click(), k);
        } else if (s.arrows) { await page.evaluate(() => { const a = [...document.querySelectorAll('.exitArrow')][0]; a.click(); }); }
        else await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /振る|ロール/.test(x.textContent) && x.offsetParent); if (b) b.click(); });
        // カード 6 は戦闘が畳まれてから出る (勝利画面の上)。勝利画面が出てから 3 秒はカードを待つ
        if (t.result && !s.cards && !doneAt) doneAt = Date.now();
        if (t.over || (doneAt && !s.cards && Date.now() - doneAt > 3000)) break;
      }
      console.log('\n[⑤ 手で進める] ' + Math.round((Date.now() - t0) / 1000) + 's  場面=' + t.node + '  見えたカード=' + seen.join(',') + '  選んだ札=' + JSON.stringify(chosen) + '  残り=' + t.left.join(',') + ' 出来事=' + t.fired);
      check('⑤ pageerror 0', errors.length === 0, errors.slice(0, 3));
      check('⑤ クリア', t.cleared && !t.over);
      check('⑤ カードが決めた順で画面に出た', seen.join() === '18,14,19,2,3,4,5,6', seen);
      check('⑤ カードは一度に 1 枚だけ・絵つき', maxCards === 1 && Object.values(shots).every(u => /haigane_card_\d\d\.png/.test(u)), shots);
      check('⑤ 選ぶ札: 卵の約束とヴェラとの取引', chosen.some(c => /約束する/.test(c)) && chosen.some(c => /取引/.test(c)), chosen);
      await shot(page, 'hand_result'); await page.__ctx.close();
    }
    if (want(6)) {
      const inn = async (label, seed, query) => {
        const errors = [];
        const page = await newPage(browser, seed, errors);
        await openTavern(page, query);
        if (SHOTS) { await page.evaluate(() => window.__haiganeTV.openInn()); await sleep(900); await shot(page, 'inn_' + label.slice(0, 2).replace('⑥', '') ); }
        const r = await page.evaluate(async () => {
          window.__haiganeTV.openInn(); await new Promise(f => setTimeout(f, 500));
          const keys = [...document.querySelectorAll('#haiganeInnViewport .mwNpc')].map(n => n.getAttribute('data-mw-npc'));
          window.__haiganeTV.onNpcTap('bram'); await new Promise(f => setTimeout(f, 400));
          const btns = [...document.querySelectorAll('.dfhoBackdrop button')].map(b => b.textContent);
          const open = window.__haiganeTV.nextChapterId ? window.__haiganeTV.nextChapterId() : null;
          return { keys, btns, open };
        });
        check(label + ': pageerror 0', errors.length === 0, errors.slice(0, 3));
        return { page, r };
      };
      console.log('\n[⑥ 宿の受け口]');
      let { page, r } = await inn('⑥a 1 話クリア前', { cleared: ['goblin-mine'], xp: XP_LV4 }, 'dev=1');
      check('⑥a 2 話は出ない・1 話だけ', r.open === 'haigane-ch1' && !r.btns.some(b => /見張り塔/.test(b)) && r.btns.some(b => /狼煙の村/.test(b)), r.btns);
      check('⑥a トビーは居ない', r.keys.indexOf('toby') < 0, r.keys);
      await page.__ctx.close();
      ({ page, r } = await inn('⑥b 1 話クリア後', PLAYED, 'dev=1'));
      check('⑥b 2 話を受けられる・1 話ももう一度遊べる', r.open === 'haigane-ch2' && r.btns.some(b => /見張り塔/.test(b)) && r.btns.some(b => /狼煙の村/.test(b)), r.btns);
      check('⑥b トビーが立っている', r.keys.indexOf('toby') >= 0, r.keys);
      await shot(page, 'inn_bram');
      const prep = await page.evaluate(async () => {
        [...document.querySelectorAll('.dfhoBackdrop button')].find(b => /見張り塔/.test(b.textContent)).click();
        await new Promise(f => setTimeout(f, 400));
        return { id: window.__haiganeTV.prepScenarioId(), lv: prepScenario && prepScenario.recommendedLevel };
      });
      check('⑥b 押すと 2 話の準備画面へ', prep.id === 'haigane-ch2' && prep.lv === 4, prep);
      await page.__ctx.close();
      ({ page, r } = await inn('⑥c ?haiganech2=0', PLAYED, 'dev=1&haiganech2=0'));
      check('⑥c 2 話は出ない・トビーも居ない', r.open === 'haigane-ch1' && !r.btns.some(b => /見張り塔/.test(b)) && r.keys.indexOf('toby') < 0, r);
      await page.__ctx.close();
    }
  } finally { try { await browser.close(); } catch (e) {} srv.close(); }
  console.log('\n══ 結果 ══ PASS ' + pass + ' / FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(3); });
