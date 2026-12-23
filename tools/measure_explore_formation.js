#!/usr/bin/env node
/*
 * measure_explore_formation.js — 探索で「仲間がリーダーから何マス離れるか」「狭い通路はどれくらいあるか」を測るだけの道具
 * ════════════════════════════════════════════════════════════════════════════════
 *   設計書: dev-meetings/2026-12-23_realtime-explore-formation.md（探索のリアルタイム移動と隊形）
 *   ⛔ ゲームのコードは変えない。index.html を配るだけで、ページの中では読む・数えるだけ
 *      (heroSlideOneTileExplore などは「呼ばれた回数と時刻」を控えるために包むが、引数も戻り値もそのまま渡す)。
 *
 * ■ 測るもの
 *   (A) 地図の形（静的）: 探索で通ったマップごとに、床のマスを 3 つに分ける
 *        narrow = 1 マス幅（左右とも壁、または上下とも壁）= 隊形を組めず一列になるしかないマス
 *        mid    = 1 マス幅ではないが、まわり 3×3 が全部床ではない（2 列なら組める）
 *        open   = まわり 3×3 が全部床（前・横・後ろに並べる）
 *   (B) 実際に歩いた所（動的）: 主人公が探索で 1 マス進むたび、そのマスが narrow / mid / open のどれか
 *   (C) 仲間の離れ方: 30ms ごとに、生きている仲間それぞれとリーダーのマスの距離（チェビシェフ = 斜めも 1 マス）
 *        並び順（allies の順 = 前衛→中衛→後衛）ごとに、平均・最大・分布（0/1/2/3/4+ マス）
 *   (D) 1 マスの手番: heroSlideOneTileExplore の回数・1 回の長さ（中央値・p90）・
 *        その手番の中で判定パネル（skillCheckActive）か選択の器（choiceDialog）が開いたマスの割合 = 「出来事のマス」
 *   (E) 置き去りの救済: exploreRallyToPlayer / warpLaggingAlliesToPlayer が動いた回数
 *
 * ■ 使い方（検証は前景で 1 本ずつ流す）
 *   node tools/measure_explore_formation.js [--scenario goblin-mine] [--secs 60] [--qs "simulexplore=0"] [--port 9141] [--json out.json] [--headful]
 *
 *   --steps 40 … 1 マスの手番が 40 回になるまで歩かせる (語り・判定の時間に左右されない。上限 5 分)
 *
 * exit 0 = 測れた / 2 = 環境不足 / 3 = 観測を作れなかった（合否は付けない。数字を出すだけ）
 */
'use strict';

