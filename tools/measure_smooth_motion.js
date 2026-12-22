#!/usr/bin/env node
/*
 * measure_smooth_motion.js — 「動きの角ばり」を数字で測る計測スクリプト（ゲーム本体は触らない）
 * ════════════════════════════════════════════════════════════════════════════════
 *   目的（2026-12-22 坂田さんの会議「全体的に滑らかに動かしたい」の下調べ）:
 *     本番 index.html を実 Chrome（puppeteer-core）・http 配信で開き、
 *       A) 探索フェーズで主人公を**素の速度**（?autoplay 無し）で自動歩行させ、
 *          主人公と仲間1人のワールド座標を 1 フレームごとに記録する。
 *       B) 戦闘移動のプリミティブ allyAdvanceTowardPoint を**素の timing**で直接駆動し、
 *          仲間 1 人のワールド座標を 1 フレームごとに記録する。
 *     そこから「速さが 0 になる瞬間（1 マスごとの止まり）」「直角に曲がる所」を数える。
 *     最後にブラウザ内の canvas へ速度カーブ＋軌跡を描き、PNG で logs に保存する。
 *
 *   ⚠ これは**計測専用**。ゲームの振る舞いは一切変えない（verify_simul_explore.js の
 *      起動レシピを流用）。本体ファイルへは書かない。
 *
 *   使い方:  node tools/measure_smooth_motion.js [--headful] [--port 9131]
 *   exit 0=計測できた / 2=環境不足（puppeteer/ブラウザ無し）/ 3=計測を作れなかった
 */
'use strict';

const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg  = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : d; };
const flag = (n) => argv.includes('--' + n);
const HEADFUL = flag('headful');
const PORT = parseInt(arg('port', '9131'), 10);
const URL  = 'http://localhost:' + PORT;
const OUTDIR = 'C:/Users/PC_User/AppData/Local/df-duet/logs/20261222-150253';

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  try { return require('/tmp/df_pptr/node_modules/puppeteer-core'); } catch (e) {}
  console.error('[measure] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[measure] ブラウザが見つかりません'); process.exit(2);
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

async function newPage(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('  PAGEERROR ' + e.message));
  await page.evaluateOnNewDocument(() => {
    try {
      [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '45000');   // Lv10 → 仲間 3 人
    } catch (e) {}
  });
  return page;
}

