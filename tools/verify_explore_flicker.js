#!/usr/bin/env node
/*
 * verify_explore_flicker.js — 探索で仲間が「一瞬だけ行き先に出て、元へ戻ってから滑り出す」ちらつきの受入
 * ════════════════════════════════════════════════════════════════════════════════
 *   依頼書: 実装依頼書/2026-12-23_smooth-motion-glideexplore.md §8-2（ちらつきの直し・フェーズ③に同梱）
 *
 * ■ なぜ別の検証か
 *   verify_simul_explore.js は heroAI を止めて盤面を握り、確定パスの「最終位置へのジャンプ」(大きな変位) を
 *   わざと除外して数える。だから今回のちらつき (確定パスの途中の座標が描画に出る) を見つけられない。
 *   ここでは heroAI を止めずに廃坑を実際に歩かせ (仲間 3 人・探索 30 秒以上)、**画面に出た 1 コマごと**に
 *   主人公と仲間の描画位置 (ワールド px) を記録して数える。
 *
 * ■ 1 コマの取り方
 *   renderWorld を包み、描くときに使われるワールド座標 (playerX/Y・ally.x/y) を控える。
 *   見た目の位置で描く版 (③) は renderWorld が自分をもう一段呼ぶので、その内側 (見た目へ差し替えた状態) を控える。
 *   (DOM の left/top から戻すと、拡大率 camZ≠1 のとき sprite の置き方 [SX(中心)−幅/2] のせいで正しく戻らない。)
 *   描画の直前 (ResizeObserver の通知 = rAF のあと・ペイントの前) に「最後に書かれた位置」を 1 コマとして取る
 *   = そのコマで実際に画面へ出た位置。
 *
 * ■ 数えるもの (主人公と仲間それぞれ)
 *   (a) 逆戻り: 4px 以上の動きが、直前 3 コマ以内の 4px 以上の動きと逆向き (なす角 120° 超)。
 *       滑りは端で速さが 0 へ落ちる (または同じ向きに続く) ので、正当な折り返しは 4px 未満のコマを挟む。
 *       角を曲がる (90°) は逆戻りに数えない。
 *   (b) 不正な跳び: 1 コマ 16px 以上。正当な跳びは理由をつけて除く:
 *       combat = 遭遇・戦闘中とその直後 1.5 秒 (開戦の整列・戦闘の動き)、node = マップ (MAPDEF) が替わった前後 1 秒、
 *       warp = 4 マス (384px) 以上の置き直し (救済の瞬間移動など・ちらつきは 1 マス)、boot = 計測の最初の 1 秒、
 *       smooth = 滑りの続きでコマが落ちただけ (前後のコマと同じ向き [cos>0.8]・前のコマの 3 倍以内・32px 未満)。
 *         ちらつき (行き先へ 1 マス近く飛んで戻る) は前のコマの何倍にもなり、向きも続かないのでここに入らない。
 *       slowframe = PC が重くコマの間が空いただけ (32px 未満・その間の速さ ≤ 0.8px/ms = 滑りの最速 0.49 の約 1.6 倍)。
 *         ちらつきは 1 コマで 1 マス (96px) 近く = 32px 以上なのでここにも入らない。
 *   合格: 探索のコマが 30 秒以上・(a) 0 回・(b) 0 回 (主人公・仲間 3 人とも)。
 *   (c) 見た目と本当の位置の差 (2026-12-24 見た目の位置の 1 回目で追加): 描いた位置と、そのコマの論理の位置 (playerX/Y・ally.x/y)
 *       の距離。探索のコマだけ。1.5 マス (144px) を超えたコマの数と最大を出す (合格条件 f3 = 超えたコマ 0)。
 *       ⚠ 仲間の論理の位置は確定パスで一瞬だけ最終のマスへ置かれるので、そのコマでは差が 1 マス前後になる (正しい)。
 *       ⚠ --negative / ?visexplore=0 では見た目 = 論理なので差は 0 (f3 は意味を持たない)。
 *   (d) 仲間ごとの追い方 (2026-12-25 3 回目 ?followvis で追加・ゲームの検証用シーム __followVisState があるときだけ):
 *       f4 動き出しのばらつき: 同じ瞬間 (50ms 以内) に追う先が動いた組で、並び順 1 人目と 3 人目の動き出しの差。中央値 ≥ 60ms。
 *       f5 遊びの中の揺れ: 前のコマも今のコマも「止まっている」印の仲間が、見た目の位置を少しでも動かしたコマ = 0。
 *       f6 最速: 仲間の見た目の 1 コマの速さの最大 ≤ 小走りの上限 0.55px/ms (+ 端数 0.01)。
 *       ⚠ ?followvis=0 では印が立たない (全員同じ追い方) ので f4〜f6 は参考の数だけ出し、合否に入れない。
 *   (e) 案か (2026-12-25): 遅れて動き出した仲間は追いつくまで小走り。その「追いつき中」(印 catchup) の仲間のコマは
 *       f3 の差から除き、別に最大を出す (1.5 マスを一時的に超えるのは依頼者の受け入れ済み)。f3 = 追いついたあとの差。
 *       f7 追いつきが終わる: 遅れて動き出した回数 (並び順 1・2 の動き出し) と追いついた回数の差が、最後の 1 組 (2 人) 以内。
 *       追いつくまでの時間 (中央値・最大) も出す。
 *
 * ■ 使い方
 *   node tools/verify_explore_flicker.js [--qs "visexplore=0"] [--rev <git rev>] [--secs 32] [--port 9131] [--headful]
 *   --rev 4fb4fdd     … index.html だけその版 (git show) を配る = 直す前の版で流す
 *   --negative        … 直す前の版で流し、**赤くなること**を確かめる (赤なら exit 0)。
 *                       --qs を付けたら今の index.html をその qs で (例 --negative --qs visexplore=0)、
 *                       付けなければ --rev 既定 4fb4fdd (main・見た目の位置の前) で流す。
 *   (2026-12-24: B の版 duet/20261223-130240 から持ってきて、見た目の位置 ?visexplore に合わせた。)
 *
 * exit 0=合格 (negative では予告どおり赤) / 1=不合格 (negative では空振り) / 2=環境不足 / 3=観測を作れなかった
 */
