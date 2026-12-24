#!/usr/bin/env node
/*
 * measure_frame_drop.js — 探索で歩いている間のコマ落ちを測る（測るだけ・ゲームのコードは変えない）
 * ════════════════════════════════════════════════════════════════════════════════
 *   設計書 dev-meetings/2026-12-23_realtime-explore-formation.md §6 の 2 回目にあわせて追加（2026-12-24）。
 *   依頼: 「コマ落ちが起きているかを測る。描画を軽くする直しが要ると分かったら、直す前に案を出す」。
 *
 * ■ 何を測るか
 *   廃坑（goblin-mine・仲間 3 人）を heroAI を止めずに素の速度で歩かせ、探索で歩いているあいだ（戦闘・暗転・判定パネルの間を除く）の
 *   requestAnimationFrame のコマの間隔を控える。
 *     - コマの間隔: 中央値・95 パーセンタイル・最大・33ms を超えたコマの割合・1 秒あたりのコマ数
 *     - 重い所の見当: renderWorld・updatePositions の 1 回の所要時間（中央値・p95・最大）と 1 コマあたりの回数、
 *       1 コマの中でこの 2 つにかかった時間の合計（p95）、50ms を超えた長い処理（longtask）の数
 *   腕: ON（既定）/ ?glideexplore=0 / ?visexplore=0 × CPU 1 倍 / 4 倍遅く（CDP の Emulation.setCPUThrottlingRate・iPhone の代わりの目安）
 *
 * ■ 限界
 *   ヘッドレスの Chrome（画面に出さない）なので、ペイントと合成の重さは実機と違う。
 *   数字は「同じ条件での腕どうしの比べ」と「スクリプトの重さの見当」として読む。iPhone の実機の重さは目で確かめてもらう。
 *
 * ■ 使い方
 *   node tools/measure_frame_drop.js                         （6 腕すべて・各 20 秒）
 *   node tools/measure_frame_drop.js --arms on,glide0 --cpu 4 --secs 30
 *   腕の名前: on / glide0（?glideexplore=0）/ vis0（?visexplore=0）。mc0（?mapcache=0・案A の下描きなし）。--cpu は 1,4 のように並べてよい。
 * exit 0=測れた / 2=環境不足 / 3=測れなかった腕がある
 */
'use strict';

const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg  = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1] !== undefined) ? argv[i + 1] : d; };
const PORT = parseInt(arg('port', '9137'), 10);
const URL  = 'http://localhost:' + PORT;
const SECS = parseFloat(arg('secs', '20'));
const ARMS = arg('arms', 'on,glide0,vis0').split(',').map(s => s.trim()).filter(Boolean);
const CPUS = arg('cpu', '1,4').split(',').map(s => parseFloat(s)).filter(x => x >= 1);
const OUT  = arg('out', 'C:/Users/PC_User/AppData/Local/df-duet/logs/20261224-glideexplore/frame_drop.json');
const MAX_TOTAL_MS = 150000;
const ARM_QS = { on: '', glide0: 'glideexplore=0', vis0: 'visexplore=0', mc0: 'mapcache=0' };   // mc0 = 案A の下描きを使わない (2026-12-24)

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[fd] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[fd] ブラウザが見つかりません'); process.exit(2);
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