async function boot(browser, qs) {
  const page = await newPage(browser);
  await page.goto(URL + '/index.html?diag=1&intel=0' + (qs ? '&' + qs : ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction("typeof buildNode === 'function' && typeof isTileWall === 'function' && document.getElementById('combatLog')", { timeout: 60000 });
  await page.evaluate(() => { try { if (typeof gameStarted === 'undefined' || !gameStarted) startGame(); } catch (e) {} });
  for (let i = 0; i < 120; i++) {
    const gs = await page.evaluate(() => {
      try {
        const g = (typeof gameStarted !== 'undefined') ? gameStarted : false;
        const d = document.getElementById('choiceDialog');
        const open = !!(d && d.classList.contains('show'));
        if (!g) { if (open) { const b = d.querySelector('.choiceButtons button'); if (b) b.click(); } else document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }
        return g;
      } catch (e) { return false; }
    });
    if (gs) break;
    await sleep(180);
  }
  return page;
}

// ── A) 探索：探索スライドの本番プリミティブ heroSlideOneTileExplore を**素の timing**で
//        L 字パス（右→下）に沿って駆動し、主人公＋仲間1人のワールド座標をフレーム記録する。
//   なぜ自動歩行を直に測らないか: headless では開幕 DM ナレ/バックライン整列待ちで前進が
//   止まり素の自動歩行が進まない。heroSlideOneTileExplore は自動歩行が 1 タイルごとに呼ぶ
//   まさにその関数なので、アニメの性質（タイルごとの ease + 停止 + 仲間追従）は本番と同一。
//   L 字にするのは 4 方向パスの「直角の折れ」を 1 回必ず通すため。
async function sampleExplore(page) {
  // 自分で駆動するため、フレーム駆動の自動歩行/敵接近を止める
  await page.evaluate(() => { try { window.heroAI = function () {}; window.moveEnemies = function () {}; } catch (e) {} });
  return page.evaluate(async () => {
    const T = TILE_SIZE;
    const best = MAPDEF.rooms.reduce((b, r) => { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a, r } : b; }, null);
    const rc = best.r.rect;   // [r0,c0,r1,c1]
    const occ = new Set();
    if (typeof enemies !== 'undefined') for (const e of enemies) if (e && e.alive) occ.add(Math.floor((e.x + e.def.displaySize / 2) / T) + ',' + Math.floor((e.y + e.def.displaySize / 2) / T));
    const free = (tx, ty) => !isTileWall(tx, ty) && !occ.has(tx + ',' + ty);
    // 部屋内で、右へ 6・下へ 4 の L 字が全部床になる起点を探す
    let start = null, goal = null;
    for (let ty = rc[0]; ty <= rc[2] - 4 && !start; ty++) {
      for (let tx = rc[1]; tx <= rc[3] - 6; tx++) {
        let ok = true;
        for (let k = 0; k <= 6 && ok; k++) if (!free(tx + k, ty)) ok = false;            // 右の腕
        for (let k = 0; k <= 4 && ok; k++) if (!free(tx + 6, ty + k)) ok = false;         // 下の腕
        if (ok) { start = { tx, ty }; goal = { tx: tx + 6, ty: ty + 4 }; break; }
      }
    }
    if (!start) return { err: 'L 字パスの置き場が無い' };
    const path = aStar(start.tx, start.ty, goal.tx, goal.ty, null);   // 4 方向パス（必ず直角に折れる）
    if (!path || !path.length) return { err: 'aStar 失敗' };

    // 開幕のスライド/ダイアログで固まった状態を解除し、移動アニメだけを隔離する。
    //   （skill-check / 罠 / ナレ待ちは探索ターンの副作用で、移動アニメ本体ではない。
    //     headless では誰も閉じないので待ちが固まる → stub して外す。仲間追従 exploreAllyTurn は残す。）
    try { heroSliding = false; encounterActive = false; } catch (e) {}
    window.waitSkillCheckIdle = () => Promise.resolve();
    window.runRoomSearchCheck = () => {};
    window.runTrapDisarmCheck = () => {};
    window.checkTrapTrigger = () => {};

    // 主人公を起点へ、仲間は 1 タイル後ろへ縦に並べる
    playerX = start.tx * T + SNAP_X_OFFSET; playerY = start.ty * T + SNAP_Y_OFFSET;
    const al = allies.filter(a => a && a.alive);
    for (let i = 0; i < al.length; i++) { const a = al[i]; a.x = (start.tx - 1 - i) * T + T / 2 - a.def.displaySize / 2; a.y = start.ty * T + T / 2 - a.def.displaySize / 2; }

    const out = [];
    const t0 = performance.now();
    let running = true;
    function tick(now) {
      const t = now - t0;
      try {
        const a0 = allies.filter(a => a && a.alive)[0];
        out.push({ t, px: playerX, py: playerY, ax: a0 ? a0.x : null, ay: a0 ? a0.y : null,
          camx: (typeof camX !== 'undefined') ? camX : null, camy: (typeof camY !== 'undefined') ? camY : null });
      } catch (e) {}
      if (running) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    let oldTile = { tx: start.tx, ty: start.ty };
    for (const wp of path) {
      try { await heroSlideOneTileExplore(wp, oldTile); } catch (e) {}
      oldTile = { tx: wp.tx, ty: wp.ty };
    }
    await new Promise(r => setTimeout(r, 300));
    running = false;
    return { samples: out, pathLen: path.length };
  });
}

// ── B) 戦闘移動：allyAdvanceTowardPoint を素の timing で 6 タイル直接駆動し、仲間のワールド座標を記録 ──
//   戦闘の 1 手番は base 1 タイルだが、per-tile のスライド（380ms ease ＋ 120ms 停止）は同一。
//   連続タイルの「速さの脈動」を測るため steps=6 を明示して 1 本の直線走行を作る（timing は本番と同じ）。
async function sampleCombatMove(page, durMs) {
  // 開いている水平レーンを 1 本選び、仲間をその左端へ置き、右へ 6 タイル進ませる
  const setup = await page.evaluate(() => {
    try {
      const T = TILE_SIZE;
      if (typeof MAPDEF === 'undefined' || !MAPDEF || !MAPDEF.rooms) return { err: 'no MAPDEF' };
      const best = MAPDEF.rooms.reduce((b, r) => { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a, r } : b; }, null);
      const rc = best.r.rect;
      const occ = new Set();
      if (typeof enemies !== 'undefined') for (const e of enemies) if (e && e.alive) occ.add(Math.floor((e.x + e.def.displaySize / 2) / T) + ',' + Math.floor((e.y + e.def.displaySize / 2) / T));
      let lane = null;
      for (let ty = rc[0]; ty <= rc[2]; ty++) {
        let run = 0, start = 0;
        for (let tx = rc[1]; tx <= rc[3]; tx++) {
          const free = !isTileWall(tx, ty) && !occ.has(tx + ',' + ty);
          if (free) { if (run === 0) start = tx; run++; if (!lane || run > lane.len) lane = { ty, x0: start, len: run }; } else run = 0;
        }
      }
      if (!lane || lane.len < 8) return { err: 'lane too short', len: lane ? lane.len : 0 };
      const a0 = allies.filter(a => a && a.alive)[0];
      if (!a0) return { err: 'no ally' };
      a0.x = lane.x0 * T + T / 2 - a0.def.displaySize / 2;
      a0.y = lane.ty * T + T / 2 - a0.def.displaySize / 2;
      // ほかの仲間・主人公をどかして経路を塞がせない
      for (const a of allies.filter(a => a && a.alive).slice(1)) { a.x = -9999; a.y = -9999; }
      window.__mv = { x0: lane.x0, ty: lane.ty, targetWX: (lane.x0 + 7) * T + T / 2, targetWY: lane.ty * T + T / 2 };
      return { ok: true, lane };
    } catch (e) { return { err: String((e && e.message) || e) }; }
  });
  if (setup.err) return { err: setup.err };

  // サンプラ（rAF）を回しつつ allyAdvanceTowardPoint を 6 タイル駆動
  const samples = await page.evaluate(async (durMs) => {
    const out = [];
    const t0 = performance.now();
    let running = true;
    function tick(now) {
      const t = now - t0;
      try {
        const a0 = allies.filter(a => a && a.alive)[0];
        out.push({ t, ax: a0 ? a0.x : null, ay: a0 ? a0.y : null });
      } catch (e) {}
      if (running && t < durMs) requestAnimationFrame(tick); else running = false;
    }
    requestAnimationFrame(tick);
    try {
      const a0 = allies.filter(a => a && a.alive)[0];
      // silent:true でログ/ロール表示を抑制、steps=6 で 6 タイル連続（timing は本番と同一）
      await allyAdvanceTowardPoint(a0, window.__mv.targetWX, window.__mv.targetWY, { steps: 6, silent: true });
    } catch (e) {}
    await new Promise(r => setTimeout(r, 400));
    running = false;
    return out;
  }, durMs);
  return { samples, lane: setup.lane };
}

// ── 数値解析：速さ（px/ms）系列を作り、ゼロ付近の谷と直角ターンを数える ──
//   頑健化: ①1 フレームで 1 タイル超（>60px）動いたらワープ/場面転換とみなし除外（アニメではない）
//           ②速さは 4 フレームの移動平均で均す（rAF のゆらぎ・単発スパイクを消す）
//           ③vmax は 95 パーセンタイル（単発スパイクに引っ張られない）
const TELEPORT_PX = 60;   // TILE_SIZE(48) を超える単フレーム移動＝ワープ扱い
function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))];
}
function analyze(samples, key) {
  const kx = key + 'x', ky = key + 'y';
  const raw = [];          // {t, v, vx, vy} 生の per-frame 速さ
  let teleports = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    if (a[kx] == null || b[kx] == null) { raw.push({ t: b.t, v: 0, vx: 0, vy: 0 }); continue; }
    const dt = Math.max(4, b.t - a.t);           // rAF 下限を 4ms に（1ms クランプ由来の偽スパイク抑制）
    const dx = b[kx] - a[kx], dy = b[ky] - a[ky];
    const disp = Math.hypot(dx, dy);
    if (disp > TELEPORT_PX) { teleports++; raw.push({ t: b.t, v: 0, vx: 0, vy: 0 }); continue; }
    raw.push({ t: b.t, v: disp / dt, vx: dx / dt, vy: dy / dt });
  }
  // 4 フレーム移動平均（速さ・成分）
  const W = 2;
  const sp = raw.map((s, i) => {
    let sv = 0, svx = 0, svy = 0, n = 0;
    for (let j = i - W; j <= i + W; j++) if (raw[j]) { sv += raw[j].v; svx += raw[j].vx; svy += raw[j].vy; n++; }
    return { t: s.t, v: n ? sv / n : 0, vx: n ? svx / n : 0, vy: n ? svy / n : 0 };
  });
  const vmax = percentile(sp.map(s => s.v), 0.95) || 1;
  const movingThresh = vmax * 0.15;
  const moving = sp.filter(s => s.v > movingThresh);
  // 谷検出：動いていた速さが谷（< 30% vmax）まで落ち込み、その前後に山（> 60% vmax）がある箇所＝タイル境界
  let valleys = 0; let inPeak = false;
  for (let i = 0; i < sp.length; i++) {
    const v = sp[i].v;
    if (v > vmax * 0.6) { inPeak = true; }
    else if (v < vmax * 0.30 && inPeak) {
      // 谷に落ちた。次に再び山へ戻れば 1 回の「止まり」
      let rebound = false;
      for (let j = i + 1; j < Math.min(sp.length, i + 40); j++) { if (sp[j].v > vmax * 0.6) { rebound = true; break; } if (sp[j].v > vmax * 0.30) continue; }
      if (rebound) { valleys++; inPeak = false; }
    }
  }
  // 直角ターン検出：動いている間に、速度ベクトルが水平主体→垂直主体（またはその逆）へ切り替わった回数
  let turns = 0; let prevAxis = null;
  for (const s of sp) {
    if (s.v < vmax * 0.3) { continue; }          // 停止中は無視（軸を持ち越す）
    const axis = Math.abs(s.vx) >= Math.abs(s.vy) ? 'H' : 'V';
    if (prevAxis && axis !== prevAxis) turns++;
    prevAxis = axis;
  }
  // 位置レンジ（本当に移動したかの裏取り）
  const xs = samples.map(s => s[kx]).filter(v => v != null);
  const ys = samples.map(s => s[ky]).filter(v => v != null);
  const span = (xs.length && ys.length) ? Math.round(Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))) : 0;
  return { sp, vmax, movingFrac: sp.length ? moving.length / sp.length : 0, valleys, turns, teleports, span };
}

