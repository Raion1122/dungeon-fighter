#!/usr/bin/env node
/*
 * probe_field_traps_balance.js — 探索の罠なし (2026-12-24・既定) と ?fieldtraps=1 (罠あり) で、autoplay の強さを比べる調査台。
 *   probe_fungal_balance.js を写した。⛔ 数値は一切変えない (計測のみ)。
 *   1 回ごとに clear / defeat / timeout・クリアまでの秒・最後の HP・倒れた人数・踏んだ罠の数・主人公と仲間が受けた傷の合計 (HP が減ったぶんを 1 秒ごとに足す。回復は引かない) を出す。
 * 使い方: node tools/probe_field_traps_balance.js [--scen kobold-warren] [--xp 1000] [--tries 4] [--traps 0|1] [--speed 30] [--max 240] [--port 10733]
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
const XP = parseInt(arg('xp', '1000'), 10);       // 既定 Lv2 (コボルドの巣穴の推奨)
const TRIES = parseInt(arg('tries', '10'), 10);  // ブリッジ依頼 = N=10
const SPEED = parseInt(arg('speed', '30'), 10);
const MAXS = parseInt(arg('max', '220'), 10);
const PORT = parseInt(arg('port', '10733'), 10);
const SCEN = arg('scen', 'kobold-warren');
const TRAPS_ON = arg('traps', '0') === '1';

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

const CLEARED = [];
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfFtBalPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
      });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfFtBalPurged', '1');
  } catch (e) {}
  try { if (cfg.traps) sessionStorage.setItem('dragonfighters.fieldTraps', '1'); else sessionStorage.removeItem('dragonfighters.fieldTraps'); } catch (e) {}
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
    sprung: g(() => traps.filter(t => t.triggered).length, 0),
    trapsN: g(() => traps.length, 0),
    hps: g(() => [hp].concat((allies || []).map(a => a && a.alive ? a.hp : 0)), []),
  };
};

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  const lvl = Math.round((1 + Math.sqrt(1 + 4 * XP / 500)) / 2);
  console.log('[drv] ' + SCEN + ' の強さ  罠=' + (TRAPS_ON ? 'あり(?fieldtraps=1)' : 'なし(既定)') + '  xp=' + XP + ' (≈Lv' + lvl + ')  tries=' + TRIES + '  speed=' + SPEED + '  max=' + MAXS + 's');

  const profile = makeProfile('df_ftraps_bal_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.log('  [pageerror] ' + e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, { cleared: CLEARED, xp: XP, traps: TRAPS_ON });

  const TAVURL = '/tavern.html?autoplay=' + SPEED + '&dev=1&forcequest=' + SCEN + '&recruittalk=0';
  const outcomes = [];
  const hps = [], secs = [], fallens = [];
  let reportedLvl = null, reachedBossClear = 0;
  const dmgs = [], sprungs = [], secsAll = [];
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    await page.goto('http://localhost:' + PORT + TAVURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(200);
    const kick = await page.evaluate((xp, cleared, scen) => {
      try {
        // ★[2026-12-07] 各回を同じ Lv から始める (xp の持ち越しを止める)。SEED は __dfFtBalPurged の
        //   ガードで初回しか purge しないため、クリアで貯まった localStorage.xp が次の回へ繰り越され Lv が上がっていた。
        //   出発の直前に xp と cleared を既定値へ戻す (localStorage = index 着地が読む / inventory.xp = regenerate が読む)。
        localStorage.setItem('dragonfighters.xp', String(xp));
        localStorage.setItem('dragonfighters.cleared', JSON.stringify(cleared));
        if (typeof inventory !== 'undefined' && inventory) inventory.xp = xp;
        const sc = scenarios.find(s => s.id === scen);
        prepScenario = sc; regeneratePartyMembers(); departToScenario();
        return { ok: true, lvl: (typeof getLevelFromXP === 'function' ? getLevelFromXP(inventory.xp) : null), party: (selection.partyMembers || []).length + 1 };
      } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    }, XP, CLEARED, SCEN);
    if (!kick.ok) console.log('  [' + attempt + '/' + TRIES + '] kick 失敗: ' + kick.err);
    if (reportedLvl == null && kick.lvl != null) reportedLvl = kick.lvl;
    try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function'", { timeout: 60000 }); }
    catch (e) {}
    const t0 = Date.now();
    let last = null, prevHps = null, dmg = 0, maxSprung = 0;
    while ((Date.now() - t0) / 1000 < MAXS) {
      await sleep(1000);
      let t; try { t = await page.evaluate(TICK); } catch (e) { continue; }
      last = t;
      if (prevHps && t.hps.length === prevHps.length) for (let k = 0; k < t.hps.length; k++) dmg += Math.max(0, (prevHps[k] || 0) - (t.hps[k] || 0));
      prevHps = t.hps; maxSprung = Math.max(maxSprung, t.sprung || 0);
      if (t.over || t.cleared) break;
    }
    const el = Math.round((Date.now() - t0) / 1000);
    const outcome = last && last.cleared ? 'clear' : (last && last.over ? 'defeat' : 'timeout');
    outcomes.push(outcome);
    if (last && typeof last.hp === 'number') hps.push(last.hp);
    if (last) fallens.push(last.fallen);
    dmgs.push(dmg); sprungs.push(maxSprung); if (outcome !== 'clear') secsAll.push(el); else secsAll.push(el);
    if (outcome === 'clear') { secs.push(el); reachedBossClear++; }
    console.log('  [' + attempt + '/' + TRIES + '] ' + outcome + '  (Lv' + (last ? last.lvl : '?') + ', HP' + (last ? last.hp : '?')
      + ', ' + el + 's, node=' + (last ? last.node : '?') + ', 倒れ=' + (last ? last.fallen : '?') + '/' + (last ? last.partyN : '?')
      + ', 罠=' + (last ? last.trapsN : '?') + ' 踏んだ=' + maxSprung + ', 受けた傷=' + dmg + ')');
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
    + '  平均の受けた傷=' + avg(dmgs) + '  平均の踏んだ罠=' + avg(sprungs)
    + '  内訳=' + outcomes.join(','));

  try { await browser.close(); } catch (e) {}
  srv.close();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(3); });