'use strict';

const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg  = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1] !== undefined) ? argv[i + 1] : d; };
const flag = (n) => argv.includes('--' + n);
const HEADFUL = flag('headful');
const NEG  = flag('negative');
const PORT = parseInt(arg('port', '9131'), 10);
const QS   = arg('qs', '');
const REV  = arg('rev', (NEG && !QS) ? '4fb4fdd' : null);
const SECS = parseFloat(arg('secs', '32'));
const DUMP = arg('dump', null);   // 診断用: 記録したコマを JSON で書き出す先
const MAX_TOTAL_MS = 180000;   // 戦闘が長引いても探索のコマが SECS 秒たまるまで待つ上限
const URL  = 'http://localhost:' + PORT;

const GAP_LIMIT_PX = 144;   // (c) 見た目と本当の位置の差の上限 = 1.5 マス
const SLOW_PXMS = 0.8, JUMP_PX = 16, MOVE_PX = 4, BACK_WINDOW = 3, WARP_PX = 384, BACK_COS = -0.5, SMOOTH_COS = 0.8, SMOOTH_RATIO = 3, SMOOTH_MAX_PX = 32, COMBAT_GRACE_MS = 1500, NODE_GRACE_MS = 1000, BOOT_MS = 1000;

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[vf] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[vf] ブラウザが見つかりません'); process.exit(2);
}
let REV_INDEX = null;
if (REV) {
  try { REV_INDEX = execFileSync('git', ['show', REV + ':index.html'], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }); }
  catch (e) { console.error('[vf] git show ' + REV + ':index.html に失敗: ' + e.message); process.exit(2); }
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
        if (u === '/index.html' && REV_INDEX) { res.setHeader('Content-Type', MIME['.html']); res.end(REV_INDEX); return; }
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