// ── canvas 描画（ブラウザ内）→ PNG スクショ ──
async function plot(browser, data) {
  const page = await browser.newPage();
  await page.setViewport({ width: 960, height: 1040, deviceScaleFactor: 1 });
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#15110c}</style></head><body><canvas id="c" width="960" height="1040"></canvas></body></html>');
  await page.evaluate((d) => {
    const cv = document.getElementById('c'), g = cv.getContext('2d');
    g.fillStyle = '#15110c'; g.fillRect(0, 0, cv.width, cv.height);
    g.font = '16px sans-serif';
    function panelFrame(x, y, w, h, title) {
      g.strokeStyle = '#6b5a3e'; g.lineWidth = 1; g.strokeRect(x, y, w, h);
      g.fillStyle = '#e8dcc0'; g.font = 'bold 16px sans-serif'; g.fillText(title, x + 8, y - 8);
    }
    function speedPanel(x, y, w, h, title, sp, vmax, color, note) {
      panelFrame(x, y, w, h, title);
      const tmax = sp.length ? sp[sp.length - 1].t : 1;
      // y=0 基線
      g.strokeStyle = '#3a3324'; g.beginPath(); g.moveTo(x, y + h - 20); g.lineTo(x + w, y + h - 20); g.stroke();
      g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath();
      sp.forEach((s, i) => {
        const px = x + (s.t / tmax) * w;
        const py = y + h - 20 - (s.v / (vmax || 1)) * (h - 36);
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      });
      g.stroke();
      g.fillStyle = '#b9ab88'; g.font = '12px sans-serif';
      g.fillText('速さ(px/ms) 縦=0〜' + vmax.toFixed(2) + ' / 横=0〜' + Math.round(tmax) + 'ms', x + 8, y + 16);
      g.fillStyle = '#e8dcc0'; g.fillText(note, x + 8, y + h - 4);
    }
    function trajPanel(x, y, w, h, title, series) {
      panelFrame(x, y, w, h, title);
      // バウンディング
      let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
      series.forEach(s => s.pts.forEach(p => { if (p[0] == null) return; minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }));
      const sx = (maxx - minx) || 1, sy = (maxy - miny) || 1;
      const sc = Math.min((w - 40) / sx, (h - 40) / sy);
      const ox = x + 20 - minx * sc, oy = y + 20 - miny * sc;
      series.forEach(s => {
        g.strokeStyle = s.color; g.lineWidth = 2; g.beginPath();
        let started = false;
        s.pts.forEach(p => { if (p[0] == null) return; const px = ox + p[0] * sc, py = oy + p[1] * sc; if (!started) { g.moveTo(px, py); started = true; } else g.lineTo(px, py); });
        g.stroke();
        // 始点/終点
        const first = s.pts.find(p => p[0] != null), last = [...s.pts].reverse().find(p => p[0] != null);
        if (first) { g.fillStyle = s.color; g.beginPath(); g.arc(ox + first[0] * sc, oy + first[1] * sc, 4, 0, 7); g.fill(); }
        if (last) { g.fillStyle = '#fff'; g.beginPath(); g.arc(ox + last[0] * sc, oy + last[1] * sc, 3, 0, 7); g.fill(); }
      });
      g.fillStyle = '#b9ab88'; g.font = '12px sans-serif';
      let ly = y + 16;
      series.forEach(s => { g.fillStyle = s.color; g.fillText('■ ' + s.label, x + 8, ly); ly += 16; });
    }
    g.fillStyle = '#f2e9d0'; g.font = 'bold 20px sans-serif';
    g.fillText('ダンジョンファイターズ — 動きの「角ばり」計測 (2026-12-22・素の速度)', 24, 30);

    speedPanel(40, 70, 880, 220, '① 探索フェーズ 主人公のワールド速さ（谷=1マスごとの止まり）', d.explore.hero.sp, d.explore.hero.vmax, '#79c0ff',
      '止まりの谷=' + d.explore.hero.valleys + '回 / 直角ターン=' + d.explore.hero.turns + '回');
    speedPanel(40, 330, 880, 200, '② 探索フェーズ 仲間のワールド速さ', d.explore.ally.sp, d.explore.ally.vmax, '#7ee787',
      '止まりの谷=' + d.explore.ally.valleys + '回 / 直角ターン=' + d.explore.ally.turns + '回');
    if (d.combat) {
      speedPanel(40, 570, 880, 200, '③ 戦闘移動プリミティブ 仲間のワールド速さ（6タイル連続・timingは本番と同一）', d.combat.sp, d.combat.vmax, '#ffa657',
        '止まりの谷=' + d.combat.valleys + '回（＝タイル境界ごとに速さが0へ）');
    }
    trajPanel(40, 810, 880, 200, '④ 探索の軌跡（直角に折れる＝4方向パスの角）', [
      { label: '主人公', color: '#79c0ff', pts: d.explore.heroPts },
      { label: '仲間', color: '#7ee787', pts: d.explore.allyPts },
    ]);
  }, data);
  const buf = await page.screenshot({ type: 'png' });
  await page.close();
  return buf;
}

