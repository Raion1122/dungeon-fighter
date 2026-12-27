#!/usr/bin/env node
/*
 * probe_combat_jitter.js — 戦闘中に「動いている人が前後に細かく震える / 1 コマで大きく跳ぶ」の受入 (戦闘版)
 * ════════════════════════════════════════════════════════════════════════════════
 *   2026-12-23 坂田さんの依頼: 公開ページ (main ac8097a) を heroAI を止めずに 1 コマずつ測ると、
 *   戦闘中に仲間が前後に最大約 9px 震える (1 人で 11 回)・1 コマで約 150px 跳ぶことがある。
 *   探索版 verify_explore_flicker.js (wt/20261223-130240) と同じ考え方で、戦闘のコマを数える。
 *
 * ■ 流し方
 *   廃坑 (goblin-mine・Lv10 = 仲間 3 人) を heroAI を止めずに素の速度で歩かせ、戦闘中のコマが
 *   SECS 秒 (既定 30) たまるまで記録する (戦闘は何回またいでもよい)。
 *
 * ■ 1 コマの取り方
 *   renderWorld を包み、描くときに使われたワールド座標 (playerX/Y・ally.x/y・enemy.x/y) を控え、
 *   ペイントの直前 (ResizeObserver の通知) に「最後に描かれた位置」を 1 コマとして取る。
 *   ⚠ 踏み込み (lunge)・待機の足踏みは transform (見た目だけ) なのでワールド座標には出ない = 数えない。
 *
 * ■ 書いた元 (既定オン・--notrace で切る)
 *   仲間と敵の x/y に「書かれたら呼び元を控える」印を付ける (ページの中だけ・index.html は変えない)。
 *   逆戻り / 跳びが出たコマで、そのコマと前のコマで誰が位置を書いたかを出す。
 *   主人公 (playerX は let 変数) は印を付けられないので位置だけ数える。
 *
 * ■ 数えるもの (主人公・仲間・敵それぞれ・戦闘中のコマだけ)
 *   (a) 逆戻り: 2px 以上の動きが、直前に動いた 3 コマ (150ms 以内) の 2px 以上の動きと逆向き (なす角 120° 超)。
 *       (止まっていたコマ = 位置が変わらないコマは数に入れない。PC が重いと滑りの step が回らないコマがあるため。)
 *       滑りは端で速さが 0 へ落ちるので、正当な折り返しは 2px 未満のコマを挟む。振れ幅も記録する。
 *   (b) 不正な跳び: 1 コマ 16px 以上。正当な跳びは理由をつけて除く:
 *       start = 開戦から 0.2 秒 (開戦の整列。?encglide=0 では瞬間移動)、
 *       hidden = 跳ぶ前か後のコマで姿が消えている (opacity<0.1。シャドウステップ・霧渡りは消えてから移る)、
 *       smooth = 滑りの続きでコマが落ちただけ (前のコマと同じ向き cos>0.8・前のコマの 3 倍以内・32px 未満)、
 *       hitch = PC が一瞬止まった (コマの間 60ms 超) 直後 2 コマの追いつき (32px 未満・同じ向き)、
 *       slowframe = コマの間が空いただけ (32px 未満・同じ向き・最後に動いたコマからの速さ [間は 50ms まで] ≤ 0.8px/ms)。
 *       (このコマで初めて描かれた人 = 前のコマに居ない人は比べようがないので数えない。)
 *   [参考] 重なりの押し出し (resolveUnitOverlaps だけが書いたコマの折り返し) は push として別に数えて出す
 *       (経路の押し通しで人のいるマスへ入ったあとの解消 = 別の仕組み。c1 には入れない)。
 *   合格: 戦闘のコマが SECS 秒以上・仲間 3 人・(a) 0 回・(b) 0 回 (全員)。
 *
 * ■ 使い方
 *   node tools/probe_combat_jitter.js [--qs "pace=0&glidewalk=0&curve=0"] [--rev <git rev>] [--secs 30]
 *        [--port 9141] [--seed 1234567] [--headful] [--dump out.json] [--notrace]
 *   --rev ac8097a  … index.html だけその版 (git show) を配る = 直す前の版で流す
 *   --negative     … --rev 既定 ac8097a で流し、**赤くなること**を確かめる (赤なら exit 0)
 *   --clickmove    … ?clickmove=1 を足し、主人公を tools/click_bot.js でクリックだけで敵へ進める (2026-12-27 クリック移動 2 回目)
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
const TRACE = !flag('notrace');
const CM = flag('clickmove');   // ★2026-12-27 クリック移動 2 回目
const clickBot = CM ? require('./click_bot') : null;
const PORT = parseInt(arg('port', '9141'), 10);
const QS   = [arg('qs', ''), CM ? 'clickmove=1' : ''].filter(Boolean).join('&');
const REV  = arg('rev', NEG ? 'ac8097a' : null);
const SECS = parseFloat(arg('secs', '30'));
const SEED = parseInt(arg('seed', '1234567'), 10);
const DUMP = arg('dump', null);
const MAX_TOTAL_MS = parseInt(arg('maxms', '240000'), 10);
const URL  = 'http://localhost:' + PORT;

const SLOW_PXMS = 0.8, JUMP_PX = 16, MOVE_PX = 2, BACK_WINDOW = 3, BACK_COS = -0.5,
      SMOOTH_COS = 0.8, SMOOTH_RATIO = 3, SMOOTH_MAX_PX = 32, START_GRACE_MS = 200,
      BACK_WINDOW_MS = 150, SLOW_GAP_CAP_MS = 50, HITCH_MS = 60;

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[cj] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[cj] ブラウザが見つかりません'); process.exit(2);
}
let REV_INDEX = null;
if (REV) {
  try { REV_INDEX = execFileSync('git', ['show', REV + ':index.html'], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }); }
  catch (e) { console.error('[cj] git show ' + REV + ':index.html に失敗: ' + e.message); process.exit(2); }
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
function seedSrc(seed) {
  return '(function(){var a=' + (seed >>> 0) + ';Math.random=function(){a|=0;a=(a+0x6D2B79F5)|0;' +
    'var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;' +
    'return ((t^(t>>>14))>>>0)/4294967296;};})();';
}

// ページに入れる記録係。
function installRecorder(trace) {
  const W = window;
  W.__cj = { frames: [], last: null, t0: performance.now(), on: true, writes: {}, encT0: null, encN: 0 };
  const C = W.__cj;
  // ── 書いた元の印 (仲間・敵の x/y)。index.html は変えない。
  const whoWrote = () => {
    // [0]Error [1]whoWrote [2]rec [3]set (この印) [4]〜 = 書いた元。「関数名:行」を 4 段まで。
    const st = (new Error().stack || '').split('\n').slice(4, 8);
    return st.map(s => { const m = s.match(/at (?:async )?(?:(\S+) \()?.*:(\d+):\d+\)?\s*$/); return m ? ((m[1] || 'anon') + ':' + m[2]) : s.trim(); }).join('<');
  };
  const wrap = (obj, key) => {
    if (!trace || !obj || obj.__cjWrapped) return;
    try {
      let vx = obj.x, vy = obj.y;
      const rec = (v, old) => {
        if (!C.on || v === old) return;
        const w = C.writes[key] = C.writes[key] || {};
        const k = whoWrote();
        w[k] = (w[k] || 0) + 1;
      };
      Object.defineProperty(obj, 'x', { configurable: true, enumerable: true, get() { return vx; }, set(v) { rec(v, vx); vx = v; } });
      Object.defineProperty(obj, 'y', { configurable: true, enumerable: true, get() { return vy; }, set(v) { rec(v, vy); vy = v; } });
      Object.defineProperty(obj, '__cjWrapped', { value: key, enumerable: false });
    } catch (e) {}
  };
  const orig = W.renderWorld;
  // 3 つ目の値 = 姿が見えているか (霧渡り・シャドウステップは消えてから移る = 見えない跳び)。
  const seen = (el) => { try { return (el.style.opacity !== '' && parseFloat(el.style.opacity) < 0.1) ? 0 : 1; } catch (e) { return 1; } };
  const snapUnits = () => {
    const u = { leader: [playerX, playerY, seen(player)] };
    for (let i = 0; i < allies.length; i++) { const a = allies[i]; if (a && a.alive && a.el) { wrap(a, 'ally' + i); u['ally' + i] = [a.x, a.y, seen(a.el)]; } }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]; if (!e) continue;
      wrap(e, 'enemy' + i);
      const el = enemyElements[i];
      if (e.alive && el && el.style.display !== 'none') u['enemy' + i] = [e.x, e.y, seen(el)];
    }
    return u;
  };
  W.renderWorld = function () {
    try { C.last = snapUnits(); } catch (e) {}
    return orig.apply(this, arguments);
  };
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;pointer-events:none;opacity:0;z-index:-1';
  document.body.appendChild(probe);
  // ⚠ ResizeObserver は 1 回の描画更新で 2 回以上来ることがある (PC が重いとき)。
  //   同じ rAF の回 (tick) のうちは 1 コマとして上書きし、時刻は rAF の時刻を使う (= 画面に出たコマの間隔)。
  let tickN = 0, tickT = 0;
  const ro = new ResizeObserver(() => {
    if (!C.on || !C.last) return;
    let enc = false; try { enc = !!encounterActive; } catch (e) {}
    let go = false; try { go = !!gameOver; } catch (e) {}
    const t = Math.round(tickT - C.t0);
    const L = C.frames[C.frames.length - 1];
    if (L && L.tick === tickN) {
      L.u = C.last; L.go = go ? 1 : 0;
      for (const k in C.writes) { const w = L.w[k] = L.w[k] || {}; for (const kk in C.writes[k]) w[kk] = (w[kk] || 0) + C.writes[k][kk]; }
      C.writes = {};
      return;
    }
    if (enc && C.encT0 == null) { C.encT0 = t; C.encN++; }
    if (!enc) C.encT0 = null;
    C.frames.push({ tick: tickN, t, enc: enc ? 1 : 0, encN: C.encN, sinceEnc: enc ? t - C.encT0 : -1, go: go ? 1 : 0, u: C.last, w: C.writes });
    C.writes = {};
  });
  ro.observe(probe);
  let flip = false;
  (function tick(now) { tickN++; tickT = (typeof now === 'number') ? now : performance.now(); flip = !flip; probe.style.width = (flip ? 2 : 1) + 'px'; requestAnimationFrame(tick); })();
}

function analyze(frames) {
  const out = { nFrames: frames.length, combatMs: 0, encounters: 0, members: {}, excluded: { start: 0, hidden: 0, smooth: 0, slowframe: 0, hitch: 0 }, events: [] };
  const hist = {};
  const ensure = (k) => (out.members[k] = out.members[k] || { back: 0, jump: 0, maxJump: 0, maxBack: 0, push: 0, frames: 0 });
  const cosOf = (ax, ay, bx, by) => { const p = Math.hypot(ax, ay) * Math.hypot(bx, by); return p > 0 ? (ax * bx + ay * by) / p : 0; };
  const encSeen = new Set();
  for (let i = 1; i < frames.length; i++) {
    const f = frames[i], g = frames[i - 1];
    const dt = f.t - g.t;
    const combat = f.enc && g.enc && !f.go;
    if (!combat) { for (const k in hist) hist[k].length = 0; continue; }
    encSeen.add(f.encN);
    out.combatMs += dt;
    const start = f.sinceEnc < START_GRACE_MS;
    const h1 = frames[i + 1] || null;
    for (const k of Object.keys(f.u)) {
      const m = ensure(k);
      const H = (hist[k] = hist[k] || []);
      if (!g.u[k]) { H.length = 0; continue; }
      const [x, y] = f.u[k], [x0, y0] = g.u[k];
      const dx = x - x0, dy = y - y0, d = Math.hypot(dx, dy);
      m.frames++;
      const ev = (kind, extra) => {
        if (out.events.length < 60) out.events.push(Object.assign({ t: f.t, dt, unit: k, kind, d: +d.toFixed(1),
          from: [+x0.toFixed(1), +y0.toFixed(1)], to: [+x.toFixed(1), +y.toFixed(1)],
          writers: f.w[k] || {}, prevWriters: g.w[k] || {} }, extra || {}));
      };
      if (d >= JUMP_PX) {
        const H0 = H[H.length - 1];
        const prevD = H0 ? Math.hypot(H0.dx, H0.dy) : 0;
        const nx = h1 && h1.u[k] ? h1.u[k] : null;
        const smooth = H0 && d < SMOOTH_MAX_PX && d <= SMOOTH_RATIO * prevD && cosOf(dx, dy, H0.dx, H0.dy) > SMOOTH_COS
          && (!nx || Math.hypot(nx[0] - x, nx[1] - y) < 0.5 || cosOf(dx, dy, nx[0] - x, nx[1] - y) > SMOOTH_COS);
        // コマの間: 前のコマで止まっていた (滑りの step がそのコマで回らなかった) ときは、最後に動いたコマからの時間 (上限 50ms) で割る。
        const dtMove = Math.max(dt, Math.min(SLOW_GAP_CAP_MS, f.t - (H0 ? H0.t : g.t)));
        const slow = !smooth && d < SMOOTH_MAX_PX && dtMove > 0 && (d / dtMove) <= SLOW_PXMS
          && (!H0 || cosOf(dx, dy, H0.dx, H0.dy) > SMOOTH_COS);
        const hidden = f.u[k][2] === 0 || g.u[k][2] === 0;
        // PC が一瞬止まった (コマの間が 60ms 超) 直後 2 コマの追いつき。32px 未満・向きが続くもの。
        const gPrev = frames[i - 2];
        const hitch = !smooth && !slow && d < SMOOTH_MAX_PX && (dt > HITCH_MS || (gPrev && (g.t - gPrev.t) > HITCH_MS))
          && (!H0 || cosOf(dx, dy, H0.dx, H0.dy) > SMOOTH_COS);
        if (start) out.excluded.start++;
        else if (hidden) out.excluded.hidden++;
        else if (smooth) out.excluded.smooth++;
        else if (slow) out.excluded.slowframe++;
        else if (hitch) out.excluded.hitch++;
        else { m.jump++; if (d > m.maxJump) m.maxJump = d; ev('jump'); }
        if (start || hidden) { H.length = 0; continue; }
      } else if (d > m.maxJump) m.maxJump = d;
      const wk = Object.keys(f.w[k] || {});
      const pushOnly = wk.length > 0 && wk.every(s => s.indexOf('resolveUnitOverlaps') >= 0);
      if (d >= MOVE_PX && !start) {
        for (let b = H.length - 1; b >= 0 && b >= H.length - BACK_WINDOW; b--) {
          const h = H[b];
          if (h && (f.t - h.t) <= BACK_WINDOW_MS && Math.hypot(h.dx, h.dy) >= MOVE_PX && cosOf(h.dx, h.dy, dx, dy) < BACK_COS) {
            // 重なりの押し出し (resolveUnitOverlaps) だけが書いたコマ = 別の仕組み (経路の押し通しで同じマスに入った後の解消)。
            //   今回の「滑りの二重書き」とは別なので c1 には入れず、push として別に数えて出す。
            if (pushOnly || h.pushOnly) {   // 押し出しのコマか、押し出しで動いた直後の折り返し
              m.push++; ev('push', { prev: +Math.hypot(h.dx, h.dy).toFixed(1) }); H.length = 0; break;
            }
            m.back++; if (d > m.maxBack) m.maxBack = d;
            ev('back', { prev: +Math.hypot(h.dx, h.dy).toFixed(1) });
            H.length = 0;   // 1 回の折り返しは 1 回と数える (戻ったあとの前進を重ねて数えない)
            break;
          }
        }
      }
      if (d > 0.01) { H.push({ dx, dy, t: f.t, pushOnly }); if (H.length > BACK_WINDOW) H.shift(); }
    }
  }
  out.encounters = encSeen.size;
  for (const k of Object.keys(out.members)) { out.members[k].maxJump = +out.members[k].maxJump.toFixed(2); out.members[k].maxBack = +out.members[k].maxBack.toFixed(2); }
  return out;
}

(async () => {
  const puppeteer = loadPuppeteer();
  const profile = require('./_pptr_profile')('df_cjitter_');
  console.log('[cj] serving ' + ROOT + ' :' + PORT + (REV ? ('  index.html=' + REV) : '') + (QS ? ('  ?' + QS) : '') + '  seed=' + SEED + (NEG ? '  (negative)' : ''));
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({
    executablePath: findBrowser(), headless: !HEADFUL, protocolTimeout: 180000,
    args: ['--user-data-dir=' + profile, '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  let res = null, hard = null, allFrames = null;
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
    await page.evaluateOnNewDocument(seedSrc(SEED));
    await page.goto(URL + '/index.html?diag=1&intel=0' + (QS ? '&' + QS : ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction("typeof buildNode === 'function' && typeof renderWorld === 'function' && window.__graphRun && document.getElementById('combatLog')", { timeout: 60000 });
    await page.evaluate(() => { try { if (!gameStarted) startGame(); } catch (e) {} });
    // 語り・選択を送る (heroAI は止めない)
    const nudge = () => page.evaluate(() => {
      try {
        const d = document.getElementById('choiceDialog');
        const open = !!(d && d.classList.contains('show'));
        if (open) { const b = d.querySelector('.choiceButtons button'); if (b) b.click(); }
        else if ((typeof narrationAwaitingBegin !== 'undefined' && narrationAwaitingBegin) || skillCheckActive || dialogPaused || narrationHold || !gameStarted)
          document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        const ov = document.getElementById('skillCheckOverlay');
        if (ov && ov.classList.contains('show')) { const rb = document.getElementById('scRollBtn'); if (rb) rb.click(); }
        return { gs: !!gameStarted, n: allies.filter(a => a && a.alive).length, go: !!gameOver };
      } catch (e) { return { err: String(e) }; }
    });
    let st = null;
    for (let i = 0; i < 60; i++) { st = await nudge(); if (st && st.gs) break; await sleep(200); }
    if (!st || !st.gs) throw new Error('ゲームが始まらない: ' + JSON.stringify(st));
    await page.evaluate(installRecorder, TRACE);
    const t0 = Date.now();
    let lastCheck = 0;
    while (Date.now() - t0 < MAX_TOTAL_MS) {
      if (CM && !(await page.evaluate(() => !!(encounterActive || encounterRunning)))) await clickBot.botStep(page, { mode: 'full' }, {});
      else await sleep(400);
      const s = await nudge();
      if (s && s.go) break;
      if (Date.now() - lastCheck > 4000) {
        lastCheck = Date.now();
        const cm = await page.evaluate(() => { let ms = 0; const F = window.__cj.frames; for (let i = 1; i < F.length; i++) if (F[i].enc && F[i - 1].enc) ms += F[i].t - F[i - 1].t; return ms; });
        if (cm >= SECS * 1000) break;
      }
    }
    const info = await page.evaluate(() => ({ frames: window.__cj.frames, nAllies: allies.filter(a => a && a.alive).length,
      mode: { simul: (typeof simulMode === 'function') ? simulMode() : null, pace: (typeof paceMode === 'function') ? paceMode() : null,
              glidewalk: (typeof glidewalkMode === 'function') ? glidewalkMode() : null, curve: (typeof curveMode === 'function') ? curveMode() : null,
              encglide: (typeof encGlideEnabled === 'function') ? encGlideEnabled() : null } }));
    allFrames = info.frames;
    res = analyze(info.frames);
    res.nAllies = info.nAllies; res.mode = info.mode; res.totalMs = Date.now() - t0;
    await page.close();
  } catch (e) { hard = e.message; console.error('[cj] ⛔ ' + e.message); }
  finally { try { await browser.close(); } catch (e) {} try { srv.close(); } catch (e) {} }
  if (DUMP && allFrames) fs.writeFileSync(DUMP, JSON.stringify(allFrames));
  if (!res) { console.error('[cj] 測定不能: ' + hard); process.exit(3); }

  const mem = res.members;
  const keys = Object.keys(mem).sort((a, b) => (a === 'leader' ? -1 : b === 'leader' ? 1 : a.localeCompare(b, 'en', { numeric: true })));
  const allyKeys = keys.filter(k => k.startsWith('ally'));
  const totBack = keys.reduce((s, k) => s + mem[k].back, 0);
  const totJump = keys.reduce((s, k) => s + mem[k].jump, 0);
  console.log('[cj] mode=' + JSON.stringify(res.mode) + ' 仲間=' + res.nAllies + ' コマ=' + res.nFrames + ' 計測=' + (res.totalMs / 1000).toFixed(1) + 's 戦闘=' + (res.combatMs / 1000).toFixed(1) + 's 戦闘の回数=' + res.encounters);
  for (const k of keys) console.log('  ' + k.padEnd(8) + ' 逆戻り=' + mem[k].back + ' (最大 ' + mem[k].maxBack + 'px) 跳び(≥' + JUMP_PX + 'px)=' + mem[k].jump + ' 最大の1コマ=' + mem[k].maxJump + 'px 戦闘のコマ=' + mem[k].frames + (mem[k].push ? ' [参考] 重なりの押し出しで戻った=' + mem[k].push : ''));
  console.log('  除いた跳び: ' + JSON.stringify(res.excluded) + (pageErrors.length ? '  pageerror=' + pageErrors.length + ' ' + pageErrors.slice(0, 3).join(' | ') : ''));
  const shown = res.events.slice(0, 16);
  for (const e of shown) console.log('  例 ' + JSON.stringify(e));
  const checks = [
    ['c0', '仲間 3 人・戦闘のコマ ' + SECS + ' 秒以上', res.nAllies >= 3 && allyKeys.length >= 3 && res.combatMs >= SECS * 1000],
    ['c1', '★逆戻り (≥' + MOVE_PX + 'px) 0 回 (主人公・仲間・敵とも)', totBack === 0],
    ['c2', '★不正な跳び (1 コマ ≥' + JUMP_PX + 'px) 0 回 (主人公・仲間・敵とも)', totJump === 0],
  ];
  for (const [id, name, ok] of checks) console.log((ok ? '  PASS ' : '  FAIL ') + '(' + id + ') ' + name);
  const bad = checks.filter(c => !c[2]).map(c => c[0]);
  console.log('[cj] ' + (checks.length - bad.length) + '/' + checks.length + ' PASS  逆戻り=' + totBack + ' 跳び=' + totJump);
  if (NEG) {
    if (bad.includes('c0')) { console.log('[cj] negative: 観測不足 (c0 赤) → 判定できない'); process.exit(3); }
    const red = bad.includes('c1') || bad.includes('c2');
    console.log('[cj] negative (index.html=' + REV + '): ' + (red ? '予告どおり赤 (OK)' : '赤くならなかった (NG)'));
    process.exit(red ? 0 : 1);
  }
  process.exit(bad.length ? 1 : 0);
})();