// ページに入れる記録係: rAF のコマの間隔と、renderWorld / updatePositions の所要時間を控える（探索で歩いている間だけ）。
function installFrameRecorder() {
  const W = window;
  const R = W.__fd = { frames: [], calls: { renderWorld: [], updatePositions: [], computeVisibleTiles: [], renderMap: [], renderLighting: [], tickIdleChatter: [] }, longtasks: 0, longMs: [], on: true, walking: false, lastMoveT: null,
                       cur: { rw: 0, up: 0, nrw: 0, nup: 0, x: 0, nx: 0 } };
  const wrap = (name, key) => {
    const orig = W[name];
    if (typeof orig !== 'function') return;
    W[name] = function () {
      const t = performance.now();
      try { return orig.apply(this, arguments); }
      finally {
        const d = performance.now() - t;
        if (R.on && R.walking) { R.calls[name].push(d); }
        R.cur[key] += d; R.cur['n' + key]++;
      }
    };
  };
  wrap('renderWorld', 'rw');
  wrap('updatePositions', 'up');
  // 重い所の内訳 (renderWorld の中身・見た目の位置の差し替えの前に回すもの)
  for (const n of ['computeVisibleTiles', 'renderMap', 'renderLighting', 'tickIdleChatter']) wrap(n, 'x');
  try {
    new PerformanceObserver((list) => { for (const e of list.getEntries()) { if (R.on && R.walking) { R.longtasks++; R.longMs.push(e.duration); } } }).observe({ entryTypes: ['longtask'] });
  } catch (e) {}
  let last = null, lastPx = null;
  function tick(ts) {
    let explore = false, moving = false;
    try {
      explore = !!(gameStarted && !gameOver && !encounterActive && !encounterRunning && !skillCheckActive && !dialogPaused && !narrationHold
                   && !(typeof nodeBusy !== 'undefined' && nodeBusy));
      let v = null;
      try { v = (typeof W.__exploreVisualPos === 'function') ? W.__exploreVisualPos() : null; } catch (e) {}
      const px = v ? v.px : playerX, py = v ? v.py : playerY;
      if (lastPx) moving = Math.hypot(px - lastPx[0], py - lastPx[1]) > 0.05;
      lastPx = [px, py];
    } catch (e) {}
    // 歩いている = 主人公の見た目が直近 300ms のうちに動いた（1 マスごとの短い止まりも「歩いている間」に含める）
    if (moving) R.lastMoveT = ts;
    const walking = explore && R.lastMoveT != null && (ts - R.lastMoveT) < 300;
    if (last != null && R.on && walking && R.walking) R.frames.push([ts - last, R.cur.rw + R.cur.up, R.cur.nrw, R.cur.nup]);
    R.walking = walking;
    R.cur = { rw: 0, up: 0, nrw: 0, nup: 0, x: 0, nx: 0 };
    last = ts;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function pct(a, p) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; }
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);
function summarize(d) {
  const iv = d.frames.map(f => f[0]);
  const work = d.frames.map(f => f[1]);
  const total = iv.reduce((s, x) => s + x, 0);
  const over33 = iv.filter(x => x > 33.4).length;
  const call = (a) => ({ n: a.length, med: r2(pct(a, 0.5)), p95: r2(pct(a, 0.95)), max: r2(a.length ? Math.max(...a) : null) });
  const perFrame = (k) => d.frames.length ? r2(d.frames.reduce((s, f) => s + f[k], 0) / d.frames.length) : null;
  return {
    frames: iv.length, walkSec: r2(total / 1000),
    interval: { med: r2(pct(iv, 0.5)), p95: r2(pct(iv, 0.95)), max: r2(iv.length ? Math.max(...iv) : null) },
    over33pct: iv.length ? r2(100 * over33 / iv.length) : null,
    fps: total > 0 ? r2(iv.length / (total / 1000)) : null,
    renderWorld: call(d.calls.renderWorld), updatePositions: call(d.calls.updatePositions),
    parts: Object.fromEntries(['computeVisibleTiles', 'renderMap', 'renderLighting', 'tickIdleChatter'].map(n => [n, Object.assign(call(d.calls[n]), { perFrame: d.frames.length ? r2(d.calls[n].length / d.frames.length) : null, sumPerSec: total > 0 ? r2(d.calls[n].reduce((a, b) => a + b, 0) / (total / 1000)) : null })])),
    renderWorldPerFrame: perFrame(2), updatePositionsPerFrame: perFrame(3),
    workPerFrame: { med: r2(pct(work, 0.5)), p95: r2(pct(work, 0.95)), max: r2(work.length ? Math.max(...work) : null) },
    longtasks: d.longtasks, longtaskMax: r2(d.longMs.length ? Math.max(...d.longMs) : null),
  };
}

