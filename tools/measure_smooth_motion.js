#!/usr/bin/env node
/*
 * measure_smooth_motion.js — 「動きの角ばり」を数字で測る計測 + フェーズ④/① の受入
 * ════════════════════════════════════════════════════════════════════════════════
 *   目的（2026-12-22 坂田さんの会議「全体的に滑らかに動かしたい」の下調べ → フェーズ④/① 受入）:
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
 *
 *   ⭐⭐ 2026-12-22 フェーズ①（依頼書 2026-12-22_smooth-motion-glidewalk.md §8）で**glide 腕**を追加:
 *       戦闘の直線走行の「止まりの谷」を消す案。glide ON（既定）vs glide OFF（?glidewalk=0）を
 *       **同じ固定直線レーン**で比べ（§2-6 のレーンぶれ対策＝レーンは幾何だけで選び他ユニットを盤外へ退ける）、
 *         (g1a) 谷が消えた（stop_valleys ≤ 1） (g1b) combat.turn_ms が縮んだ (g1c) 速くなっていない（vmax ≤ OFF×1.1）
 *         (g2a) 記録 moves（from/to/dur・tile 正規化）が ON=OFF（__simulResolving 不破壊）
 *         (g2b) span/turns が ON=OFF（着地タイル列＝論理不変） (g2c) 探索 steps:1 の dwell/valleys が ON=OFF
 *       を確かめる。④の §0/§1/§2 は**消さず**、curve 腕は ?glidewalk=0 で測って glide に食われないようにする。
 *       ⚠ curve 腕も glide 腕も**レーンをピン留め**（幾何選択＋盤外退避）＝§2-6 の偽赤（ON/OFF 別レーン）を根絶。
 *
 *       - --negative      … 本番 index.html を配信時に 1 箇所だけ壊し、担当の節が**赤くなる**ことを確かめる
 *                          （curve: sharpstep=1a / nodwelltrim=1b-const / fastcruise=1c /
 *                            glide: glidekeepstop=g1a / fastglide=g1c / glidesnap=g2a / glidetouchexplore=g2c）。
 *                          赤くならなければ exit 1。
 *       ⚠ 既存の出力（stop_valleys・right_angle_turns・vmax・span）は消さずに残す。
 *
 *   ⚠ これは**計測 + 受入専用**。ゲームの振る舞いは一切変えない（verify_simul_explore.js の起動レシピを流用）。
 *      本体ファイルへは書かない（--negative の変異も「配信時のソースだけ」を壊し、ディスクの index.html は無改変）。
 *
 *   使い方:  node tools/measure_smooth_motion.js [--headful] [--port 9131]
 *            node tools/measure_smooth_motion.js --negative [sharpstep|nodwelltrim|fastcruise|
 *                                                            glidekeepstop|fastglide|glidesnap|glidetouchexplore]
 *              （変異名を省くと 7 変異すべてを順に当てる）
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
//   配信時に index.html を 1 箇所だけ壊す。
//   curve 変異は curve ON 側だけを壊す（OFF 腕を正しい基準に保つ）。
//   glide 変異は glide の枝/定数/記録を壊す（glide ON 腕だけに出る）。
//   anchors はフェーズ④/① 実装後の index.html に実在するユニーク文字列（見つからなければ throw）。
const KNOWN_NEG = ['sharpstep', 'nodwelltrim', 'fastcruise',
                   'glidekeepstop', 'fastglide', 'glidesnap', 'glidetouchexplore'];
const MUT = {
  // ── curve（フェーズ④）の負のコントロール（従来どおり）──
  // ease の ON 枝（smootherstep）に 3 周期のさざ波（0.14·sin(6πt)・両端は 0 で着地位置は不変）を
  //   足して「とげとげ」にする = 速さが細かく振れて boundary_jerk が OFF(quad) を**桁違い**に超え、
  //   1a が確実に赤になる。負のコントロールの判定は「担当の節(1a)が赤」= 巻き添えの赤（1c/2a 等）は許容。
  sharpstep:   [['t * t * t * (t * (t * 6 - 15) + 10)', '(t * t * t * (t * (t * 6 - 15) + 10) + 0.14 * Math.sin(t * 18.84955592307))']],
  // 「間」を詰めない（ON でも 80→120） = dwell が縮まず const 直読みも 120 のまま
  nodwelltrim: [['return curveMode() === "on" ? 80 : baseMs;', 'return curveMode() === "on" ? 120 : baseMs;']],
  // ON のときだけ巡航を速く = vmax が OFF×1.05 を超える（巡航据え置き違反）
  fastcruise:  [['(now - startTime) / durationMs', '(now - startTime) / (curveMode() === "on" ? durationMs / 2.8 : durationMs)']],

  // ── glide（フェーズ①）の負のコントロール ──
  // glidekeepstop: glide ON でも「途中の谷を消さない」= glide の速度プロファイルを 0→0 ease(smootherstep)へ
  //   すり替える。間飛ばしは起きても各タイルが速さ 0 へ落ちるので谷が残り、(g1a) が赤。
  glidekeepstop: [['(gi && go) ? t : (go ? t * t : t * (2 - t))', '(t * t * t * (t * (t * 6 - 15) + 10))']],
  // fastglide: 巡航速度を現行ピーク超へ（0.30 → 0.75）= glide ON の vmax が OFF×1.1 を超え、(g1c) が赤。
  fastglide:   [['const GLIDE_CRUISE_PXMS = 0.30;', 'const GLIDE_CRUISE_PXMS = 0.75;']],
  // glidesnap（§2-2 の罠）: __simulResolving の記録 dur を glidewalk 依存にする = glide ON と OFF で
  //   記録 moves の dur がズレ、(g2a) が赤（= resolving/記録を触ると simul が崩れることの機械検査）。
  glidesnap:   [['toX: toX, toY: toY, dur: durationMs });', 'toX: toX, toY: toY, dur: (typeof glidewalkMode === "function" && glidewalkMode() === "on" ? durationMs + 13 : durationMs) });']],
  // glidetouchexplore: steps>=2 ガードと末尾ガードを外し、steps:1（探索）でも glide を効かせる =
  //   探索 steps:1 が「間飛ばし」で dwell が縮み、(g2c) が赤（= ①が探索へ漏れることの機械検査）。
  glidetouchexplore: [['steps >= 2', 'steps >= 1'], ['if (!glIsLast) {', 'if (true) {']],
};
const NEG_EXPECT = {
  sharpstep: ['1a'], nodwelltrim: ['1b-const'], fastcruise: ['1c'],
  glidekeepstop: ['g1a'], fastglide: ['g1c'], glidesnap: ['g2a'], glidetouchexplore: ['g2c'],
};

const negArgRaw = arg('negative', null);
const NEG     = (negArgRaw && KNOWN_NEG.includes(negArgRaw)) ? negArgRaw : null;
const NEG_ALL = flag('negative') && !NEG;   // --negative 単独（or 不明名）= 7 変異すべて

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

// ── const 直読み（§8 (0b)/(g0b)）: 配信ソース（変異込み）と同じものを Node 側でも読んで拾う ──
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
  // [フェーズ①] glide の実ファイル確認（表を写経しない）
  const gc = src.match(/const\s+GLIDE_CRUISE_PXMS\s*=\s*([0-9.]+)/);
  const glideCruise = gc ? parseFloat(gc[1]) : null;
  const hasGlidewalkMode = /function\s+glidewalkMode\s*\(/.test(src);
  const hasGlideBranch = src.indexOf('(gi && go) ? t : (go ? t * t : t * (2 - t))') >= 0;
  return {
    heroPostBase, movePostBase, heroSlide, moveSlide, curveOnPostMs, easedExpr,
    easedUsesCurveMode: easedExpr ? /curveMode\(\)\s*===\s*"on"/.test(easedExpr) : false,
    easedHasSmootherstep: easedExpr ? /t \* t \* t \* \( ?t \* \( ?t \* 6 - 15 ?\) \+ 10 ?\)/.test(easedExpr) : false,
    glideCruise, hasGlidewalkMode, hasGlideBranch,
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

// ── 固定直線レーンを選ぶ（幾何だけ＝敵湧きの座標差でぶれない・§2-6 の偽赤対策）＋他ユニットを盤外へ退ける。
//    ブラウザ内で走る共通セットアップ（戦闘サンプル・探索 steps サンプルで流用）。
const PIN_LANE_SETUP = function (minLen) {
  const T = TILE_SIZE;
  if (typeof MAPDEF === 'undefined' || !MAPDEF || !MAPDEF.rooms) return { err: 'no MAPDEF' };
  const best = MAPDEF.rooms.reduce(function (b, r) { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a: a, r: r } : b; }, null);
  const rc = best.r.rect;
  let lane = null;
  for (let ty = rc[0]; ty <= rc[2]; ty++) {
    let run = 0, start = 0;
    for (let tx = rc[1]; tx <= rc[3]; tx++) {
      const freeTile = !isTileWall(tx, ty);              // ⭐ 敵は見ない（幾何だけ）＝レーンはブート間で不変
      if (freeTile) { if (run === 0) start = tx; run++; if (!lane || run > lane.len) lane = { ty: ty, x0: start, len: run }; } else run = 0;
    }
  }
  if (!lane || lane.len < minLen) return { err: 'lane too short', len: lane ? lane.len : 0 };
  // 盤外退避（測定ページ限り）: 敵・他仲間・主人公・heroPath をレーンから外して直線を完全に空ける。
  if (typeof enemies !== 'undefined') for (const e of enemies) { if (e) { e.x = -99999; e.y = -99999; } }
  const a0 = allies.filter(function (a) { return a && a.alive; })[0];
  if (!a0) return { err: 'no ally' };
  for (const a of allies.filter(function (a) { return a && a.alive; })) { if (a !== a0) { a.x = -99999; a.y = -99999; } }
  try { playerX = -99999; playerY = -99999; } catch (e) {}
  try { if (typeof heroPath !== 'undefined' && heroPath) heroPath.length = 0; } catch (e) {}
  a0.x = lane.x0 * T + T / 2 - a0.def.displaySize / 2;
  a0.y = lane.ty * T + T / 2 - a0.def.displaySize / 2;
  return { ok: true, lane: lane, ds: a0.def.displaySize };
};

// ── B) 戦闘移動：allyAdvanceTowardPoint を素の timing で 6 タイル直接駆動し、仲間のワールド座標を記録 ──
//    opts.resolvingCapture = true のときは __simulResolving で確定パスを 1 本走らせ、記録 moves を返す（§g2a）。
async function sampleCombatMove(page, durMs, opts) {
  opts = opts || {};
  // pin = glide 腕（§2-6 の指示どおり glide 腕だけレーンをピン留め）。resolving 記録は必ず pin。
  //   curve 腕（フェーズ④）は pin しない＝従来どおりの敵占有を見たレーン選択で、④の測り方を 1 バイトも変えない。
  const pin = !!(opts.pin || opts.resolvingCapture);
  const setup = await page.evaluate((pinSrc, pinArg) => {
    try {
      const T = TILE_SIZE;
      if (typeof MAPDEF === 'undefined' || !MAPDEF || !MAPDEF.rooms) return { err: 'no MAPDEF' };
      if (pinArg) {
        // eslint-disable-next-line no-eval
        const p = eval('(' + pinSrc + ')')(8);
        if (p.err) return p;
        window.__mv = { x0: p.lane.x0, ty: p.lane.ty, ds: p.ds,
          targetWX: (p.lane.x0 + 7) * T + T / 2, targetWY: p.lane.ty * T + T / 2 };
        return { ok: true, lane: p.lane };
      }
      // 非 pin（curve 腕＝フェーズ④ 従来）: 敵占有を見てレーンを選ぶ（主人公・敵は動かさない）。
      const best = MAPDEF.rooms.reduce((b, r) => { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a, r } : b; }, null);
      const rc = best.r.rect;
      const occ = new Set();
      if (typeof enemies !== 'undefined') for (const e of enemies) if (e && e.alive) occ.add(Math.floor((e.x + e.def.displaySize / 2) / T) + ',' + Math.floor((e.y + e.def.displaySize / 2) / T));
      let lane = null;
      for (let ty = rc[0]; ty <= rc[2]; ty++) {
        let run = 0, start = 0;
        for (let tx = rc[1]; tx <= rc[3]; tx++) {
          const freeTile = !isTileWall(tx, ty) && !occ.has(tx + ',' + ty);
          if (freeTile) { if (run === 0) start = tx; run++; if (!lane || run > lane.len) lane = { ty, x0: start, len: run }; } else run = 0;
        }
      }
      if (!lane || lane.len < 8) return { err: 'lane too short', len: lane ? lane.len : 0 };
      const a0 = allies.filter(a => a && a.alive)[0];
      if (!a0) return { err: 'no ally' };
      a0.x = lane.x0 * T + T / 2 - a0.def.displaySize / 2;
      a0.y = lane.ty * T + T / 2 - a0.def.displaySize / 2;
      for (const a of allies.filter(a => a && a.alive).slice(1)) { a.x = -9999; a.y = -9999; }
      window.__mv = { x0: lane.x0, ty: lane.ty, ds: a0.def.displaySize,
        targetWX: (lane.x0 + 7) * T + T / 2, targetWY: lane.ty * T + T / 2 };
      return { ok: true, lane };
    } catch (e) { return { err: String((e && e.message) || e) }; }
  }, PIN_LANE_SETUP.toString(), pin);
  if (setup.err) return { err: setup.err };

  if (opts.resolvingCapture) {
    // 記録 moves を tile 正規化で控える（displaySize＝職業がブートで割れても差が出ないように）。
    const moves = await page.evaluate(async () => {
      try {
        const T = TILE_SIZE;
        const ds = window.__mv.ds;
        window.__simulResolving = true;
        window.__simulTurns = [];
        window.__simulCurTurn = { moves: [], fx: [] };
        const a0 = allies.filter(a => a && a.alive)[0];
        await allyAdvanceTowardPoint(a0, window.__mv.targetWX, window.__mv.targetWY, { steps: 6, silent: true });
        const raw = (window.__simulCurTurn.moves || []);
        const mv = raw.map(m => ({
          fromTX: Math.round((m.fromX + ds / 2 - T / 2) / T),
          fromTY: Math.round((m.fromY + ds / 2 - T / 2) / T),
          toTX:   Math.round((m.toX + ds / 2 - T / 2) / T),
          toTY:   Math.round((m.toY + ds / 2 - T / 2) / T),
          dur: m.dur,
        }));
        window.__simulResolving = false; window.__simulCurTurn = null; window.__simulTurns = null;
        return mv;
      } catch (e) { window.__simulResolving = false; return { err: String((e && e.message) || e) }; }
    });
    return { moves, lane: setup.lane };
  }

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

// ── C) 探索 steps:1：allyAdvanceTowardPoint を {steps:1} で**何度も**叩いて直線を歩かせ、仲間の座標を記録。
//    ①は steps:1 では構造的に no-op のはず（§2-3）＝ glide ON/OFF で dwell/valleys が不変（§g2c）。
//    glidetouchexplore（ガードを外す変異）だと steps:1 にも glide が漏れて dwell が縮む＝(g2c) が赤。
async function sampleExploreStep(page) {
  const setup = await page.evaluate((pinSrc) => {
    try {
      // eslint-disable-next-line no-eval
      const pin = eval('(' + pinSrc + ')')(7);
      if (pin.err) return pin;
      const T = TILE_SIZE;
      window.__es = { x0: pin.lane.x0, ty: pin.lane.ty, n: 5,
        goalWX: (pin.lane.x0 + 6) * T + T / 2, goalWY: pin.lane.ty * T + T / 2 };
      return { ok: true, lane: pin.lane };
    } catch (e) { return { err: String((e && e.message) || e) }; }
  }, PIN_LANE_SETUP.toString());
  if (setup.err) return { err: setup.err };
  const samples = await page.evaluate(async () => {
    const out = [];
    const t0 = performance.now();
    let running = true;
    function tick(now) {
      const t = now - t0;
      try { const a0 = allies.filter(a => a && a.alive)[0]; out.push({ t, ax: a0 ? a0.x : null, ay: a0 ? a0.y : null }); } catch (e) {}
      if (running) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    try {
      const a0 = allies.filter(a => a && a.alive)[0];
      for (let i = 0; i < window.__es.n; i++) {
        await allyAdvanceTowardPoint(a0, window.__es.goalWX, window.__es.goalWY, { steps: 1, silent: true });
      }
    } catch (e) {}
    await new Promise(r => setTimeout(r, 300));
    running = false;
    return out;
  });
  return { samples };
}

// ── 数値解析：速さ（px/ms）系列を作り、ゼロ付近の谷と直角ターンを数える ──
const TELEPORT_PX = 120;  // TILE_SIZE(96) を超える単フレーム移動＝ワープ扱い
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
function boundaryJerk(sp, nBoundaries) {
  if (!sp || sp.length < 4) return 0;
  const j = [];
  for (let i = 1; i < sp.length - 1; i++) j.push(Math.abs(sp[i + 1].v - 2 * sp[i].v + sp[i - 1].v));
  j.sort((a, b) => b - a);
  const k = Math.max(4, 2 * Math.max(1, nBoundaries || 1));
  const top = j.slice(0, Math.min(j.length, k));
  return top.reduce((s, v) => s + v, 0) / top.length;
}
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
// [フェーズ①] turn_ms = 最初に動き出したフレームから最後に動いていたフレームまでの実時間。
//   ①で途中の「間」と速さ 0 の谷が消えると縮む（§g1b）。
function movingSpanMs(sp) {
  if (!sp || !sp.length) return 0;
  const vmax = percentile(sp.map(s => s.v), 0.95) || 1;
  const th = vmax * 0.15;
  let first = -1, last = -1;
  for (let i = 0; i < sp.length; i++) { if (sp[i].v > th) { if (first < 0) first = i; last = i; } }
  if (first < 0 || last <= first) return 0;
  return Math.round(sp[last].t - sp[first].t);
}

// 1 腕（curve / glide の ON or OFF）を測って metrics を返す。
//   opts.curveOff / opts.glideOff … ?curve=0 / ?glidewalk=0 を付ける。
//   opts.wantExplore … 探索 L 字（PNG / §0a 用）。opts.wantMoves … 記録 moves（§g2a）。
//   opts.wantExploreStep … 探索 steps:1（§g2c）。
async function measureArm(browser, opts) {
  const parts = [];
  if (opts.curveOff) parts.push('curve=0');
  if (opts.glideOff) parts.push('glidewalk=0');
  const qs = parts.join('&');
  const result = { curveOff: !!opts.curveOff, glideOff: !!opts.glideOff };
  // B) 戦闘移動（受入の主サンプル）。glide 腕（wantMoves）だけレーンをピン留め、curve 腕は④従来の選び方。
  const pageB = await boot(browser, qs);
  await sleep(400);
  const cm = await sampleCombatMove(pageB, 6000, { pin: !!opts.wantMoves });
  if (cm.err) { await pageB.close(); throw new Error('combat sample failed: ' + cm.err); }
  const cA = analyze(cm.samples, 'a');
  result.combat = { jerk: boundaryJerk(cA.sp, 6), dwell: dwellMs(cA.sp, cA.vmax), vmax: cA.vmax,
    valleys: cA.valleys, turns: cA.turns, span: cA.span, movingFrac: cA.movingFrac,
    turnMs: movingSpanMs(cA.sp), samples: cm.samples.length, sp: cA.sp };
  // 記録 moves（§g2a・同じピン留めレーンで確定パスを 1 本）
  if (opts.wantMoves) {
    const rc = await sampleCombatMove(pageB, 0, { resolvingCapture: true });
    result.moves = (rc && Array.isArray(rc.moves)) ? rc.moves : null;
  }
  // 探索 steps:1（§g2c）
  if (opts.wantExploreStep) {
    const es = await sampleExploreStep(pageB);
    if (!es.err && es.samples) { const eA = analyze(es.samples, 'a');
      result.exploreStep = { valleys: eA.valleys, dwell: dwellMs(eA.sp, eA.vmax), vmax: eA.vmax, span: eA.span }; }
  }
  await pageB.close();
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

// §0/§1/§2 の assert（curve・フェーズ④。戦闘移動を主サンプルに curve ON vs OFF を比べる）。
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

// §g0/§g1/§g2 の assert（glide・フェーズ①。固定直線レーンで glide ON vs OFF を比べる）。
function runGlideAsserts(A) {
  const R = [];
  const add = (sec, name, pass, detail) => R.push({ sec, name, pass: !!pass, detail });
  const on = A.on, off = A.off, c = A.consts;
  const oc = on.combat, fc = off.combat;
  // §g0 装置
  add('g0a', 'glide combat サンプルが取れている（両腕とも span>0・同一ピン留めレーン）',
    (oc.span > 0 && fc.span > 0 && Math.abs(oc.span - fc.span) <= 2 && oc.turns === fc.turns),
    `on.span=${oc.span} off.span=${fc.span} on.turns=${oc.turns} off.turns=${fc.turns}`);
  add('g0b', 'glidewalkMode / GLIDE_CRUISE_PXMS / glide 分岐が実ファイルに在る',
    (c.hasGlidewalkMode && c.glideCruise != null && c.hasGlideBranch),
    `glidewalkMode=${c.hasGlidewalkMode} GLIDE_CRUISE_PXMS=${c.glideCruise} glideBranch=${c.hasGlideBranch}`);
  // §g1 ①の効き（glide ON＝既定）
  add('g1a', 'stop_valleys glide ON ≤ 1（OFF＝直線の谷が並ぶ）',
    (oc.valleys <= 1 && fc.valleys >= 2), `valleys ON=${oc.valleys} OFF=${fc.valleys}`);
  add('g1b', 'combat.turn_ms glide ON < OFF（途中の間と速さの脈動が消えて縮む）',
    (oc.turnMs > 0 && fc.turnMs > 0 && oc.turnMs < fc.turnMs), `turn_ms ON=${oc.turnMs} OFF=${fc.turnMs}`);
  add('g1c', 'vmax glide ON ≤ OFF × 1.1（巡航が現行ピークを超えない＝速くなっていない）',
    (oc.vmax <= fc.vmax * 1.1), `vmax ON=${oc.vmax.toFixed(4)} OFF=${fc.vmax.toFixed(4)} (OFF×1.1=${(fc.vmax * 1.1).toFixed(4)})`);
  // §g2 恒等（非退行）
  const movesEq = !!(on.moves && off.moves && on.moves.length > 0 && JSON.stringify(on.moves) === JSON.stringify(off.moves));
  add('g2a', '記録 moves（from/to/dur・tile 正規化）が glide ON=OFF（__simulResolving を触っていない）',
    movesEq, `on=${on.moves ? on.moves.length : '-'}件 off=${off.moves ? off.moves.length : '-'}件 equal=${movesEq}`);
  add('g2b', 'span / right_angle_turns が glide ON=OFF（着地タイル列＝論理が不変）',
    (Math.abs(oc.span - fc.span) <= 2 && oc.turns === fc.turns),
    `span ON=${oc.span} OFF=${fc.span} turns ON=${oc.turns} OFF=${fc.turns}`);
  const e1 = on.exploreStep, e0 = off.exploreStep;
  const escOk = !!(e1 && e0 && Math.abs(e1.dwell - e0.dwell) <= 25 && Math.abs(e1.valleys - e0.valleys) <= 1);
  add('g2c', '探索 steps:1 の dwell/valleys が glide ON=OFF（①が探索へ漏れていない＝§2-3）',
    escOk, `dwell ON=${e1 ? e1.dwell.toFixed(0) : '-'} OFF=${e0 ? e0.dwell.toFixed(0) : '-'} valleys ON=${e1 ? e1.valleys : '-'} OFF=${e0 ? e0.valleys : '-'}`);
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
    g.fillText('ダンジョンファイターズ — 動きの「角ばり」計測 (2026-12-22・素の速度)', 24, 30);

    speedPanel(40, 70, 880, 170, '① 探索フェーズ 主人公のワールド速さ（谷=1マスごとの止まり・?glidewalk=0）', d.explore.hero.sp, d.explore.hero.vmax, '#79c0ff',
      '止まりの谷=' + d.explore.hero.valleys + '回 / 直角ターン=' + d.explore.hero.turns + '回');
    speedPanel(40, 270, 880, 150, '② 探索フェーズ 仲間のワールド速さ', d.explore.ally.sp, d.explore.ally.vmax, '#7ee787',
      '止まりの谷=' + d.explore.ally.valleys + '回 / 直角ターン=' + d.explore.ally.turns + '回');
    if (d.combatOff) {
      speedPanel(40, 450, 880, 160, '③ 戦闘移動 glide OFF（?glidewalk=0）— 6タイル直線（谷＝タイル境界ごとに速さ0へ）', d.combatOff.sp, d.combatOff.vmax, '#ffa657',
        '止まりの谷=' + d.combatOff.valleys + '回 / turn_ms=' + d.combatOff.turnMs + 'ms');
    }
    if (d.combatOn) {
      speedPanel(40, 640, 880, 160, '④ 戦闘移動 glide ON（既定・フェーズ①）— 同じ直線を巡航で連結（谷が消える）', d.combatOn.sp, d.combatOn.vmax, '#ffd479',
        '止まりの谷=' + d.combatOn.valleys + '回 / turn_ms=' + d.combatOn.turnMs + 'ms');
    }
    trajPanel(40, 830, 880, 180, '⑤ 探索の軌跡（直角に折れる＝4方向パスの角）', [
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
        const expect = NEG_EXPECT[v] || [];
        const isGlide = expect.length && expect[0].charAt(0) === 'g';
        console.log('\n[measure] === 負のコントロール: ' + v + (isGlide ? ' (glide)' : ' (curve)') + ' ===');
        const consts = readIndexConsts(v);
        let R;
        if (isGlide) {
          const on  = await measureArm(browser, { glideOff: false, wantMoves: true, wantExploreStep: true });
          const off = await measureArm(browser, { glideOff: true,  wantMoves: true, wantExploreStep: true });
          R = runGlideAsserts({ on, off, consts });
        } else {
          const on  = await measureArm(browser, { curveOff: false, glideOff: true });
          const off = await measureArm(browser, { curveOff: true,  glideOff: true });
          on.consts = consts;
          R = runAsserts({ on, off });
        }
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

  // ── 本番（positive）: curve(④) と glide(①) を測って PNG + summary + assert ──
  try {
    CURRENT_MUT = null;
    const consts = readIndexConsts(null);
    // curve 腕（フェーズ④）: glide に食われないよう **?glidewalk=0** で per-tile ease を見る。
    console.log('[measure] curve ON 腕（既定 ease・?glidewalk=0）を測定…');
    const curveOn  = await measureArm(browser, { curveOff: false, glideOff: true, wantExplore: true });
    console.log('[measure] curve OFF 腕（?curve=0 & ?glidewalk=0）を測定…');
    const curveOff = await measureArm(browser, { curveOff: true,  glideOff: true });
    curveOn.consts = consts;
    const Rcurve = runAsserts({ on: curveOn, off: curveOff });
    // glide 腕（フェーズ①）: 固定直線レーンで glide ON（既定）vs OFF（?glidewalk=0）。
    console.log('[measure] glide ON 腕（既定・直線グライド）を測定…');
    const glideOn  = await measureArm(browser, { glideOff: false, wantMoves: true, wantExploreStep: true });
    console.log('[measure] glide OFF 腕（?glidewalk=0）を測定…');
    const glideOff = await measureArm(browser, { glideOff: true,  wantMoves: true, wantExploreStep: true });
    const Rglide = runGlideAsserts({ on: glideOn, off: glideOff, consts });

    const data = {
      explore: {
        hero: { sp: curveOn.exploreHero.sp, vmax: curveOn.exploreHero.vmax, valleys: curveOn.exploreHero.valleys, turns: curveOn.exploreHero.turns },
        ally: { sp: curveOn.exploreAlly.sp, vmax: curveOn.exploreAlly.vmax, valleys: curveOn.exploreAlly.valleys, turns: curveOn.exploreAlly.turns },
        heroPts: curveOn.exploreSamples.map(s => [s.px, s.py]),
        allyPts: curveOn.exploreSamples.map(s => [s.ax, s.ay]),
      },
      combatOff: { sp: glideOff.combat.sp, vmax: glideOff.combat.vmax, valleys: glideOff.combat.valleys, turnMs: glideOff.combat.turnMs },
      combatOn:  { sp: glideOn.combat.sp,  vmax: glideOn.combat.vmax,  valleys: glideOn.combat.valleys,  turnMs: glideOn.combat.turnMs },
    };
    const png = await plot(browser, data);
    const outPng = path.join(OUTDIR, 'smooth_motion_overview.png');
    fs.writeFileSync(outPng, png);

    const R = Rcurve.concat(Rglide);

    const summary = {
      consts: consts,
      curve: {
        on: { jerk: +curveOn.combat.jerk.toFixed(5), dwell_ms: Math.round(curveOn.combat.dwell), vmax: +curveOn.combat.vmax.toFixed(4), stop_valleys: curveOn.combat.valleys, right_angle_turns: curveOn.combat.turns, span: curveOn.combat.span },
        off: { jerk: +curveOff.combat.jerk.toFixed(5), dwell_ms: Math.round(curveOff.combat.dwell), vmax: +curveOff.combat.vmax.toFixed(4), stop_valleys: curveOff.combat.valleys, right_angle_turns: curveOff.combat.turns, span: curveOff.combat.span },
        explore_hero: { jerk: +curveOn.exploreHero.jerk.toFixed(5), dwell_ms: Math.round(curveOn.exploreHero.dwell), vmax: +curveOn.exploreHero.vmax.toFixed(4), stop_valleys: curveOn.exploreHero.valleys, right_angle_turns: curveOn.exploreHero.turns, span: curveOn.exploreHero.span },
      },
      glide: {
        on:  { turn_ms: glideOn.combat.turnMs,  vmax: +glideOn.combat.vmax.toFixed(4),  stop_valleys: glideOn.combat.valleys,  right_angle_turns: glideOn.combat.turns,  span: glideOn.combat.span,  moves: glideOn.moves ? glideOn.moves.length : null, explore_step: glideOn.exploreStep || null },
        off: { turn_ms: glideOff.combat.turnMs, vmax: +glideOff.combat.vmax.toFixed(4), stop_valleys: glideOff.combat.valleys, right_angle_turns: glideOff.combat.turns, span: glideOff.combat.span, moves: glideOff.moves ? glideOff.moves.length : null, explore_step: glideOff.exploreStep || null },
      },
      asserts: R.map(r => ({ sec: r.sec, pass: r.pass, detail: r.detail })),
      png: outPng,
    };
    fs.writeFileSync(path.join(OUTDIR, 'smooth_motion_summary.json'), JSON.stringify(summary, null, 2));
    console.log('\n[measure] === 数値サマリ ===');
    console.log(JSON.stringify(summary, null, 2));
    console.log('\n[measure] === 受入 assert（§0/§1/§2＝curve④ / §g0/§g1/§g2＝glide①）===');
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
