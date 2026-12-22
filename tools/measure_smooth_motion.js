#!/usr/bin/env node
/*
 * measure_smooth_motion.js — 「動きの角ばり」を数字で測る計測 + フェーズ④の受入
 * ════════════════════════════════════════════════════════════════════════════════
 *   目的（2026-12-22 坂田さんの会議「全体的に滑らかに動かしたい」の下調べ → フェーズ④受入）:
 *     本番 index.html を実 Chrome（puppeteer-core）・http 配信で開き、
 *       A) 探索フェーズで主人公を**素の速度**（?autoplay 無し）で自動歩行させ、
 *          主人公と仲間1人のワールド座標を 1 フレームごとに記録する。
 *       B) 戦闘移動のプリミティブ allyAdvanceTowardPoint を**素の timing**で直接駆動し、
 *          仲間 1 人のワールド座標を 1 フレームごとに記録する。
 *     そこから「速さが 0 になる瞬間（1 マスごとの止まり）」「直角に曲がる所」を数える。
 *     最後にブラウザ内の canvas へ速度カーブ＋軌跡を描き、PNG で logs に保存する。
 *
 *   ⭐ 2026-12-22 フェーズ④（依頼書 2026-12-22_smooth-motion-ease.md §8）で**受入の目盛り**を追加:
 *       - boundary_jerk … 平滑速さの 2 階差分の、タイル境界近傍の代表値（smootherstep は quad より小）。
 *       - dwell_ms       … 各谷で速さが movingThresh 未満で連続した時間の中央値（*_POST_MS を詰めると縮む）。
 *       - const 直読み    … index.html を Node 側で読み、HERO_POST_SLIDE_MS / MOVE_POST_MS の現値・
 *                          postSlideMs の ON 値・const eased の式を summary に出す（表を写経しない）。
 *       - 2 腕比較        … 既定（?curve ON）と ?curve=0 を 2 回測り、§0/§1/§2 の assert で ON<OFF を確かめる。
 *       - --negative      … 本番 index.html を配信時に 1 箇所だけ壊し、担当の節が**赤くなる**ことを確かめる
 *                          （sharpstep=1a / nodwelltrim=1b-const / fastcruise=1c）。赤くならなければ exit 1。
 *       ⚠ 既存の出力（stop_valleys・right_angle_turns・vmax・span）は消さずに残す（④では谷数・直角回数は不変のはず）。
 *
 *   ⚠ これは**計測 + 受入専用**。ゲームの振る舞いは一切変えない（verify_simul_explore.js の起動レシピを流用）。
 *      本体ファイルへは書かない（--negative の変異も「配信時のソースだけ」を壊し、ディスクの index.html は無改変）。
 *
 *   使い方:  node tools/measure_smooth_motion.js [--headful] [--port 9131]
 *            node tools/measure_smooth_motion.js --negative [sharpstep|nodwelltrim|fastcruise]
 *              （変異名を省くと 3 変異すべてを順に当てる）
 *   exit 0=すべて緑（negative では予告どおり赤）/ 1=assert 赤（negative では空振り）/
 *        2=環境不足（puppeteer/ブラウザ無し）/ 3=計測を作れなかった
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

// ── 負のコントロール（依頼書 §8 の表）────────────────────────────────────────────
//   配信時に index.html を 1 箇所だけ壊す。すべて curve ON 側だけを壊す（OFF 腕を正しい基準に保つため）。
//   anchors はフェーズ④実装後の index.html に実在するユニーク文字列（見つからなければ throw）。
const KNOWN_NEG = ['sharpstep', 'nodwelltrim', 'fastcruise'];
const MUT = {
  // ease の ON 枝（smootherstep）に 3 周期のさざ波（0.14·sin(6πt)・両端は 0 で着地位置は不変）を
  //   足して「とげとげ」にする = 速さが細かく振れて boundary_jerk が OFF(quad) を**桁違い**に超え、
  //   1a が確実に赤になる。負のコントロールの判定は「担当の節(1a)が赤」= 巻き添えの赤（1c/2a 等）は許容。
  //   （位置ステップ t<1?0:1 はワープ化で jerk→0、線形 t も cubic もピーク依存で quad との差が
  //     小さく不安定だった・2026-12-22 実測。さざ波は jerk 差が大きく安定して赤になる。）
  sharpstep:   [['t * t * t * (t * (t * 6 - 15) + 10)', '(t * t * t * (t * (t * 6 - 15) + 10) + 0.14 * Math.sin(t * 18.84955592307))']],
  // 「間」を詰めない（ON でも 80→120） = dwell が縮まず const 直読みも 120 のまま
  nodwelltrim: [['return curveMode() === "on" ? 80 : baseMs;', 'return curveMode() === "on" ? 120 : baseMs;']],
  // ON のときだけ巡航を速く = vmax が OFF×1.05 を超える（巡航据え置き違反）
  fastcruise:  [['(now - startTime) / durationMs', '(now - startTime) / (curveMode() === "on" ? durationMs / 2.8 : durationMs)']],
};
const NEG_EXPECT = { sharpstep: ['1a'], nodwelltrim: ['1b-const'], fastcruise: ['1c'] };

const negArgRaw = arg('negative', null);
const NEG     = (negArgRaw && KNOWN_NEG.includes(negArgRaw)) ? negArgRaw : null;
const NEG_ALL = flag('negative') && !NEG;   // --negative 単独（or 不明名）= 3 変異すべて

let CURRENT_MUT = null;   // 配信中に適用する変異名（null = 無改変）

function transformSource(src, mutName) {
  if (!mutName) return src;
  const rules = MUT[mutName];
  if (!rules) throw new Error('unknown negative variant: ' + mutName);
  let out = src;
  for (const [from, to] of rules) {
    if (out.indexOf(from) < 0) throw new Error('mutation anchor not found [' + mutName + ']: ' + from);
    out = out.split(from).join(to);
  }
  return out;
}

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
        // index.html だけは --negative の変異をかけて配る（ディスクは無改変）。
        if (u === '/index.html' && CURRENT_MUT) {
          const src = transformSource(fs.readFileSync(fp, 'utf8'), CURRENT_MUT);
          res.setHeader('Content-Type', MIME['.html']);
          res.setHeader('Cache-Control', 'no-store');
          res.end(src);
          return;
        }
        res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.statusCode = 500; res.end('500 ' + ((e && e.message) || e)); }
    });
    srv.on('error', reject);
    srv.listen(port, () => resolve(srv));
  });
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ── const 直読み（§8 (0b)）: 配信ソース（変異込み）と同じものを Node 側でも読んで拾う ──
function readIndexConsts(mutName) {
  let src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  src = transformSource(src, mutName || null);
  const num = (re) => { const m = src.match(re); return m ? parseInt(m[1], 10) : null; };
  const heroPostBase = num(/const\s+HERO_POST_SLIDE_MS\s*=\s*(\d+)/);
  const movePostBase = num(/const\s+MOVE_POST_MS\s*=\s*(\d+)/);
  const heroSlide    = num(/const\s+HERO_SLIDE_MS\s*=\s*(\d+)/);
  const moveSlide    = num(/const\s+MOVE_SLIDE_MS\s*=\s*(\d+)/);
  const gp = src.match(/function\s+postSlideMs[\s\S]{0,180}?curveMode\(\)\s*===\s*"on"\s*\?\s*(\d+)\s*:/);
  const curveOnPostMs = gp ? parseInt(gp[1], 10) : null;
  const ge = src.match(/const\s+eased\s*=[\s\S]{0,220}?;/);
  const easedExpr = ge ? ge[0].replace(/\s+/g, ' ').trim() : null;
  return {
    heroPostBase, movePostBase, heroSlide, moveSlide, curveOnPostMs, easedExpr,
    easedUsesCurveMode: easedExpr ? /curveMode\(\)\s*===\s*"on"/.test(easedExpr) : false,
    easedHasSmootherstep: easedExpr ? /t \* t \* t \* \( ?t \* \( ?t \* 6 - 15 ?\) \+ 10 ?\)/.test(easedExpr) : false,
  };
}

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
async function sampleExplore(page) {
  await page.evaluate(() => { try { window.heroAI = function () {}; window.moveEnemies = function () {}; } catch (e) {} });
  return page.evaluate(async () => {
    const T = TILE_SIZE;
    const best = MAPDEF.rooms.reduce((b, r) => { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a, r } : b; }, null);
    const rc = best.r.rect;   // [r0,c0,r1,c1]
    const occ = new Set();
    if (typeof enemies !== 'undefined') for (const e of enemies) if (e && e.alive) occ.add(Math.floor((e.x + e.def.displaySize / 2) / T) + ',' + Math.floor((e.y + e.def.displaySize / 2) / T));
    const free = (tx, ty) => !isTileWall(tx, ty) && !occ.has(tx + ',' + ty);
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

    try { heroSliding = false; encounterActive = false; } catch (e) {}
    window.waitSkillCheckIdle = () => Promise.resolve();
    window.runRoomSearchCheck = () => {};
    window.runTrapDisarmCheck = () => {};
    window.checkTrapTrigger = () => {};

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
async function sampleCombatMove(page, durMs) {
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
      for (const a of allies.filter(a => a && a.alive).slice(1)) { a.x = -9999; a.y = -9999; }
      window.__mv = { x0: lane.x0, ty: lane.ty, targetWX: (lane.x0 + 7) * T + T / 2, targetWY: lane.ty * T + T / 2 };
      return { ok: true, lane };
    } catch (e) { return { err: String((e && e.message) || e) }; }
  });
  if (setup.err) return { err: setup.err };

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
      await allyAdvanceTowardPoint(a0, window.__mv.targetWX, window.__mv.targetWY, { steps: 6, silent: true });
    } catch (e) {}
    await new Promise(r => setTimeout(r, 400));
    running = false;
    return out;
  }, durMs);
  return { samples, lane: setup.lane };
}

// ── 数値解析：速さ（px/ms）系列を作り、ゼロ付近の谷と直角ターンを数える ──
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
  let valleys = 0; let inPeak = false;
  for (let i = 0; i < sp.length; i++) {
    const v = sp[i].v;
    if (v > vmax * 0.6) { inPeak = true; }
    else if (v < vmax * 0.30 && inPeak) {
      let rebound = false;
      for (let j = i + 1; j < Math.min(sp.length, i + 40); j++) { if (sp[j].v > vmax * 0.6) { rebound = true; break; } if (sp[j].v > vmax * 0.30) continue; }
      if (rebound) { valleys++; inPeak = false; }
    }
  }
  let turns = 0; let prevAxis = null;
  for (const s of sp) {
    if (s.v < vmax * 0.3) { continue; }
    const axis = Math.abs(s.vx) >= Math.abs(s.vy) ? 'H' : 'V';
    if (prevAxis && axis !== prevAxis) turns++;
    prevAxis = axis;
  }
  const xs = samples.map(s => s[kx]).filter(v => v != null);
  const ys = samples.map(s => s[ky]).filter(v => v != null);
  const span = (xs.length && ys.length) ? Math.round(Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))) : 0;
  return { sp, vmax, movingFrac: sp.length ? moving.length / sp.length : 0, valleys, turns, teleports, span };
}

// ── [フェーズ④ 受入の目盛り] boundary_jerk・dwell_ms ─────────────────────────────
//   boundary_jerk = 平滑速さの 2 階差分（|a[i+1]-2a[i]+a[i-1]|）の、境界近傍の代表値。
//     frame 数に依らずタイル境界だけを拾うため「上位 2×nBoundaries 個の平均」を返す
//     （各タイルは加速の山と減速の谷で 2 個の鋭い曲率を持つ）。smootherstep は両端 jerk 0 なので
//     quad より小さく、鋭いステップ（sharpstep）では巨大化する。
function boundaryJerk(sp, nBoundaries) {
  if (!sp || sp.length < 4) return 0;
  const j = [];
  for (let i = 1; i < sp.length - 1; i++) j.push(Math.abs(sp[i + 1].v - 2 * sp[i].v + sp[i - 1].v));
  j.sort((a, b) => b - a);
  const k = Math.max(4, 2 * Math.max(1, nBoundaries || 1));
  const top = j.slice(0, Math.min(j.length, k));
  return top.reduce((s, v) => s + v, 0) / top.length;
}
//   dwell_ms = 各谷（速さが movingThresh 未満で連続する区間）の継続時間の中央値。
//     先頭 idle（動き始める前）と末尾 idle（動き終えた後）は除外＝タイル境界の「間」だけを見る。
//     *_POST_MS を詰めると縮む。
function dwellMs(sp, vmax) {
  if (!sp || !sp.length) return 0;
  const thresh = (vmax || 1) * 0.15;
  let firstMove = -1, lastMove = -1;
  for (let i = 0; i < sp.length; i++) { if (sp[i].v > thresh) { if (firstMove < 0) firstMove = i; lastMove = i; } }
  if (firstMove < 0 || lastMove <= firstMove) return 0;
  const durs = []; let runStart = -1;
  for (let i = firstMove; i <= lastMove; i++) {
    if (sp[i].v < thresh) { if (runStart < 0) runStart = i; }
    else { if (runStart >= 0) { durs.push(sp[i].t - sp[runStart].t); runStart = -1; } }
  }
  if (!durs.length) return 0;
  durs.sort((a, b) => a - b);
  return durs[Math.floor(durs.length / 2)];
}

// 1 腕（curve ON or OFF）を測って metrics を返す。
async function measureArm(browser, opts) {
  const qs = opts.curveOff ? 'curve=0' : '';
  const result = { curveOff: !!opts.curveOff };
  // B) 戦闘移動（受入の主サンプル）
  const pageB = await boot(browser, qs);
  await sleep(400);
  const cm = await sampleCombatMove(pageB, 6000);
  await pageB.close();
  if (cm.err) throw new Error('combat sample failed: ' + cm.err);
  const cA = analyze(cm.samples, 'a');
  result.combat = { jerk: boundaryJerk(cA.sp, 6), dwell: dwellMs(cA.sp, cA.vmax), vmax: cA.vmax,
    valleys: cA.valleys, turns: cA.turns, span: cA.span, movingFrac: cA.movingFrac, samples: cm.samples.length, sp: cA.sp };
  // A) 探索（positive の PNG / §0a 用）
  if (opts.wantExplore) {
    const pageA = await boot(browser, qs);
    await sleep(800);
    const ex = await sampleExplore(pageA);
    await pageA.close();
    if (ex.err) throw new Error('explore sample failed: ' + ex.err);
    const hero = analyze(ex.samples, 'p');
    const ally = analyze(ex.samples, 'a');
    result.exploreHero = { jerk: boundaryJerk(hero.sp, ex.pathLen), dwell: dwellMs(hero.sp, hero.vmax), vmax: hero.vmax,
      valleys: hero.valleys, turns: hero.turns, span: hero.span, sp: hero.sp };
    result.exploreAlly = { jerk: boundaryJerk(ally.sp, ex.pathLen), dwell: dwellMs(ally.sp, ally.vmax), vmax: ally.vmax,
      valleys: ally.valleys, turns: ally.turns, span: ally.span, sp: ally.sp };
    result.exploreSamples = ex.samples;
    result.pathLen = ex.pathLen;
  }
  return result;
}

// §0/§1/§2 の assert（戦闘移動を主サンプルに ON vs OFF を比べる）。
function runAsserts(A) {
  const R = [];
  const add = (sec, name, pass, detail) => R.push({ sec, name, pass: !!pass, detail });
  const c = A.on.consts, oc = A.on.combat, fc = A.off.combat;
  // §0 装置
  add('0a', 'combat（＋explore）サンプルが取れている',
    (oc.span > 0 && (!A.on.exploreHero || A.on.exploreHero.span > 0)),
    `combat.span=${oc.span} exploreHero.span=${A.on.exploreHero ? A.on.exploreHero.span : '-'}`);
  add('0b', 'const eased / *_POST_MS / postSlideMs を実ファイルから拾えている',
    (!!c.easedExpr && c.heroPostBase != null && c.movePostBase != null && c.curveOnPostMs != null && c.easedUsesCurveMode && c.easedHasSmootherstep),
    `eased=${c.easedExpr ? '拾えた' : 'MISSING'} usesCurveMode=${c.easedUsesCurveMode} smootherstep=${c.easedHasSmootherstep} heroPost=${c.heroPostBase} movePost=${c.movePostBase} curveOnPost=${c.curveOnPostMs}`);
  // §1 ④の効き（ON＝既定）
  add('1a', 'boundary_jerk ON < OFF（曲線がやわらかい）',
    (oc.jerk < fc.jerk), `jerk ON=${oc.jerk.toFixed(5)} OFF=${fc.jerk.toFixed(5)}`);
  add('1b-const', 'const: curve ON の *_POST_MS = 80（< 基準 120）',
    (c.curveOnPostMs === 80 && c.heroPostBase != null && c.curveOnPostMs < c.heroPostBase && c.curveOnPostMs < c.movePostBase),
    `curveOnPostMs=${c.curveOnPostMs} base=${c.heroPostBase}/${c.movePostBase}`);
  add('1b-dwell', 'dwell_ms ON < OFF（間が縮んだ）',
    (oc.dwell < fc.dwell), `dwell ON=${oc.dwell.toFixed(0)} OFF=${fc.dwell.toFixed(0)}`);
  add('1c', 'vmax ON ≤ OFF × 1.05（速くなっていない）',
    (oc.vmax <= fc.vmax * 1.05), `vmax ON=${oc.vmax.toFixed(4)} OFF=${fc.vmax.toFixed(4)} (OFF×1.05=${(fc.vmax * 1.05).toFixed(4)})`);
  // §2 恒等（非退行）
  add('2a', 'stop_valleys ON ≒ OFF（谷の数はほぼ不変）',
    (Math.abs(oc.valleys - fc.valleys) <= 1), `valleys ON=${oc.valleys} OFF=${fc.valleys}`);
  add('2b', 'span / right_angle_turns ON = OFF（経路不変）',
    (Math.abs(oc.span - fc.span) <= 2 && oc.turns === fc.turns),
    `span ON=${oc.span} OFF=${fc.span} turns ON=${oc.turns} OFF=${fc.turns}`);
  return R;
}
function printAsserts(R) {
  for (const r of R) console.log(`    ${r.pass ? '🟢' : '🔴'} §${r.sec} ${r.name} :: ${r.detail}`);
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
        const first = s.pts.find(p => p[0] != null), last = [...s.pts].reverse().find(p => p[0] != null);
        if (first) { g.fillStyle = s.color; g.beginPath(); g.arc(ox + first[0] * sc, oy + first[1] * sc, 4, 0, 7); g.fill(); }
        if (last) { g.fillStyle = '#fff'; g.beginPath(); g.arc(ox + last[0] * sc, oy + last[1] * sc, 3, 0, 7); g.fill(); }
      });
      g.fillStyle = '#b9ab88'; g.font = '12px sans-serif';
      let ly = y + 16;
      series.forEach(s => { g.fillStyle = s.color; g.fillText('■ ' + s.label, x + 8, ly); ly += 16; });
    }
    g.fillStyle = '#f2e9d0'; g.font = 'bold 20px sans-serif';
    g.fillText('ダンジョンファイターズ — 動きの「角ばり」計測 (2026-12-22・素の速度・?curve ON)', 24, 30);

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

  // ── 負のコントロール（--negative）: 担当の節が赤くなることを確かめる ──
  if (NEG || NEG_ALL) {
    const variants = NEG ? [NEG] : KNOWN_NEG;
    let allCaught = true;
    try {
      for (const v of variants) {
        CURRENT_MUT = v;
        console.log('\n[measure] === 負のコントロール: ' + v + ' ===');
        const consts = readIndexConsts(v);
        const on  = await measureArm(browser, { curveOff: false, wantExplore: false });
        const off = await measureArm(browser, { curveOff: true,  wantExplore: false });
        on.consts = consts;
        const R = runAsserts({ on, off });
        const expect = NEG_EXPECT[v] || [];
        const reds = R.filter(r => !r.pass).map(r => r.sec);
        const caught = expect.every(sec => reds.includes(sec));
        printAsserts(R);
        console.log('  期待赤=' + expect.join(',') + ' / 実赤=' + (reds.join(',') || '(なし)') + ' → ' + (caught ? 'OK(予告どおり赤)' : 'NG(赤くならない)'));
        if (!caught) allCaught = false;
      }
    } catch (e) {
      console.error('[measure] negative 失敗: ' + (e && e.stack || e));
      try { await browser.close(); } catch (_) {} srv.close(); process.exit(3);
    }
    CURRENT_MUT = null;
    await browser.close(); srv.close();
    console.log('\n[measure] negative: ' + (allCaught ? 'すべて予告どおり赤 ✅' : '空振りあり ❌'));
    process.exit(allCaught ? 0 : 1);
  }

  // ── 本番（positive）: ON / OFF を測って PNG + summary + assert ──
  try {
    CURRENT_MUT = null;
    const consts = readIndexConsts(null);
    console.log('[measure] ON 腕（既定・?curve ON）を測定…');
    const on  = await measureArm(browser, { curveOff: false, wantExplore: true });
    console.log('[measure] OFF 腕（?curve=0）を測定…');
    const off = await measureArm(browser, { curveOff: true,  wantExplore: true });
    on.consts = consts;

    const data = {
      explore: {
        hero: { sp: on.exploreHero.sp, vmax: on.exploreHero.vmax, valleys: on.exploreHero.valleys, turns: on.exploreHero.turns },
        ally: { sp: on.exploreAlly.sp, vmax: on.exploreAlly.vmax, valleys: on.exploreAlly.valleys, turns: on.exploreAlly.turns },
        heroPts: on.exploreSamples.map(s => [s.px, s.py]),
        allyPts: on.exploreSamples.map(s => [s.ax, s.ay]),
      },
      combat: { sp: on.combat.sp, vmax: on.combat.vmax, valleys: on.combat.valleys, turns: on.combat.turns },
    };
    const png = await plot(browser, data);
    const outPng = path.join(OUTDIR, 'smooth_motion_overview.png');
    fs.writeFileSync(outPng, png);

    const R = runAsserts({ on, off });

    const summary = {
      consts: on.consts,
      on: {
        combat: { jerk: +on.combat.jerk.toFixed(5), dwell_ms: Math.round(on.combat.dwell), vmax: +on.combat.vmax.toFixed(4), stop_valleys: on.combat.valleys, right_angle_turns: on.combat.turns, span: on.combat.span },
        explore_hero: { jerk: +on.exploreHero.jerk.toFixed(5), dwell_ms: Math.round(on.exploreHero.dwell), vmax: +on.exploreHero.vmax.toFixed(4), stop_valleys: on.exploreHero.valleys, right_angle_turns: on.exploreHero.turns, span: on.exploreHero.span },
        explore_ally: { jerk: +on.exploreAlly.jerk.toFixed(5), dwell_ms: Math.round(on.exploreAlly.dwell), vmax: +on.exploreAlly.vmax.toFixed(4), stop_valleys: on.exploreAlly.valleys, right_angle_turns: on.exploreAlly.turns, span: on.exploreAlly.span },
      },
      off: {
        combat: { jerk: +off.combat.jerk.toFixed(5), dwell_ms: Math.round(off.combat.dwell), vmax: +off.combat.vmax.toFixed(4), stop_valleys: off.combat.valleys, right_angle_turns: off.combat.turns, span: off.combat.span },
        explore_hero: { jerk: +off.exploreHero.jerk.toFixed(5), dwell_ms: Math.round(off.exploreHero.dwell), vmax: +off.exploreHero.vmax.toFixed(4), stop_valleys: off.exploreHero.valleys, right_angle_turns: off.exploreHero.turns, span: off.exploreHero.span },
      },
      asserts: R.map(r => ({ sec: r.sec, pass: r.pass, detail: r.detail })),
      png: outPng,
    };
    fs.writeFileSync(path.join(OUTDIR, 'smooth_motion_summary.json'), JSON.stringify(summary, null, 2));
    console.log('\n[measure] === 数値サマリ ===');
    console.log(JSON.stringify(summary, null, 2));
    console.log('\n[measure] === 受入 assert ===');
    printAsserts(R);
    const anyFail = R.some(r => !r.pass);
    const n = R.length, ok = R.filter(r => r.pass).length;
    console.log('[measure] ' + ok + '/' + n + ' 緑' + (anyFail ? ' ❌' : ' ✅'));
    console.log('[measure] PNG: ' + outPng);
    await browser.close(); srv.close();
    process.exit(anyFail ? 1 : 0);
  } catch (e) {
    console.error('[measure] 失敗: ' + (e && e.stack || e));
    try { await browser.close(); } catch (_) {}
    srv.close();
    process.exit(3);
  }
})();