const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg  = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1] !== undefined) ? argv[i + 1] : d; };
const flag = (n) => argv.includes('--' + n);
const HEADFUL  = flag('headful');
const PORT     = parseInt(arg('port', '9141'), 10);
const QS       = arg('qs', '');
const SECS     = parseFloat(arg('secs', '60'));
const SCENARIO = arg('scenario', 'goblin-mine');
const JSON_OUT = arg('json', null);
const STEPS    = parseInt(arg('steps', '0'), 10);   // >0 なら、1 マスの手番がこの回数になるまで歩かせる (secs より優先)
const MAX_TOTAL_MS = Math.max(300000, SECS * 4000);
const URL  = 'http://localhost:' + PORT;

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[mf] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[mf] ブラウザが見つかりません'); process.exit(2);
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
        res.setHeader('Cache-Control', 'no-store');
        const fp = path.join(ROOT, u);
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end('404'); return; }
        res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.statusCode = 500; res.end('500'); }
    });
    srv.on('error', reject);
    srv.listen(port, () => resolve(srv));
  });
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ページに入れる記録係（読むだけ・包むだけ）
function installRecorder() {
  const W = window;
  const R = W.__mf = { samples: [], steps: [], maps: {}, rally: 0, warp: 0, t0: performance.now(), on: true, curMap: null, curKey: null, mapSeq: 0, curStep: null };
  const now = () => Math.round(performance.now() - R.t0);
  const wall = (x, y) => { try { return (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) ? true : !!isTileWall(x, y); } catch (e) { return true; } };
  const classify = (x, y) => {
    if (wall(x, y)) return 'wall';
    if ((wall(x - 1, y) && wall(x + 1, y)) || (wall(x, y - 1) && wall(x, y + 1))) return 'narrow';
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (wall(x + dx, y + dy)) return 'mid';
    return 'open';
  };
  const mapName = () => { let k = 'map'; try { k = (typeof MAPDEF !== 'undefined' && MAPDEF && (MAPDEF.id || MAPDEF.name)) || ('W' + MAP_W + 'H' + MAP_H); } catch (e) {} return String(k); };
  const scanMap = () => {
    let mdRef = null; try { mdRef = MAPDEF; } catch (e) {}
    if (mdRef === R.curMap && R.curKey) return R.curKey;
    R.curMap = mdRef; R.mapSeq++;
    const key = R.mapSeq + ':' + mapName();
    const c = { narrow: 0, mid: 0, open: 0 };
    try { for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) { const k = classify(x, y); if (k !== 'wall') c[k]++; } } catch (e) {}
    R.maps[key] = c; R.curKey = key;
    return key;
  };
  const heroTile = () => ({ tx: Math.floor((playerX + 48) / TILE_SIZE), ty: Math.floor((playerY + 58) / TILE_SIZE) });
  const unitTile = (a) => { const s = (a.def && a.def.displaySize) || 96; return { tx: Math.floor((a.x + s / 2) / TILE_SIZE), ty: Math.floor((a.y + s / 2) / TILE_SIZE) }; };
  const exploring = () => { try { return gameStarted && !gameOver && !encounterActive && !encounterRunning; } catch (e) { return false; } };

  // (D) 1 マスの手番を包む（引数・戻り値はそのまま）
  const origStep = W.heroSlideOneTileExplore;
  if (typeof origStep === 'function') {
    W.heroSlideOneTileExplore = function () {
      const rec = { t: now(), dur: null, ev: false, kind: null, map: null };
      try { rec.map = scanMap(); } catch (e) {}
      try { const wp = arguments[0]; if (wp) rec.kind = classify(wp.tx, wp.ty); } catch (e) {}
      R.steps.push(rec);
      R.curStep = rec;
      const p = origStep.apply(this, arguments);
      Promise.resolve(p).then(() => { rec.dur = now() - rec.t; if (R.curStep === rec) R.curStep = null; }, () => { rec.dur = now() - rec.t; });
      return p;
    };
  }
  const origRally = W.exploreRallyToPlayer;
  if (typeof origRally === 'function') W.exploreRallyToPlayer = function () { try { if (!exploreAllyTurnRunning) R.rally++; } catch (e) {} return origRally.apply(this, arguments); };
  const origWarp = W.warpLaggingAlliesToPlayer;
  if (typeof origWarp === 'function') W.warpLaggingAlliesToPlayer = function () { R.warp++; return origWarp.apply(this, arguments); };

  // (C) 30ms ごとの離れ方
  setInterval(() => {
    if (!R.on || !exploring()) return;
    try {
      scanMap();
      const st = R.curStep;
      if (st) {
        let dlg = false; try { const d = document.getElementById('choiceDialog'); dlg = !!(d && d.classList.contains('show')); } catch (e) {}
        if (skillCheckActive || dlg) st.ev = true;
      }
      const h = heroTile();
      const ds = [];
      for (let i = 0; i < allies.length; i++) {
        const a = allies[i];
        if (!a || !a.alive) { ds.push(null); continue; }
        const u = unitTile(a);
        ds.push(Math.max(Math.abs(u.tx - h.tx), Math.abs(u.ty - h.ty)));
      }
      let why = 'idle';
      try {
        if (st || heroSliding) why = 'step';
        else if (exploreAllyTurnRunning || exploreEnemyTurnRunning) why = 'turn';
        else if (skillCheckActive) why = 'check';
        else if ((typeof narrationHold !== 'undefined' && narrationHold) || (typeof dialogPaused !== 'undefined' && dialogPaused)) why = 'narration';
        else if (typeof nodeGateReached !== 'undefined' && nodeGateReached) why = 'gate';
        else if (typeof heroTurnPause !== 'undefined' && heroTurnPause > 0) why = 'pause';
        else if (!heroPath || !heroPath.length) why = 'nopath';
      } catch (e) {}
      R.samples.push([now(), classify(h.tx, h.ty), ds, why, h.tx, h.ty]);
    } catch (e) {}
  }, 30);
}

