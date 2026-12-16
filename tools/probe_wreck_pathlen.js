#!/usr/bin/env node
/*
 * probe_wreck_pathlen.js — 近海の難破船 (sea-wreck) の「入場から各敵・出口 (n0) / ボス (n1)
 * までの歩く距離 (経路長)」をゲーム本体の aStar で測る。MASK を描き直す前後で走らせて
 * **経路長が短くなっていないこと** (会議 dev-meetings/2026-12-04_sea-wreck-map-rebuild.md 決定3) を確かめる。
 *
 *   - 経路長 = aStar(start, goal).length (= 歩くタイル数。start は含まず goal を含む)。
 *   - n0: start (18,13) → 敵 5 スロット + 出口ゲート (39,13)。
 *   - n1: enterNode('n1','right') で遷移 → start (18,13) → 敵 3 スロット + ボス (35,13)。
 *   ⭐ aStar / isTileWall は本体の実関数をそのまま呼ぶ (自前 BFS を書かない = mask-authoring.md の戒め)。
 *
 * 使い方: node tools/probe_wreck_pathlen.js [--tag before|after] [--port 10771] [--headful]
 *   → tools/_wreck_pathlen_<tag>.json に {node,label,from,to,len} の配列を書き、PASS/FAIL を出す。
 *     --tag after のとき tools/_wreck_pathlen_before.json が在れば自動で前後比較する。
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
const PORT = parseInt(arg('port', '10771'), 10);
const TAG = arg('tag', 'now');

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[drv] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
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
const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? '  PASS' : '  FAIL') + ' ' + name + (detail ? '  — ' + detail : ''));
}
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfWreckPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfWreckPurged', '1');
  } catch (e) {}
}

// 測る対象 (global タイル座標。buildSeaWreckRun と同値)。
const START = [18, 13];
const N0_GOALS = [
  { label: 'n0 敵 sahuagin (21,9)', to: [21, 9] },
  { label: 'n0 敵 sahuagin (22,9)', to: [22, 9] },
  { label: 'n0 敵 plagueFrog (22,10)', to: [22, 10] },
  { label: 'n0 敵 sahuagin (36,13)', to: [36, 13] },
  { label: 'n0 敵 plagueFrog (37,14)', to: [37, 14] },
  // 出口ゲート (39,13) は外周 sealRing 上の遷移トリガーで aStar 直接到達先にならない (= 壁扱い)。
  // 歩いて到達する手前のタイル = ゲートの 1 つ内側 (38,13) = 絵ローカル (22,7) で「出口までの距離」を測る。
  { label: 'n0 出口の手前 (38,13)=ゲート内側', to: [38, 13] },
];
const N1_GOALS = [
  { label: 'n1 敵 sahuagin (32,13)', to: [32, 13] },
  { label: 'n1 敵 plagueFrog (33,11)', to: [33, 11] },
  { label: 'n1 敵 plagueFrog (33,15)', to: [33, 15] },
  { label: 'n1 ボス sahuaginChieftain (35,13)', to: [35, 13] },
];

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[drv] serving ' + ROOT + '  :' + PORT + '  tag=' + TAG);

  const profile = makeProfile('df_wreckpath_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, { cleared: ['goblin-mine', 'bandits-forest', 'lizard-swamp'], xp: 12000 });
  /* ★[2026-12-17 項目1] 難破船は廃坑縮尺の 2 大部屋 (a0big/a1big) が既定になった。この道具は旧 2 枚 (n0big/n1big) の
   *   座標で経路長を測るので ?wreckmap=0 を強制して旧の腕で緑のままにする。宿 (tavern) → departToScenario の遷移では
   *   URL のスイッチが index へ渡らないため、document-start で URL に wreckmap=0 を差し込む (WRECK_MAP_OFF が読む前)。 */
  await page.evaluateOnNewDocument(() => {
    try { const u = new URL(location.href); if (!u.searchParams.has('wreckmap')) { u.searchParams.set('wreckmap', '0'); history.replaceState(null, '', u.pathname + u.search + u.hash); } } catch (e) {}
  });

  const rows = [];
  try {
    // autoplay無し = 探索で勝手に歩いて座標が動くのを避ける (測るのは静止状態の経路長)。
    await page.goto('http://localhost:' + PORT + '/tavern.html?dev=1&forcequest=sea-wreck&recruittalk=0',
      { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);
    await page.evaluate(() => { const sc = scenarios.find(s => s.id === 'sea-wreck'); prepScenario = sc; regeneratePartyMembers(); departToScenario(); });
    await page.waitForFunction("typeof mapData !== 'undefined' && typeof aStar === 'function' && typeof RUN !== 'undefined' && RUN && RUN.byId && RUN.byId.n0", { timeout: 60000 });
    await sleep(1200);

    // ── n0 で測る ──
    const n0 = await page.evaluate((START, GOALS) => {
      const out = { node: (typeof currentNodeId !== 'undefined' ? currentNodeId : null), rows: [] };
      for (const g of GOALS) {
        const p = aStar(START[0], START[1], g.to[0], g.to[1]);
        out.rows.push({ node: 'n0', label: g.label, from: START, to: g.to, len: (p === null ? null : p.length) });
      }
      return out;
    }, START, N0_GOALS);
    console.log('  現在ノード=' + n0.node);
    n0.rows.forEach(r => { rows.push(r); console.log('    ' + r.label + '  len=' + r.len); });

    // ── n1 へ遷移して測る ──
    await page.evaluate(async () => { await enterNode('n1', 'right'); });
    await page.waitForFunction("typeof currentNodeId !== 'undefined' && currentNodeId === 'n1'", { timeout: 30000 });
    await sleep(900);
    const n1 = await page.evaluate((START, GOALS) => {
      const out = { node: (typeof currentNodeId !== 'undefined' ? currentNodeId : null), rows: [] };
      for (const g of GOALS) {
        const p = aStar(START[0], START[1], g.to[0], g.to[1]);
        out.rows.push({ node: 'n1', label: g.label, from: START, to: g.to, len: (p === null ? null : p.length) });
      }
      return out;
    }, START, N1_GOALS);
    console.log('  現在ノード=' + n1.node);
    n1.rows.forEach(r => { rows.push(r); console.log('    ' + r.label + '  len=' + r.len); });

    // 全ゴールが到達可能 (len が数値) であること = 連結の担保。
    const unreachable = rows.filter(r => r.len === null || r.len === undefined);
    check('(A) 全ゴール (敵・出口・ボス) が入場から到達可能', unreachable.length === 0,
      unreachable.length ? unreachable.map(r => r.label).join(' / ') : 'all reachable');
    check('(B) 現在ノードが n1 (遷移成功)', n1.node === 'n1', 'node=' + n1.node);
    check('(Z) pageerror 0', pageerr.length === 0, pageerr.length ? JSON.stringify(pageerr) : 'none');
  } catch (e) {
    check('(FATAL) 例外なく通し', false, String((e && e.message) || e));
  } finally {
    await browser.close(); srv.close();
  }

  // 結果を保存。
  const outPath = path.join(ROOT, 'tools', '_wreck_pathlen_' + TAG + '.json');
  try { fs.writeFileSync(outPath, JSON.stringify(rows, null, 2)); console.log('\n  経路長を保存: ' + outPath); } catch (e) {}

  // after のとき before と比較。
  if (TAG === 'after') {
    const beforePath = path.join(ROOT, 'tools', '_wreck_pathlen_before.json');
    if (fs.existsSync(beforePath)) {
      let before = [];
      try { before = JSON.parse(fs.readFileSync(beforePath, 'utf8')); } catch (e) {}
      const bmap = new Map(before.map(r => [r.label, r.len]));
      console.log('\n  前後比較 (len: before → after):');
      let shortened = [];
      for (const r of rows) {
        const b = bmap.has(r.label) ? bmap.get(r.label) : null;
        const mark = (b != null && r.len != null && r.len < b) ? '  ⚠ 短くなった' : '';
        console.log('    ' + r.label + '  ' + b + ' → ' + r.len + mark);
        if (b != null && r.len != null && r.len < b) shortened.push(r.label);
      }
      check('(C) どの経路も before より短くなっていない', shortened.length === 0,
        shortened.length ? shortened.join(' / ') : 'none shortened');
    } else {
      console.log('\n  (before の記録が無いので前後比較はスキップ)');
    }
  }

  const pass = results.filter(r => r.ok).length, total = results.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)));
  process.exit(pass === total ? 0 : 1);
})();