// ページに入れる記録係: renderWorld を包み、ペイント直前 (ResizeObserver) に最後の位置を 1 コマとして控える。
function installRecorder() {
  const W = window;
  W.__vf = { frames: [], last: null, mapGen: 0, lastMap: null, t0: performance.now(), on: true };
  const orig = W.renderWorld;
  const outerWillSwap = () => {
    // ③ の版: 見た目の層 / 確定の留めがあり、まだ差し替えていない外側の呼び出し = 内側で控えるので飛ばす
    try {
      if (typeof W.__visExpWillSwap === 'function') return !!W.__visExpWillSwap();   // 見た目の位置 (?visexplore) の版
      const vis = (typeof exploreGlideVis !== 'undefined' && exploreGlideVis) || (typeof exploreConfirmPin !== 'undefined' && exploreConfirmPin);
      return !!vis && typeof exploreGlideSwapDepth !== 'undefined' && exploreGlideSwapDepth === 0;
    } catch (e) { return false; }
  };
  W.renderWorld = function () {
    if (!outerWillSwap()) {
      try {
        const al = allies.filter(a => a && a.alive && a.el);
        W.__vf.last = { px: playerX, py: playerY, ax: al.map(a => a.x), ay: al.map(a => a.y), ids: al.map(a => allies.indexOf(a)) };
      } catch (e) {}
    }
    return orig.apply(this, arguments);
  };
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;pointer-events:none;opacity:0;z-index:-1';
  document.body.appendChild(probe);
  const ro = new ResizeObserver(() => {
    const v = W.__vf; if (!v.on || !v.last) return;
    let map = null; try { map = MAPDEF; } catch (e) {}
    if (map !== v.lastMap) { v.lastMap = map; v.mapGen++; }
    let enc = false; try { enc = !!(encounterActive || encounterRunning); } catch (e) {}
    let go = false; try { go = !!gameOver; } catch (e) {}
    const L = v.last;
    // (c) そのコマの論理の位置 (描画の外 = 差し替えていない) を一緒に控える
    let lg = null;
    try { lg = [playerX, playerY, L.ids.map(i => allies[i] ? allies[i].x : null), L.ids.map(i => allies[i] ? allies[i].y : null)]; } catch (e) {}
    // (d) 仲間ごとの追い方: そのコマで「止まっている」印 (L.ids の順に並べ直す)
    let rest = null, cat = null;
    try {
      if (typeof W.__followVisState === 'function') {
        const fs = W.__followVisState(), al = allies.filter(a => a && a.alive);
        rest = L.ids.map(i => { const j = al.indexOf(allies[i]); return j >= 0 ? fs.rest[j] : null; });
        if (fs.catchup) cat = L.ids.map(i => { const j = al.indexOf(allies[i]); return j >= 0 ? fs.catchup[j] : null; });
      }
    } catch (e) {}
    v.frames.push([Math.round(performance.now() - v.t0), L.px, L.py, L.ax.slice(), L.ay.slice(), L.ids.slice(), enc ? 1 : 0, v.mapGen, go ? 1 : 0, lg, rest, cat]);
  });
  ro.observe(probe);
  let flip = false;
  (function tick() { flip = !flip; probe.style.width = (flip ? 2 : 1) + 'px'; requestAnimationFrame(tick); })();
}