function summarize(info) {
  const out = { maps: info.maps, steps: {}, spread: [], rally: info.rally, warp: info.warp, samples: info.samples.length };
  // (A) 地図
  const tot = { narrow: 0, mid: 0, open: 0 };
  for (const c of Object.values(info.maps)) for (const k of Object.keys(tot)) tot[k] += c[k];
  out.mapTotal = tot;
  // (B)(D) 手番
  const st = info.steps.filter(s => s.dur != null);
  const durs = st.map(s => s.dur).sort((a, b) => a - b);
  const q = (p) => durs.length ? durs[Math.min(durs.length - 1, Math.floor(p * durs.length))] : null;
  const kinds = { narrow: 0, mid: 0, open: 0, wall: 0 };
  for (const s of st) if (s.kind && kinds[s.kind] != null) kinds[s.kind]++;
  out.steps = { n: st.length, median: q(0.5), p90: q(0.9), max: durs.length ? durs[durs.length - 1] : null,
    eventSteps: st.filter(s => s.ev).length, kinds };
  // (C) 離れ方（並び順ごと）
  const nSlot = info.samples.reduce((m, s) => Math.max(m, s[2].length), 0);
  for (let i = 0; i < nSlot; i++) {
    const v = info.samples.map(s => s[2][i]).filter(x => x != null);
    if (!v.length) continue;
    const hist = [0, 0, 0, 0, 0];
    for (const d of v) hist[Math.min(4, d)]++;
    out.spread.push({ slot: i, n: v.length, mean: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2), max: v.reduce((m, x) => Math.max(m, x), 0),
      pct: hist.map(c => +(100 * c / v.length).toFixed(1)) });
  }
  // 主人公がいたマスの形（30ms ごと = 時間の割合）
  const hk = { narrow: 0, mid: 0, open: 0 };
  for (const s of info.samples) if (hk[s[1]] != null) hk[s[1]]++;
  out.heroTime = hk;
  // 止まっていた理由（30ms ごと）と、歩いている間 (step/turn/pause) だけの離れ方
  const why = {};
  for (const s of info.samples) why[s[3]] = (why[s[3]] || 0) + 1;
  out.why = why;
  out.rawSteps = info.steps.length;
  out.spreadMoving = [];
  const mv = info.samples.filter(s => s[3] === 'step' || s[3] === 'turn' || s[3] === 'pause');
  for (let i = 0; i < nSlot; i++) {
    const v = mv.map(s => s[2][i]).filter(x => x != null);
    if (!v.length) continue;
    const hist = [0, 0, 0, 0, 0];
    for (const d of v) hist[Math.min(4, d)]++;
    out.spreadMoving.push({ slot: i, n: v.length, mean: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2), max: v.reduce((m, x) => Math.max(m, x), 0),
      pct: hist.map(c => +(100 * c / v.length).toFixed(1)) });
  }
  // 主人公が別のマスへ移った回数（手番の数と比べる・30ms ごとの記録から）
  let moves = 0;
  for (let i = 1; i < info.samples.length; i++) if (info.samples[i][4] !== info.samples[i - 1][4] || info.samples[i][5] !== info.samples[i - 1][5]) moves++;
  out.heroTileChanges = moves;
  return out;
}

