#!/usr/bin/env node
/*
 * probe_fungal_balance.js — 「地底の菌糸洞」(fungal-cave) の **推奨 Lv8・4 人**でのクリア率を測る調査台
 *   (2026-12-07 ブリッジ依頼 項目3 = 強さの実測 N=10)。probe_crater_balance.js を写した
 *   (両者とも本筋外・unlockAfter orc-fort。crater=推奨Lv7 に対し fungal=推奨Lv8=累積xp 28000)。
 * verify_fungal_cave.js は受入 (合否) しか見ない。本台は任意の Lv (既定 Lv8) で autoplay を N 回回し、
 * clear / defeat / timeout の内訳・最終 HP・到達ノード・倒れた人数を吐く。⛔ 数値は一切変えない (計測のみ)。
 * ⭐ clear が出る = ローパーの擬態 (initFungalReveal) が接近でバレ (tryRevealRoper) → 撃破までを通しで回せた証拠 (詰まない)。
 * 使い方: node tools/probe_fungal_balance.js [--xp 28000] [--tries 10] [--speed 30] [--max 220] [--port 10713]
 *   Lv の累積xp = 500*Lv*(Lv-1) : Lv7=21000 / Lv8=28000 / Lv9=36000 / Lv10=45000
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const makeProfile = require('./_pptr_profile');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const has = (n) => argv.indexOf('--' + n) >= 0;
function arg(name, def) { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; }
const HEADFUL = has('headful');
const XP = parseInt(arg('xp', '28000'), 10);     // 既定 Lv8 (推奨帯)
const TRIES = parseInt(arg('tries', '10'), 10);  // ブリッジ依頼 = N=10
const SPEED = parseInt(arg('speed', '30'), 10);
const MAXS = parseInt(arg('max', '220'), 10);
const PORT = parseInt(arg('port', '10713'), 10);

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
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) {
    if (fs.existsSync(c)) return c;
  }
  console.error('[drv] ブラウザが見つかりません'); process.exit(2);
}
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        let u = decodeURIComponent(req.url.split('?')[0]);
        if (u === '/') u = '/index.html';
        const fp = path.join(ROOT, u);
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

const CLEARED = ['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort'];   // fungal-cave は unlockAfter orc-fort
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfFungalBalPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
      });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfFungalBalPurged', '1');
  } catch (e) {}
}
const TICK = () => {
  const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
  const allyFallen = g(() => (allies || []).filter(a => a && !a.alive).length, 0);
  const allyTotal = g(() => (allies || []).length, 0);
  const heroDead = g(() => (typeof hp === 'number' ? hp <= 0 : false), false);
  return {
    node: g(() => currentNodeId, null),
    over: g(() => !!gameOver, false),
    cleared: g(() => !!dungeonCleared, false),
    hp: g(() => (typeof hp === 'number' ? hp : null), null),
    lvl: g(() => (typeof getLevelFromXP === 'function' && typeof currentTotalXp !== 'undefined' ? getLevelFromXP(currentTotalXp) : null), null),
    fallen: allyFallen + (heroDead ? 1 : 0),
    partyN: allyTotal + 1,
    revealed: g(() => !!roperRevealed, false),
  };
};

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  const lvl = Math.round((1 + Math.sqrt(1 + 4 * XP / 500)) / 2);
  console.log('[drv] 地底の菌糸洞バランス計測  xp=' + XP + ' (≈Lv' + lvl + ')  tries=' + TRIES + '  speed=' + SPEED + '  max=' + MAXS + 's');

  const profile = makeProfile('df_fungal_bal_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.log('  [pageerror] ' + e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, { cleared: CLEARED, xp: XP });

  const TAVURL = '/tavern.html?autoplay=' + SPEED + '&dev=1&forcequest=fungal-cave&recruittalk=0';
  const outcomes = [];
  const hps = [], secs = [], fallens = [];
  let reportedLvl = null, reachedBossClear = 0, revealedCount = 0;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    await page.goto('http://localhost:' + PORT + TAVURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(200);
    const kick = await page.evaluate((xp, cleared) => {
      try {
        // ★[2026-12-07] 各回を同じ Lv から始める (xp の持ち越しを止める)。SEED は __dfFungalBalPurged の
        //   ガードで初回しか purge しないため、クリアで貯まった localStorage.xp が次の回へ繰り越され Lv が上がっていた。
        //   出発の直前に xp と cleared を既定値へ戻す (localStorage = index 着地が読む / inventory.xp = regenerate が読む)。
        localStorage.setItem('dragonfighters.xp', String(xp));
        localStorage.setItem('dragonfighters.cleared', JSON.stringify(cleared));
        if (typeof inventory !== 'undefined' && inventory) inventory.xp = xp;
        const sc = scenarios.find(s => s.id === 'fungal-cave');
        prepScenario = sc; regeneratePartyMembers(); departToScenario();
        return { ok: true, lvl: (typeof getLevelFromXP === 'function' ? getLevelFromXP(inventory.xp) : null), party: (selection.partyMembers || []).length + 1 };
      } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    }, XP, CLEARED);
    if (!kick.ok) console.log('  [' + attempt + '/' + TRIES + '] kick 失敗: ' + kick.err);
    if (reportedLvl == null && kick.lvl != null) reportedLvl = kick.lvl;
    try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function'", { timeout: 60000 }); }
    catch (e) {}
    const t0 = Date.now();
    let last = null, everRevealed = false;
    while ((Date.now() - t0) / 1000 < MAXS) {
      await sleep(1000);
      let t; try { t = await page.evaluate(TICK); } catch (e) { continue; }
      last = t;
      if (t.revealed) everRevealed = true;
      if (t.over || t.cleared) break;
    }
    const el = Math.round((Date.now() - t0) / 1000);
    const outcome = last && last.cleared ? 'clear' : (last && last.over ? 'defeat' : 'timeout');
    outcomes.push(outcome);
    if (last && typeof last.hp === 'number') hps.push(last.hp);
    if (last) fallens.push(last.fallen);
    if (everRevealed) revealedCount++;
    if (outcome === 'clear') { secs.push(el); reachedBossClear++; }
    console.log('  [' + attempt + '/' + TRIES + '] ' + outcome + '  (Lv' + (last ? last.lvl : '?') + ', HP' + (last ? last.hp : '?')
      + ', ' + el + 's, node=' + (last ? last.node : '?') + ', 倒れ=' + (last ? last.fallen : '?') + '/' + (last ? last.partyN : '?')
      + ', 擬態バレ=' + (everRevealed ? 'yes' : 'no') + ')');
  }
  const clears = outcomes.filter(o => o === 'clear').length;
  const defeats = outcomes.filter(o => o === 'defeat').length;
  const timeouts = outcomes.filter(o => o === 'timeout').length;
  const avg = (a) => a.length ? Math.round(10 * a.reduce((s, x) => s + x, 0) / a.length) / 10 : null;
  console.log('\n══ 結果 ══ 想定Lv' + (reportedLvl || lvl) + '  クリア ' + clears + '/' + TRIES
    + '  (' + Math.round(100 * clears / TRIES) + '%)  敗北 ' + defeats + ' / timeout ' + timeouts);
  console.log('   平均所要(クリア時)=' + (avg(secs) != null ? avg(secs) + 's' : '—')
    + '  平均残HP=' + (avg(hps) != null ? avg(hps) : '—')
    + '  平均倒れ人数=' + (avg(fallens) != null ? avg(fallens) : '—')
    + '  擬態バレ到達=' + revealedCount + '/' + TRIES
    + '  内訳=' + outcomes.join(','));
  console.log('   ⭐ 擬態→撃破の通し(詰まない)= クリア ' + reachedBossClear + ' 回で実証' + (reachedBossClear > 0 ? ' (OK)' : ' (⚠ 0 回 = 要確認)'));

  try { await browser.close(); } catch (e) {}
  srv.close();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(3); });