(async () => {
  if (!fs.existsSync(OUTDIR)) fs.mkdirSync(OUTDIR, { recursive: true });
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ executablePath: browserPath, headless: !HEADFUL, args: ['--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  try {
    // A) 探索（探索スライドのプリミティブを素の timing で L 字駆動）
    console.log('[measure] A) 探索スライドを素の timing で L 字パス駆動…');
    const pageA = await boot(browser, '');
    await sleep(800);
    const ex = await sampleExplore(pageA);
    await pageA.close();
    if (ex.err) { console.error('  探索サンプル作成失敗: ' + ex.err); throw new Error('explore sample failed: ' + ex.err); }
    const exSamples = ex.samples;
    const hero = analyze(exSamples, 'p');   // px/py
    const ally = analyze(exSamples, 'a');   // ax/ay
    console.log('  探索 pathLen=' + ex.pathLen + ' samples=' + exSamples.length);

    // B) 戦闘移動プリミティブ（素の timing・6 タイル）
    console.log('[measure] B) 戦闘移動プリミティブを素の timing で 6 タイル駆動…');
    const pageB = await boot(browser, '');
    await sleep(400);
    const cm = await sampleCombatMove(pageB, 6000);
    let combat = null;
    if (!cm.err) combat = analyze(cm.samples, 'a');
    else console.error('  戦闘移動サンプル作成失敗: ' + cm.err);
    await pageB.close();

    const data = {
      explore: {
        hero: { sp: hero.sp, vmax: hero.vmax, valleys: hero.valleys, turns: hero.turns },
        ally: { sp: ally.sp, vmax: ally.vmax, valleys: ally.valleys, turns: ally.turns },
        heroPts: exSamples.map(s => [s.px, s.py]),
        allyPts: exSamples.map(s => [s.ax, s.ay]),
      },
      combat: combat ? { sp: combat.sp, vmax: combat.vmax, valleys: combat.valleys, turns: combat.turns } : null,
    };

    const png = await plot(browser, data);
    const outPng = path.join(OUTDIR, 'smooth_motion_overview.png');
    fs.writeFileSync(outPng, png);

    // 数値サマリ
    const summary = {
      explore_hero: { samples: exSamples.length, span_px: hero.span, vmax_px_per_ms: +hero.vmax.toFixed(3), moving_frac: +hero.movingFrac.toFixed(2), stop_valleys: hero.valleys, right_angle_turns: hero.turns, teleports: hero.teleports },
      explore_ally: { span_px: ally.span, vmax_px_per_ms: +ally.vmax.toFixed(3), moving_frac: +ally.movingFrac.toFixed(2), stop_valleys: ally.valleys, right_angle_turns: ally.turns, teleports: ally.teleports },
      combat_move: combat ? { samples: cm.samples.length, span_px: combat.span, vmax_px_per_ms: +combat.vmax.toFixed(3), moving_frac: +combat.movingFrac.toFixed(2), stop_valleys: combat.valleys, teleports: combat.teleports } : ('FAILED: ' + (cm && cm.err)),
      png: outPng,
    };
    fs.writeFileSync(path.join(OUTDIR, 'smooth_motion_summary.json'), JSON.stringify(summary, null, 2));
    console.log('\n[measure] === 数値サマリ ===');
    console.log(JSON.stringify(summary, null, 2));
    console.log('[measure] PNG: ' + outPng);
  } catch (e) {
    console.error('[measure] 失敗: ' + (e && e.stack || e));
    try { await browser.close(); } catch (_) {}
    srv.close();
    process.exit(3);
  }
  await browser.close();
  srv.close();
  process.exit(0);
})();