async function runArm(browser, armName, cpu) {
  const qs = ARM_QS[armName];
  if (qs == null) throw new Error('腕の名前が違う: ' + armName);
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.evaluateOnNewDocument(() => {
    try {
      [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '45000');   // Lv10 → 仲間が満員 (3 人)
    } catch (e) {}
  });
  try {
    await page.goto(URL + '/index.html?diag=1&intel=0' + (qs ? '&' + qs : ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction("typeof buildNode === 'function' && typeof renderWorld === 'function' && window.__graphRun && document.getElementById('combatLog')", { timeout: 60000 });
    await page.evaluate(() => { try { if (!gameStarted) startGame(); } catch (e) {} });
    const nudge = () => page.evaluate(() => {
      try {
        const d = document.getElementById('choiceDialog');
        const open = !!(d && d.classList.contains('show'));
        if (open) { const b = d.querySelector('.choiceButtons button'); if (b) b.click(); }
        else if ((typeof narrationAwaitingBegin !== 'undefined' && narrationAwaitingBegin) || skillCheckActive || dialogPaused || narrationHold || !gameStarted)
          document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        return { gs: !!gameStarted, n: allies.filter(a => a && a.alive).length };
      } catch (e) { return { err: String(e) }; }
    });
    let st = null;
    for (let i = 0; i < 60; i++) { st = await nudge(); if (st && st.gs) break; await sleep(200); }
    if (!st || !st.gs) throw new Error('ゲームが始まらない: ' + JSON.stringify(st));
    const cdp = await page.target().createCDPSession();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await page.evaluate(installFrameRecorder);
    const t0 = Date.now();
    let walkMs = 0;
    while (Date.now() - t0 < MAX_TOTAL_MS) {
      await sleep(500);
      await nudge();
      walkMs = await page.evaluate(() => window.__fd.frames.reduce((s, f) => s + f[0], 0));
      if (walkMs >= SECS * 1000) break;
    }
    const data = await page.evaluate(() => { window.__fd.on = false; return window.__fd; });
    const mode = await page.evaluate(() => ({ glide: (typeof glideExploreMode === 'function') ? glideExploreMode() : null, vis: (typeof visExploreMode === 'function') ? visExploreMode() : null, allies: allies.filter(a => a && a.alive).length }));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const s = summarize(data);
    s.arm = armName; s.cpu = cpu; s.mode = mode; s.totalSec = r2((Date.now() - t0) / 1000); s.pageErrors = errs.length;
    return s;
  } finally { await page.close(); }
}

(async () => {
  const puppeteer = loadPuppeteer();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true, args: ['--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const results = [];
  let bad = 0;
  try {
    for (const cpu of CPUS) for (const a of ARMS) {
      process.stdout.write('[fd] ' + a + ' cpu×' + cpu + ' … ');
      try {
        const s = await runArm(browser, a, cpu);
        results.push(s);
        console.log('コマ ' + s.frames + ' (' + s.walkSec + 's) 間隔 中央値 ' + s.interval.med + ' / p95 ' + s.interval.p95 + ' / 最大 ' + s.interval.max + 'ms・33ms 超 ' + s.over33pct + '%・' + s.fps + 'fps'
          + ' | renderWorld 中央値 ' + s.renderWorld.med + ' / p95 ' + s.renderWorld.p95 + 'ms ×' + s.renderWorldPerFrame + '/コマ・updatePositions 中央値 ' + s.updatePositions.med + ' / p95 ' + s.updatePositions.p95 + 'ms ×' + s.updatePositionsPerFrame + '/コマ'
          + ' | 1コマの計 p95 ' + s.workPerFrame.p95 + 'ms・longtask ' + s.longtasks
          + ' | 内訳 ' + Object.entries(s.parts).map(([k, v]) => k + ' 中央値 ' + v.med + '/p95 ' + v.p95 + 'ms ×' + v.perFrame + '/コマ 計' + v.sumPerSec + 'ms/秒').join('・') + (s.pageErrors ? ' pageerror=' + s.pageErrors : '') + ' mode=' + JSON.stringify(s.mode));
      } catch (e) { bad++; console.log('測れない: ' + e.message); }
    }
  } finally { try { await browser.close(); } catch (e) {} srv.close(); }
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(results, null, 1)); console.log('[fd] 記録: ' + OUT); } catch (e) {}
  process.exit(bad ? 3 : 0);
})();