(async () => {
  const puppeteer = loadPuppeteer();
  const profile = require('./_pptr_profile')('df_formation_');
  console.log('[mf] serving ' + ROOT + ' :' + PORT + '  scenario=' + SCENARIO + (QS ? ('  ?' + QS) : '') + '  secs=' + SECS);
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({
    executablePath: findBrowser(), headless: !HEADFUL, protocolTimeout: 120000,
    args: ['--user-data-dir=' + profile, '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  let res = null, hard = null;
  const pageErrors = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 1 });
    page.on('pageerror', e => pageErrors.push(e.message));
    await page.evaluateOnNewDocument((scn) => {
      try {
        [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
        sessionStorage.setItem('dragonfighters.currentScenario', scn);
        sessionStorage.removeItem('dragonfighters.generatedScenario');
        localStorage.setItem('dragonfighters.prologueSeen', '1');
        localStorage.setItem('dragonfighters.xp', '45000');   // Lv10 → 仲間が満員 (3 人)
      } catch (e) {}
    }, SCENARIO);
    await page.goto(URL + '/index.html?diag=1&intel=0' + (QS ? '&' + QS : ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction("typeof buildNode === 'function' && typeof renderWorld === 'function' && window.__graphRun && document.getElementById('combatLog')", { timeout: 60000 });
    await page.evaluate(() => { try { if (!gameStarted) startGame(); } catch (e) {} });
    const nudge = () => page.evaluate(() => {
      try {
        const d = document.getElementById('choiceDialog');
        const open = !!(d && d.classList.contains('show'));
        if (open) { const b = d.querySelector('.choiceButtons button'); if (b) b.click(); }
        else if ((typeof narrationAwaitingBegin !== 'undefined' && narrationAwaitingBegin) || skillCheckActive || dialogPaused || narrationHold || !gameStarted)
          document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        return { gs: !!gameStarted, n: allies.filter(a => a && a.alive).length, go: !!gameOver };
      } catch (e) { return { err: String(e) }; }
    });
    let st = null;
    for (let i = 0; i < 60; i++) { st = await nudge(); if (st && st.gs) break; await sleep(200); }
    if (!st || !st.gs) throw new Error('ゲームが始まらない: ' + JSON.stringify(st));
    await page.evaluate(installRecorder);
    const t0 = Date.now();
    while (Date.now() - t0 < MAX_TOTAL_MS) {
      await sleep(400);
      const s = await nudge();
      if (s && s.go) break;
      const n = await page.evaluate(() => window.__mf.samples.length);
      if (STEPS > 0) { const k = await page.evaluate(() => window.__mf.steps.length); if (k >= STEPS) break; }
      else if (n * 30 >= SECS * 1000) break;
    }
    const info = await page.evaluate(() => ({ samples: window.__mf.samples, steps: window.__mf.steps, maps: window.__mf.maps,
      rally: window.__mf.rally, warp: window.__mf.warp, nAllies: allies.filter(a => a && a.alive).length,
      allyZones: allies.map(a => a && (a.zone || (a.def && a.def.zone) || null)),
      mode: { simulexplore: (typeof simulExploreMode === 'function') ? simulExploreMode() : null } }));
    res = summarize(info);
    res.nAllies = info.nAllies; res.allyZones = info.allyZones; res.mode = info.mode; res.totalMs = Date.now() - t0;
    await page.close();
  } catch (e) { hard = e.message; console.error('[mf] ⛔ ' + e.message); }
  finally { try { await browser.close(); } catch (e) {} try { srv.close(); } catch (e) {} }
  if (!res) { console.error('[mf] 測定不能: ' + hard); process.exit(3); }

  const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '-';
  const T = res.mapTotal, tf = T.narrow + T.mid + T.open;
  console.log('[mf] mode=' + JSON.stringify(res.mode) + ' 仲間=' + res.nAllies + ' 並び(zone)=' + JSON.stringify(res.allyZones) + ' 探索の記録=' + (res.samples * 30 / 1000).toFixed(1) + 's 計測=' + (res.totalMs / 1000).toFixed(1) + 's');
  console.log('(A) 地図の床 ' + tf + ' マス: 1マス幅=' + pct(T.narrow, tf) + '  2列なら組める=' + pct(T.mid, tf) + '  3×3 開けた=' + pct(T.open, tf) + '  (マップ ' + Object.keys(res.maps).length + ' 枚)');
  for (const [k, c] of Object.entries(res.maps)) { const f = c.narrow + c.mid + c.open; console.log('     ' + k + ': 床 ' + f + ' / 1マス幅 ' + pct(c.narrow, f) + ' / 2列 ' + pct(c.mid, f) + ' / 開けた ' + pct(c.open, f)); }
  const H = res.heroTime, hf = H.narrow + H.mid + H.open;
  console.log('(B) 主人公がいた時間: 1マス幅=' + pct(H.narrow, hf) + '  2列=' + pct(H.mid, hf) + '  開けた=' + pct(H.open, hf));
  const S = res.steps, sk = S.kinds, sf = sk.narrow + sk.mid + sk.open;
  console.log('    1 マスの行き先: 1マス幅=' + pct(sk.narrow, sf) + '  2列=' + pct(sk.mid, sf) + '  開けた=' + pct(sk.open, sf));
  console.log('(C) 仲間とリーダーのマスの距離（並び順・チェビシェフ）  分布は 0/1/2/3/4+ マス');
  for (const s of res.spread) console.log('     仲間' + (s.slot + 1) + ': 平均 ' + s.mean + ' / 最大 ' + s.max + ' / ' + s.pct.map(p => p + '%').join(' '));
  console.log('     （歩いている間だけ = 手番の中・手番のあとの休止）');
  for (const s of res.spreadMoving) console.log('     仲間' + (s.slot + 1) + ': 平均 ' + s.mean + ' / 最大 ' + s.max + ' / ' + s.pct.map(p => p + '%').join(' '));
  console.log('    探索の時間の内訳 (30ms ごと): ' + Object.entries(res.why).map(([k, v]) => k + '=' + pct(v, res.samples)).join(' '));
  console.log('      step=1マスの手番の中 / turn=仲間・敵の番 / pause=手番のあとの休止 / check=判定パネル / narration=語り・会話 / gate=出口の選択待ち / nopath,idle=行き先なし');
  console.log('(D) 1 マスの手番 ' + S.n + ' 回 (呼ばれた ' + res.rawSteps + ' 回・主人公のマスが替わった ' + res.heroTileChanges + ' 回): 中央値 ' + S.median + 'ms / p90 ' + S.p90 + 'ms / 最大 ' + S.max + 'ms / 出来事のマス ' + S.eventSteps + ' 回 (' + pct(S.eventSteps, S.n) + ')');
  console.log('(E) 置き去りの救済: 呼び寄せ ' + res.rally + ' 回 / ワープ ' + res.warp + ' 回' + (pageErrors.length ? '  pageerror=' + pageErrors.length : ''));
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(res, null, 1));
  process.exit(0);
})();