function analyze(frames) {
  // frames: [t, px, py, ax[], ay[], ids[], enc, mapGen, gameOver]
  const out = { nFrames: frames.length, exploreMs: 0, members: {}, excluded: { combat: 0, node: 0, warp: 0, boot: 0, smooth: 0, slowframe: 0 }, smoothMax: 0, examples: [],
    gap: { max: 0, over: 0, overMax: 0, frames: 0, catchMax: 0, catchFrames: 0 }, restShake: 0, restShakeMax: 0, restWarp: 0, restFrames: 0 };
  let lastCombatT = -1e9, lastNodeT = -1e9, prevGen = null;
  const hist = {};   // key → [{dx,dy}] 直近の動き
  const ensure = (k) => (out.members[k] = out.members[k] || { back: 0, jump: 0, maxJump: 0, frames: 0 });
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (f[6]) lastCombatT = f[0];
    if (prevGen !== null && f[7] !== prevGen) lastNodeT = f[0];
    prevGen = f[7];
    if (i === 0) continue;
    const g = frames[i - 1];
    const dt = f[0] - g[0];
    const inCombat = f[6] || g[6] || (f[0] - lastCombatT) < COMBAT_GRACE_MS;
    const nodeNear = (f[0] - lastNodeT) < NODE_GRACE_MS;
    const boot = f[0] < BOOT_MS;
    const explore = !inCombat && !nodeNear && !boot && !f[8];
    if (explore) out.exploreMs += dt;
    if (explore && f[10] && g[10]) {   // (d) 遊びの中の揺れ: 前も今も止まっている印の仲間が動いたコマ
      for (let u = 0; u < f[5].length; u++) {
        const j = g[5].indexOf(f[5][u]);
        if (j < 0 || f[10][u] !== 1 || g[10][j] !== 1) continue;
        out.restFrames++;
        const dm = Math.hypot(f[3][u] - g[3][j], f[4][u] - g[4][j]);
        // 4 マス以上の置き直し (救済の瞬間移動などで見た目を論理へ置き直したコマ) は揺れではない = (b) の warp と同じ扱いで別に数える
        if (dm >= WARP_PX) { out.restWarp++; continue; }
        if (dm > 0) { out.restShake++; if (dm > out.restShakeMax) out.restShakeMax = +dm.toFixed(2); }
      }
    }
    if (explore && f[9]) {   // (c) 見た目と本当の位置の差
      const lg = f[9];
      const gs = [Math.hypot(f[1] - lg[0], f[2] - lg[1])];
      let anyCatch = false;
      for (let u = 0; u < f[5].length; u++) if (lg[2][u] != null) {
        const gu = Math.hypot(f[3][u] - lg[2][u], f[4][u] - lg[3][u]);
        if (f[11] && f[11][u] === 1) { anyCatch = true; if (gu > out.gap.catchMax) out.gap.catchMax = +gu.toFixed(1); continue; }   // (e) 追いつき中
        gs.push(gu);
      }
      if (anyCatch) out.gap.catchFrames++;
      const gm = Math.max.apply(null, gs);
      out.gap.frames++;
      if (gm > out.gap.max) out.gap.max = +gm.toFixed(1);
      if (gm > GAP_LIMIT_PX) { out.gap.over++; if (gm > out.gap.overMax) out.gap.overMax = +gm.toFixed(1); }
    }
    const h1 = frames[i + 1] || null;
    const units = [['leader', f[1], f[2], g[1], g[2], h1 ? h1[1] : null, h1 ? h1[2] : null]];
    for (let u = 0; u < f[5].length; u++) {
      const j = g[5].indexOf(f[5][u]);
      if (j < 0) continue;
      const n = h1 ? h1[5].indexOf(f[5][u]) : -1;
      units.push(['ally' + f[5][u], f[3][u], f[4][u], g[3][j], g[4][j], n >= 0 ? h1[3][n] : null, n >= 0 ? h1[4][n] : null]);
    }
    const cosOf = (ax, ay, bx, by) => { const p = Math.hypot(ax, ay) * Math.hypot(bx, by); return p > 0 ? (ax * bx + ay * by) / p : 0; };
    for (const [k, x, y, x0, y0, x1, y1] of units) {
      if (x == null || x0 == null) continue;
      const m = ensure(k);
      const dx = x - x0, dy = y - y0, d = Math.hypot(dx, dy);
      const H = (hist[k] = hist[k] || []);
      if (!explore) { H.length = 0; if (d >= JUMP_PX) out.excluded[boot ? 'boot' : (inCombat ? 'combat' : 'node')]++; continue; }
      m.frames++;
      if (d >= WARP_PX) { out.excluded.warp++; H.length = 0; continue; }
      const H0 = H[H.length - 1];
      const prevD = H0 ? Math.hypot(H0.dx, H0.dy) : 0;
      const smooth = d >= JUMP_PX && H0 && x1 != null && d < SMOOTH_MAX_PX && d <= SMOOTH_RATIO * prevD
        && cosOf(dx, dy, H0.dx, H0.dy) > SMOOTH_COS && (Math.hypot(x1 - x, y1 - y) < 0.5 || cosOf(dx, dy, x1 - x, y1 - y) > SMOOTH_COS);
      const slow = !smooth && d >= JUMP_PX && d < SMOOTH_MAX_PX && dt > 0 && (d / dt) <= SLOW_PXMS;
      if (smooth || slow) { out.excluded[smooth ? 'smooth' : 'slowframe']++; if (d > out.smoothMax) out.smoothMax = +d.toFixed(2); }
      else if (d >= JUMP_PX) {
        m.jump++; if (d > m.maxJump) m.maxJump = d;
        if (out.examples.length < 12) out.examples.push({ t: f[0], dt, unit: k, kind: 'jump', d: +d.toFixed(1) });
      } else if (d > m.maxJump) m.maxJump = d;
      if (d >= MOVE_PX) {
        for (let b = H.length - 1; b >= 0 && b >= H.length - BACK_WINDOW; b--) {
          const h = H[b];
          if (h && Math.hypot(h.dx, h.dy) >= MOVE_PX && cosOf(h.dx, h.dy, dx, dy) < BACK_COS) {
            m.back++;
            if (out.examples.length < 12) out.examples.push({ t: f[0], dt, unit: k, kind: 'back', d: +d.toFixed(1), prev: +Math.hypot(h.dx, h.dy).toFixed(1) });
            break;
          }
        }
      }
      H.push({ dx, dy }); if (H.length > BACK_WINDOW) H.shift();
    }
  }
  for (const k of Object.keys(out.members)) out.members[k].maxJump = +out.members[k].maxJump.toFixed(2);
  return out;
}

(async () => {
  const puppeteer = loadPuppeteer();
  const profile = require('./_pptr_profile')('df_flicker_');
  console.log('[vf] serving ' + ROOT + ' :' + PORT + (REV ? ('  index.html=' + REV) : '') + (QS ? ('  ?' + QS) : '') + (NEG ? '  (negative)' : ''));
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
    await page.evaluateOnNewDocument(() => {
      try {
        [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
        sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
        sessionStorage.removeItem('dragonfighters.generatedScenario');
        localStorage.setItem('dragonfighters.prologueSeen', '1');
        localStorage.setItem('dragonfighters.xp', '45000');   // Lv10 → 仲間が満員 (3 人)
      } catch (e) {}
    });
    await page.goto(URL + '/index.html?diag=1&intel=0' + (QS ? '&' + QS : ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction("typeof buildNode === 'function' && typeof renderWorld === 'function' && window.__graphRun && document.getElementById('combatLog')", { timeout: 60000 });
    await page.evaluate(() => { try { if (!gameStarted) startGame(); } catch (e) {} });
    // 開始の語り・入口の選択を送る (heroAI は止めない)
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
    await page.evaluate(installRecorder);
    const t0 = Date.now();
    let exploreMs = 0;
    while (Date.now() - t0 < MAX_TOTAL_MS) {
      await sleep(400);
      await nudge();
      if (Date.now() - t0 > (SECS * 1000) && ((Date.now() - t0) % 4000) < 450) {
        const fr = await page.evaluate(() => window.__vf.frames);
        exploreMs = analyze(fr).exploreMs;
        if (exploreMs >= SECS * 1000) break;
      }
    }
    const info = await page.evaluate(() => ({ frames: window.__vf.frames, nAllies: allies.filter(a => a && a.alive).length,
      mode: { simulexplore: (typeof simulExploreMode === 'function') ? simulExploreMode() : null, glideexplore: (typeof glideExploreMode === 'function') ? glideExploreMode() : null,
              visexplore: (typeof visExploreMode === 'function') ? visExploreMode() : null,
              followvis: (typeof followVisMode === 'function') ? followVisMode() : null },
      follow: (typeof window.__followVisState === 'function') ? window.__followVisState() : null }));
    if (DUMP) fs.writeFileSync(DUMP, JSON.stringify(info.frames));
    res = analyze(info.frames);
    res.nAllies = info.nAllies; res.mode = info.mode; res.totalMs = Date.now() - t0; res.follow = info.follow;
    await page.close();
  } catch (e) { hard = e.message; console.error('[vf] ⛔ ' + e.message); }
  finally { try { await browser.close(); } catch (e) {} try { srv.close(); } catch (e) {} }
  if (!res) { console.error('[vf] 測定不能: ' + hard); process.exit(3); }

  const mem = res.members;
  const allies = Object.keys(mem).filter(k => k !== 'leader');
  const totBack = Object.values(mem).reduce((s, m) => s + m.back, 0);
  const totJump = Object.values(mem).reduce((s, m) => s + m.jump, 0);
  console.log('[vf] mode=' + JSON.stringify(res.mode) + ' 仲間=' + res.nAllies + ' コマ=' + res.nFrames + ' 計測=' + (res.totalMs / 1000).toFixed(1) + 's 探索=' + (res.exploreMs / 1000).toFixed(1) + 's');
  for (const k of ['leader'].concat(allies)) if (mem[k]) console.log('  ' + k.padEnd(7) + ' 逆戻り=' + mem[k].back + ' 跳び(≥' + JUMP_PX + 'px)=' + mem[k].jump + ' 最大の1コマ=' + mem[k].maxJump + 'px 探索のコマ=' + mem[k].frames);
  console.log('  除いた跳び: ' + JSON.stringify(res.excluded) + ' (smooth/slowframe の最大 ' + res.smoothMax + 'px)' + (pageErrors.length ? '  pageerror=' + pageErrors.length : ''));
  if (res.examples.length) console.log('  例: ' + JSON.stringify(res.examples));
  console.log('  追いつき中の差: 最大=' + res.gap.catchMax + 'px (' + (res.gap.catchMax / 96).toFixed(2) + 'マス) 追いつき中の仲間がいたコマ=' + res.gap.catchFrames);
  console.log('  見た目と本当の位置の差 (追いついたあと): 最大=' + res.gap.max + 'px (' + (res.gap.max / 96).toFixed(2) + 'マス) ' + GAP_LIMIT_PX + 'px 超のコマ=' + res.gap.over + (res.gap.over ? (' (その最大 ' + res.gap.overMax + 'px)') : '') + ' / 探索のコマ=' + res.gap.frames);
  // (d) 動き出しのばらつき: 追う先が動いた時刻 (tc) が 50ms 以内の組ごとに、並び順 0 と 2 の動き出しの差
  const fol = res.follow;
  let spreads = [], delays = {};
  if (fol && fol.log) {
    const L = fol.log.slice().sort((a, b) => a.tc - b.tc);
    for (const e of L) (delays[e.i] = delays[e.i] || []).push(e.ts - e.tc);
    let grp = [];
    const flush = () => {
      const a0 = grp.find(e => e.i === 0), a2 = grp.find(e => e.i === 2);
      if (a0 && a2) spreads.push(a2.ts - a0.ts);
      grp = [];
    };
    for (const e of L) { if (grp.length && e.tc - grp[0].tc > 50) flush(); grp.push(e); }
    flush();
  }
  const med = (a) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const fvOn = !!(fol && fol.mode === 'on');
  if (fol) {
    console.log('  仲間ごとの追い方 (followvis=' + fol.mode + '): 動き出しの組=' + spreads.length + ' 1人目→3人目の差 中央値=' + med(spreads) + 'ms 最小=' + (spreads.length ? Math.min.apply(null, spreads) : null) + 'ms 最大=' + (spreads.length ? Math.max.apply(null, spreads) : null) + 'ms');
    console.log('    並び順ごとの遅れ (中央値 ms): ' + Object.keys(delays).map(k => k + '=' + med(delays[k]) + ' (n=' + delays[k].length + ')').join(' '));
    const CL = fol.catchLog || [], late = (fol.log || []).filter(e => e.i > 0).length, durs = CL.map(e => e.t1 - e.t0);
    console.log('    追いつき: 遅れて動き出した=' + late + ' 追いついた=' + CL.length + ' かかった時間 中央値=' + med(durs) + 'ms 最大=' + (durs.length ? Math.max.apply(null, durs) : null) + 'ms');
    res.catchLate = late; res.catchDone = CL.length;
    console.log('    遊びの中の揺れ=' + res.restShake + (res.restShake ? ' (最大 ' + res.restShakeMax + 'px)' : '') + ' 置き直し (4 マス以上・除いた)=' + res.restWarp + ' (止まっている仲間のコマ ' + res.restFrames + ')  仲間の最速=' + (+fol.vmax).toFixed(3) + 'px/ms');
  }
  const checks = [
    ['f0', '仲間 3 人・探索のコマ ' + SECS + ' 秒以上', res.nAllies >= 3 && allies.length >= 3 && res.exploreMs >= SECS * 1000],
    ['f1', '★逆戻り 0 回 (主人公・仲間とも)', totBack === 0],
    ['f2', '★不正な跳び (1 コマ ≥' + JUMP_PX + 'px) 0 回 (主人公・仲間とも)', totJump === 0],
    ['f3', '見た目と本当の位置の差 ≤ ' + GAP_LIMIT_PX + 'px (1.5 マス) のコマだけ (追いついたあと)', res.gap.over === 0],
  ];
  if (fvOn) checks.push(
    ['f4', '動き出しのばらつき (1 人目と 3 人目) 中央値 ≥ 60ms', spreads.length > 0 && med(spreads) >= 60],
    ['f5', '遊びの中の揺れ 0 (止まっている仲間のコマ ' + res.restFrames + ')', res.restFrames > 0 && res.restShake === 0],
    ['f6', '仲間の最速 ≤ 小走りの上限 0.55px/ms', fol.vmax <= 0.56],
    ['f7', '遅れて動き出した仲間が追いつく (追いついていないのは最後の 1 組まで)', res.catchLate - res.catchDone <= 2]);
  for (const [id, name, ok] of checks) console.log((ok ? '  PASS ' : '  FAIL ') + '(' + id + ') ' + name);
  const bad = checks.filter(c => !c[2]).map(c => c[0]);
  console.log('[vf] ' + (checks.length - bad.length) + '/' + checks.length + ' PASS  逆戻り=' + totBack + ' 跳び=' + totJump + ' 差の最大=' + res.gap.max + 'px');
  if (NEG) {
    if (bad.includes('f0')) { console.log('[vf] negative: 観測不足 (f0 赤) → 判定できない'); process.exit(3); }
    const red = bad.includes('f1') || bad.includes('f2');
    console.log('[vf] negative (index.html=' + (REV || 'working') + (QS ? ' ?' + QS : '') + '): ' + (red ? '予告どおり赤 (OK)' : '赤くならなかった (NG)'));
    process.exit(red ? 0 : 1);
  }
  process.exit(bad.length ? 1 : 0);
})();
