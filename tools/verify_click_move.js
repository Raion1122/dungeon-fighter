#!/usr/bin/env node
/*
 * verify_click_move.js — 探索のクリック移動 1 回目「クリックで歩く芯」の受け入れ
 * ════════════════════════════════════════════════════════════════════════════════
 *   設計書: dev-meetings/2026-12-26_click-to-move.md §4 の 1 回目（12/26 決定・判断 7 は う）。
 *   本番 index.html を実 Chrome（puppeteer-core）・http 配信で ?clickmove=1 で開き、
 *   page.mouse.click（isTrusted=true のクリック）で床を押して確かめる。
 *
 *   (0)  スイッチ: ?clickmove=1 で ON・クエリ無しで写しが効く・?clickmove=0 で OFF に戻る・既定は OFF（検証の口も無い）
 *   (1)  床を押すとそのマスに着く（1 マスずつ隣へ歩く・着いたら行き先が消える）
 *   (2)  途中で押し直すと行き先が変わる・今の 1 マスを歩き終えた所から曲がる（1 マスの途中で折り返さない）
 *   (3)  壁・見ていない床（霧）・閉じた扉を押すと、いちばん近い「届く・見た床」まで歩く
 *   (4)  判定パネル・選択・羊皮紙・パーティの札・撤退ボタン・ログ枠を押しても歩かない。
 *        選択を閉じた直後 500ms は床を押しても歩かない（過ぎたら歩く）。判定パネルが出ている間に押した床へは、閉じたあと歩く
 *   (5)  10 秒立っていても揺れ 0・ワープ 0（足踏みの検知を数えない）
 *   (6)  isTrusted=false のクリック（道具の合成クリック）では歩かない
 *   (P1) 行き先が無ければ、落とし物を自動で取りに行く（判断 7 う）
 *   (P2) 敵が見えていれば取りに行かない（決まり (1)）
 *   (P3) 取りに行く途中で押すと押した床が先・残りは着いたあとに取る（決まり (2)）
 *
 *   負のコントロール（配信時のソースだけを 1 か所壊す・ディスクは無改変）:
 *     --negative idleguard … 足踏みの検知を戻す（クリック待ちでも数える）→ (5) が赤
 *     --negative anytarget … 許す相手を外す（どこを押しても歩く）→ (4) が赤
 *
 *   ⚠ 敵の邪魔を除くため、検証のページの中だけで detectEngaged / findNearestAliveEnemy / checkAutoAttack を空にし、
 *     探索判定・罠を空にする（measure_smooth_motion と同じ流儀）。敵の計算そのものには触れない。
 *   使い方: node tools/verify_click_move.js [--headful] [--port 9141] [--negative idleguard|anytarget] [--shot <png>]
 *   exit 0=全部緑（negative は予告どおり赤）/ 1=赤 / 2=環境不足 / 3=計測を作れなかった
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : d; };
const flag = (n) => argv.includes('--' + n);
const HEADFUL = flag('headful');
const PORT = parseInt(arg('port', '9141'), 10);
const URL = 'http://localhost:' + PORT;
const SHOT = arg('shot', null);

const MUT = {
  idleguard: [['if (moved || heroTurnPause > 0 || (__cm && clickMoveIdleTick)) heroStuckTicks = 0;', 'if (moved || heroTurnPause > 0) heroStuckTicks = 0;']],
  anytarget: [['function clickMoveTargetAllowed(t) {\n      if (!t) return false;', 'function clickMoveTargetAllowed(t) {\n      return true;']],
};
const NEG_EXPECT = { idleguard: ['5'], anytarget: ['4'] };
const NEG = arg('negative', null);
if (NEG && !MUT[NEG]) { console.error('unknown negative: ' + NEG); process.exit(2); }

function transformSource(src) {
  if (!NEG) return src;
  let out = src.replace(/\r\n/g, '\n');
  for (const [from, to] of MUT[NEG]) {
    if (out.indexOf(from) < 0) throw new Error('mutation anchor not found [' + NEG + ']: ' + from);
    out = out.split(from).join(to);
  }
  return out;
}
function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[click] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[click] ブラウザが見つかりません'); process.exit(2);
}
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        let u = decodeURIComponent(req.url.split('?')[0]);
        if (u === '/') u = '/index.html';
        const fp = path.join(ROOT, u);
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end('404'); return; }
        res.setHeader('Cache-Control', 'no-store');
        if (u === '/index.html' && NEG) { res.setHeader('Content-Type', MIME['.html']); res.end(transformSource(fs.readFileSync(fp, 'utf8'))); return; }
        res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.statusCode = 500; res.end('500 ' + ((e && e.message) || e)); }
    });
    srv.on('error', reject);
    srv.listen(port, () => resolve(srv));
  });
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function newPage(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('  PAGEERROR ' + e.message));
  await page.evaluateOnNewDocument(() => {
    try {
      if (!sessionStorage.getItem('__cmBooted')) {
        [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
        sessionStorage.setItem('__cmBooted', '1');
      }
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '45000');   // Lv10 → 仲間 3 人
    } catch (e) {}
  });
  return page;
}
async function boot(page, qs) {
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
}
async function settle(page) {
  let quiet = 0, last = null;
  for (let i = 0; i < 100 && quiet < 4; i++) {
    last = await page.evaluate(() => {
      try {
        const d = document.getElementById('choiceDialog');
        const open = !!(d && d.classList.contains('show'));
        if (open) { const b = d.querySelector('.choiceButtons button'); if (b) b.click(); }
        else if (skillCheckActive || dialogPaused || narrationHold || narrationPlaying) document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        return { open, sca: !!skillCheckActive, dp: !!dialogPaused, nh: !!narrationHold, np: !!narrationPlaying, enc: !!(encounterActive || encounterRunning), sl: !!heroSliding };
      } catch (e) { return { err: String(e) }; }
    });
    quiet = (last && !last.open && !last.sca && !last.dp && !last.nh && !last.np && !last.enc && !last.sl) ? quiet + 1 : 0;
    await sleep(250);
  }
  if (quiet < 4) throw new Error('探索が静まらない: ' + JSON.stringify(last));
}
// 検証のページの中だけで、敵の邪魔・探索判定・罠を外す（敵の計算そのものは変えない）。記録係も置く。
async function neutralize(page) {
  await page.evaluate(() => {
    window.detectEngaged = () => [];
    window.findNearestAliveEnemy = () => null;
    // 遭遇を止めたので、近くの敵への自動の素振り (checkAutoAttack・170px 以内) も止める (本番では先に遭遇になる距離)
    window.checkAutoAttack = () => {};
    window.runRoomSearchCheck = () => {}; window.runTrapDisarmCheck = () => {}; window.checkTrapTrigger = () => {};
    if (!window.__cmAw) {
      // 1 マスの中身の待ち (await する関数) の出入りを数える (止まったときにどこで待っているかを見るため・動きは変えない)
      window.__cmAw = {};
      for (const n of ['glideExpWaitHero', 'waitSkillCheckIdle', 'exploreAllyTurn', 'exploreEnemyTurn', 'sleepMs', 'slideAnim']) {
        const f = window[n]; if (typeof f !== 'function') continue;
        const c = window.__cmAw[n] = { in: 0, out: 0, lastIn: 0 };
        window[n] = function () { c.in++; c.lastIn = Math.round(performance.now()); const r = f.apply(this, arguments); if (r && typeof r.then === 'function') r.then(() => { c.out++; }, () => { c.out++; }); else c.out++; return r; };
      }
    }
    if (!window.__cmRec) {
      const T = TILE_SIZE;
      const rec = { tiles: [], wiggle: 0, stuckMax: 0, jumps: [] };
      window.__cmRec = rec;
      const ow = window.heroWiggle;
      window.heroWiggle = function () { rec.wiggle++; return ow.apply(this, arguments); };
      let lx = playerX, ly = playerY;
      setInterval(() => {
        const t = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
        const l = rec.tiles[rec.tiles.length - 1];
        if (!l || l[0] !== t[0] || l[1] !== t[1]) rec.tiles.push([t[0], t[1], Math.round(performance.now())]);
        if (heroStuckTicks > rec.stuckMax) rec.stuckMax = heroStuckTicks;
        const d = Math.hypot(playerX - lx, playerY - ly);
        if (d > T * 1.05) rec.jumps.push([Math.round(d), Math.round(performance.now())]);
        lx = playerX; ly = playerY;
      }, 10);
    }
  });
}
const heroTile = (page) => page.evaluate(() => [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)]);
// 主人公から幅優先で届く床を集め、画面に見えていて、押すと body など許す相手に当たる床を返す（テスト側で独立に組む）
async function candidates(page, opt) {
  return page.evaluate((opt) => {
    const T = TILE_SIZE;
    const s = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
    const occ = new Set();
    for (const e of enemies) if (e && e.alive) occ.add(Math.floor((e.x + e.def.displaySize / 2) / T) + ',' + Math.floor((e.y + e.def.displaySize / 2) / T));
    for (const a of allies) if (a && a.alive) occ.add(Math.floor((a.x + a.def.displaySize / 2) / T) + ',' + Math.floor((a.y + a.def.displaySize / 2) / T));
    const dist = new Map(); dist.set(s[0] + ',' + s[1], 0);
    let cur = [s]; const out = [];
    while (cur.length) {
      const nx = [];
      for (const [x, y] of cur) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const a = x + dx, b = y + dy, k = a + ',' + b;
        if (dist.has(k) || isTileWall(a, b)) continue;
        dist.set(k, dist.get(x + ',' + y) + 1); nx.push([a, b]);
      }
      cur = nx;
    }
    const scr = (tx, ty) => [((tx * T + T / 2) - camX) * camZ, ((ty * T + T / 2) - camY) * camZ];
    const okEl = (el) => !!el && (el === document.body || el === document.documentElement || !!(el.closest && el.closest('#nodeLayer') && !el.closest('.exitArrow,.exitHint')));
    for (const [k, d] of dist) {
      const [tx, ty] = k.split(',').map(Number);
      if (d < opt.min || d > opt.max) continue;
      if (!visitedTiles.has(ty * 100 + tx)) continue;
      if (occ.has(k)) continue;
      const [sx, sy] = scr(tx, ty);
      if (sx < 40 || sy < 40 || sx > innerWidth - 40 || sy > innerHeight - 40) continue;
      if (!okEl(document.elementFromPoint(sx, sy))) continue;
      out.push({ tx, ty, d, sx: Math.round(sx), sy: Math.round(sy) });
    }
    return { start: s, list: out };
  }, opt);
}
async function screenOf(page, tx, ty) {
  return page.evaluate((tx, ty) => { const T = TILE_SIZE; return [Math.round(((tx * T + T / 2) - camX) * camZ), Math.round(((ty * T + T / 2) - camY) * camZ)]; }, tx, ty);
}
const LAST_FAIL = [];
async function stateDump(page) {
  return page.evaluate(() => { const s = window.__clickMoveState(); return { dest: s.dest, idle: s.idle, t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)],
    sca: skillCheckActive, dp: dialogPaused, nh: narrationHold, np: narrationPlaying, sl: heroSliding, enc: encounterActive || encounterRunning, ally: exploreAllyTurnRunning, en: exploreEnemyTurnRunning,
    atk: attackActive, bl: isBacklineInPosition(), pause: heroTurnPause, ph: currentPhase, path: heroPath.length, goal: heroPathGoal, detour: heroDetourWaitTicks, now: Math.round(performance.now()), px: [Math.round(playerX), Math.round(playerY)], tiles: window.__cmRec.tiles.slice(-8), allyT: allies.filter(a => a && a.alive).map(a => [Math.floor((a.x + a.def.displaySize / 2) / TILE_SIZE), Math.floor((a.y + a.def.displaySize / 2) / TILE_SIZE)]), aw: Object.fromEntries(Object.entries(window.__cmAw || {}).filter(([k, v]) => v.in !== v.out)), log: s.log.slice(-3) }; });
}
async function waitArrive(page, tx, ty, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const st = await page.evaluate(() => ({ t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], sl: !!heroSliding, s: window.__clickMoveState ? window.__clickMoveState() : null }));
    if (st.t[0] === tx && st.t[1] === ty && !st.sl && st.s && !st.s.dest) return true;
    await sleep(60);
  }
  const d = await stateDump(page);
  LAST_FAIL.push({ want: [tx, ty], ms, d });
  console.log('  [着かない] 行き先=' + tx + ',' + ty + ' ' + ms + 'ms 様子=' + JSON.stringify(d));
  return false;
}
async function waitIdle(page, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const st = await page.evaluate(() => ({ sl: !!heroSliding, s: window.__clickMoveState() }));
    if (!st.sl && st.s.idle && !st.s.dest) { await sleep(150); return true; }
    await sleep(80);
  }
  return false;
}
const recMark = (page) => page.evaluate(() => window.__cmRec.tiles.length);
const recSince = (page, i) => page.evaluate((i) => window.__cmRec.tiles.slice(i), i);
const adjacentOk = (seq) => { for (let i = 1; i < seq.length; i++) if (Math.abs(seq[i][0] - seq[i - 1][0]) + Math.abs(seq[i][1] - seq[i - 1][1]) !== 1) return false; return true; };

(async () => {
  const puppeteer = loadPuppeteer();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: !HEADFUL, args: ['--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const R = [];
  const add = (sec, name, pass, detail) => { R.push({ sec, name, pass: !!pass, detail }); console.log((pass ? '  ✅ ' : '  ❌ ') + '(' + sec + ') ' + name + ' — ' + detail); };
  let code = 0;
  try {
    // ── (0) スイッチ ──
    {
      const p0 = await newPage(browser);
      await boot(p0, '');
      const off = await p0.evaluate(() => ({ on: CLICKMOVE_ON, seam: typeof window.__clickMoveState }));
      await p0.close();
      const p1 = await newPage(browser);
      await boot(p1, 'clickmove=1');
      const on1 = await p1.evaluate(() => ({ on: CLICKMOVE_ON, eng: clickMoveEngaged(), seam: typeof window.__clickMoveState }));
      await boot(p1, '');   // 同じタブでクエリ無し = 酒場から入った想定（写しが効く）
      const on2 = await p1.evaluate(() => CLICKMOVE_ON);
      await boot(p1, 'clickmove=0');
      const off2 = await p1.evaluate(() => ({ on: CLICKMOVE_ON, ss: sessionStorage.getItem('dragonfighters.clickMove') }));
      await p1.close();
      add('0', 'スイッチ: 既定 OFF（口なし）・?clickmove=1 で ON・クエリ無しでも写しで ON・?clickmove=0 で OFF',
        off.on === false && off.seam === 'undefined' && on1.on && on1.eng && on1.seam === 'function' && on2 === true && off2.on === false && off2.ss === null,
        `既定=${off.on}/${off.seam} =1→${on1.on}/${on1.eng} 写し→${on2} =0→${off2.on}/${off2.ss}`);
    }

    const page = await newPage(browser);
    await boot(page, 'clickmove=1');
    await sleep(800);
    await settle(page);
    await neutralize(page);
    // 最初の自動の取りに行き（見えている宝箱など）が終わるまで待つ
    await waitIdle(page, 30000);
    await settle(page);

    // ── (1) 床を押すとそのマスに着く ──
    {
      const c = await candidates(page, { min: 4, max: 7 });
      const t = c.list.sort((a, b) => b.d - a.d)[0];
      if (!t) throw new Error('(1) の押す床が見つからない');
      const m = await recMark(page);
      await page.mouse.click(t.sx, t.sy);
      if (SHOT) {
        await sleep(650);
        const st = await page.evaluate(() => ({ t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], sl: !!heroSliding }));
        const [sx, sy] = await screenOf(page, t.tx, t.ty);
        await page.evaluate((sx, sy, label) => {
          const o = document.createElement('div');
          o.id = '__cmShotOverlay';
          o.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:99999';
          o.innerHTML = '<div style="position:absolute;left:' + (sx - 34) + 'px;top:' + (sy - 34) + 'px;width:68px;height:68px;border:4px solid #ff3b30;border-radius:50%;box-shadow:0 0 8px #000"></div>' +
            '<div style="position:absolute;left:' + (sx - 6) + 'px;top:' + (sy - 6) + 'px;width:12px;height:12px;background:#ff3b30;border-radius:50%"></div>' +
            '<div style="position:absolute;left:12px;top:12px;padding:8px 12px;background:rgba(0,0,0,.78);color:#fff;font:bold 16px sans-serif;border:2px solid #ff3b30;border-radius:6px;max-width:560px;line-height:1.5">' + label + '</div>';
          document.body.appendChild(o);
        }, sx, sy, '検証用の印（ゲームの画面には出ない）<br>赤い丸 = 押した床。押してから 0.65 秒目。<br>?clickmove=1：主人公が押した床へ歩き、仲間がついてくる');
        await page.screenshot({ path: SHOT });
        await page.evaluate(() => { const o = document.getElementById('__cmShotOverlay'); if (o) o.remove(); });
        console.log('  [shot] ' + SHOT + ' 押した床=' + t.tx + ',' + t.ty + '（押す前の主人公=' + c.start + '） 0.65 秒目の主人公=' + st.t + ' 歩いている=' + st.sl);
      }
      const ok = await waitArrive(page, t.tx, t.ty, 20000);
      const seq = await recSince(page, Math.max(0, m - 1));
      const log = (await page.evaluate(() => window.__clickMoveState().log)).slice(-6);
      const arrived = log.some(r => r.kind === 'clear' && r.why === 'arrive' && r.tx === t.tx && r.ty === t.ty);
      add('1', '床を押すとそのマスに着く（1 マスずつ隣へ・着いたら行き先が消える）', ok && arrived && adjacentOk(seq) && seq.length - 1 >= t.d,
        `押した=${t.tx},${t.ty}（${t.d} 歩） 着いた=${ok} 記録 arrive=${arrived} 歩いたマス=${seq.length - 1} 隣どうし=${adjacentOk(seq)}`);
    }
    await waitIdle(page, 5000);

    // ── (2) 途中で押し直す ──
    {
      const c = await candidates(page, { min: 6, max: 12 });
      const far = c.list.sort((a, b) => b.d - a.d)[0];
      if (!far) throw new Error('(2) の押す床が見つからない');
      const m = await recMark(page);
      await page.mouse.click(far.sx, far.sy);
      // 2 マス目を歩いている最中まで待つ
      for (let i = 0; i < 300; i++) {
        const at = await page.evaluate(() => ({ sl: !!heroSliding, steps: window.__cmRec.tiles.length }));
        if (at.sl && at.steps - m >= 2) break;
        await sleep(10);
      }
      const at2 = await page.evaluate(() => ({ sl: !!heroSliding, t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], n: window.__cmRec.tiles.length }));
      // 最初の行き先から遠い床を選んで押し直す（今の主人公の画面の位置で選ぶ）
      const c2 = await candidates(page, { min: 3, max: 8 });
      const back = c2.list.filter(x => x.tx !== far.tx || x.ty !== far.ty)
        .map(x => ({ x, score: Math.hypot(x.tx - far.tx, x.ty - far.ty) })).sort((a, b) => b.score - a.score)[0];
      if (!back) throw new Error('(2) の押し直す床が見つからない');
      await page.mouse.click(back.x.sx, back.x.sy);
      const ok = await waitArrive(page, back.x.tx, back.x.ty, 20000);
      const seqAll = await recSince(page, Math.max(0, m - 1));
      const after = await recSince(page, Math.max(0, at2.n - 1));
      // 押し直した瞬間に歩いていた 1 マス（論理は先に着いている = at2.t）から曲がる = 押し直し後の記録の最初が at2.t
      const firstAfter = after[0] ? [after[0][0], after[0][1]] : null;
      const finishedFirst = !!firstAfter && firstAfter[0] === at2.t[0] && firstAfter[1] === at2.t[1];
      const farReached = seqAll.some(q => q[0] === far.tx && q[1] === far.ty);
      add('2', '途中で押し直すと行き先が変わる・今の 1 マスを歩き終えた所から曲がる（途中で折り返さない）',
        ok && finishedFirst && adjacentOk(seqAll) && !farReached && at2.sl,
        `最初=${far.tx},${far.ty} 押し直し=${back.x.tx},${back.x.ty}（押した時 歩いている=${at2.sl} 今のマス=${at2.t}） 押し直し後の最初のマス=${firstAfter} 着いた=${ok} 最初の行き先に行かなかった=${!farReached} 隣どうし=${adjacentOk(seqAll)} 歩いたマス=${seqAll.length - 1}`);
    }
    await waitIdle(page, 5000);

    // ── (3) 壁・霧・閉じた扉 ──
    {
      await page.evaluate(() => { const st = document.createElement('style'); st.id = '__cmPassUi'; st.textContent = 'body > *:not(#nodeLayer), body > *:not(#nodeLayer) * { pointer-events: none !important; }'; document.head.appendChild(st); });
      // 大部屋の真ん中では壁が画面に入らないので、壁が画面に入るまで床を押して壁ぎわへ寄る（これもクリック移動で歩く）
      for (let k = 0; k < 6; k++) {
        const near = await page.evaluate(() => {
          const T = TILE_SIZE;
          const scr = (tx, ty) => [((tx * T + T / 2) - camX) * camZ, ((ty * T + T / 2) - camY) * camZ];
          const okEl = (el) => !!el && (el === document.body || el === document.documentElement || !!(el.closest && el.closest('#nodeLayer') && !el.closest('.exitArrow,.exitHint')));
          const s = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
          let onScreen = false;
          for (let ty = 0; ty < MAP_H && !onScreen; ty++) for (let tx = 0; tx < MAP_W; tx++) {
            if (mapData[ty][tx] !== 2) continue;
            const [sx, sy] = scr(tx, ty);
            if (sx < 40 || sy < 40 || sx > innerWidth - 40 || sy > innerHeight - 40) continue;
            if (Math.abs(tx - s[0]) + Math.abs(ty - s[1]) >= 3 && okEl(document.elementFromPoint(sx, sy))) { onScreen = true; break; }
          }
          if (onScreen) return null;
          // いちばん近い「壁の隣の床」へ（幅優先）
          const seen = new Set([s[0] + ',' + s[1]]); let cur = [s];
          while (cur.length) { const nx = []; for (const [x, y] of cur) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
            const a = x + dx, b = y + dy, kk = a + ',' + b; if (seen.has(kk)) continue; seen.add(kk);
            if (a >= 0 && b >= 0 && a < MAP_W && b < MAP_H && mapData[b][a] === 2) return { tx: x, ty: y };
            if (isTileWall(a, b)) continue; nx.push([a, b]); } cur = nx; }
          return null;
        });
        if (!near) break;
        const c = await candidates(page, { min: 1, max: 12 });
        const step = c.list.map(x => ({ x, s: Math.hypot(x.tx - near.tx, x.ty - near.ty) })).sort((a, b) => a.s - b.s)[0];
        if (!step) break;
        await page.mouse.click(step.x.sx, step.x.sy);
        await waitArrive(page, step.x.tx, step.x.ty, 20000);
        await waitIdle(page, 5000);
      }
      // (3) は「どの床へ歩くか」を見る項目。壁は画面の端で UI（パーティの札など）の下に隠れやすいので、
      //   検証のページの中だけで UI のクリックを素通しにする（受ける相手の確かめは (4) が見る）。
      const pick = await page.evaluate(() => {
        const T = TILE_SIZE;
        const s = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
        const scr = (tx, ty) => [((tx * T + T / 2) - camX) * camZ, ((ty * T + T / 2) - camY) * camZ];
        const okEl = (el) => !!el && (el === document.body || el === document.documentElement || !!(el.closest && el.closest('#nodeLayer') && !el.closest('.exitArrow,.exitHint')));
        const found = { wall: null, fog: null, door: null };
        let bestW = 0, bestF = 0;
        for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
          const [sx, sy] = scr(tx, ty);
          if (sx < 40 || sy < 40 || sx > innerWidth - 40 || sy > innerHeight - 40) continue;
          if (!okEl(document.elementFromPoint(sx, sy))) continue;
          const d = Math.abs(tx - s[0]) + Math.abs(ty - s[1]);
          if (mapData[ty][tx] === 2) { if (d >= 3 && d > bestW) { bestW = d; found.wall = { tx, ty }; } }
          else if (typeof isDoorBlocking === 'function' && isDoorBlocking(tx, ty)) { if (!found.door) found.door = { tx, ty }; }
          else if (!isTileWall(tx, ty) && !visitedTiles.has(ty * 100 + tx) && d > bestF) { bestF = d; found.fog = { tx, ty }; }
        }
        return found;
      });
      const expectOf = (t) => page.evaluate((t) => {
        const T = TILE_SIZE;
        const s = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
        const seen = new Set([s[0] + ',' + s[1]]); let cur = [s];
        let bestD = (s[0] - t.tx) ** 2 + (s[1] - t.ty) ** 2;
        while (cur.length) { const nx = []; for (const [x, y] of cur) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const a = x + dx, b = y + dy, k = a + ',' + b; if (seen.has(k)) continue; seen.add(k); if (isTileWall(a, b)) continue; nx.push([a, b]);
          if (visitedTiles.has(b * 100 + a)) bestD = Math.min(bestD, (a - t.tx) ** 2 + (b - t.ty) ** 2); } cur = nx; }
        return bestD;
      }, t);
      const res = [];
      for (const kind of ['wall', 'fog', 'door']) {
        const t = pick[kind];
        if (!t) { res.push(kind + '=画面に無い'); continue; }
        const [sx, sy] = await screenOf(page, t.tx, t.ty);
        const exp = await expectOf(t);
        const m = await page.evaluate(() => window.__clickMoveState().log.length);
        await page.mouse.click(sx, sy);
        await sleep(200);
        const set = (await page.evaluate(() => window.__clickMoveState().log)).slice(m).filter(r => r.kind === 'set').pop();
        const dest = set ? [set.tx, set.ty] : null;
        // 敵の近くは 1 マスずつ止まって歩く (1 マス約 1.5 秒) ので、遠い行き先は長めに待つ
        const ok = dest ? await waitArrive(page, dest[0], dest[1], 90000) : false;
        const got = dest ? ((dest[0] - t.tx) ** 2 + (dest[1] - t.ty) ** 2) : null;
        const floorSeen = dest ? await page.evaluate((d) => !isTileWall(d[0], d[1]) && visitedTiles.has(d[1] * 100 + d[0]), dest) : false;
        res.push({ kind, t: [t.tx, t.ty], dest, ok, got, exp, floorSeen, pass: !!set && ok && got === exp && floorSeen && set.exact === false });
        await waitIdle(page, 5000);
      }
      await page.evaluate(() => { const st = document.getElementById('__cmPassUi'); if (st) st.remove(); });
      const done = res.filter(r => typeof r === 'object');
      add('3', '壁・見ていない床（霧）・閉じた扉を押すと、いちばん近い届く・見た床まで歩く',
        done.length >= 2 && done.every(r => r.pass),
        res.map(r => typeof r === 'string' ? r : `${r.kind}:押した=${r.t} 歩いた先=${r.dest} 着いた=${r.ok} 距離²=${r.got}（いちばん近い=${r.exp}） 見た床=${r.floorSeen}`).join(' / '));
    }
    await waitIdle(page, 5000);

    // ── (4) UI を押しても歩かない ──
    {
      const res = [];
      const noWalk = async (label, clickFn) => {
        const t0 = await heroTile(page);
        const m = (await page.evaluate(() => window.__clickMoveState().log.length));
        await clickFn();
        await sleep(900);
        const st = await page.evaluate(() => ({ s: window.__clickMoveState(), t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)] }));
        const sets = st.s.log.slice(m).filter(r => r.kind === 'set');
        const pass = sets.length === 0 && !st.s.dest && st.t[0] === t0[0] && st.t[1] === t0[1];
        res.push({ label, pass, why: st.s.log.slice(m).map(r => r.kind + ':' + (r.why || '')).join(',') || 'イベント無し' });
        if (!pass) { await page.evaluate(() => { clickMoveDest = null; }); await waitIdle(page, 8000); }
      };
      const centerOf = (sel) => page.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); if (r.width < 2) return null; return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; }, sel);
      // パーティの札
      const card = await centerOf('#partyStatusList .statusBox');
      if (card) { await noWalk('パーティの札', () => page.mouse.click(card[0], card[1])); await page.evaluate(() => { try { partyCardOpen = -1; renderPartyStatuses(); } catch (e) {} }); }
      else res.push({ label: 'パーティの札', pass: false, why: '見つからない' });
      // 撤退ボタン（本当に撤退しないよう、検証のページの中で撤退の処理だけ止めてから押す）
      const rb = await centerOf('#retreatBtn');
      if (rb) { await page.evaluate(() => { retreatInProgress = true; }); await noWalk('撤退ボタン', () => page.mouse.click(rb[0], rb[1])); await page.evaluate(() => { retreatInProgress = false; }); }
      else res.push({ label: '撤退ボタン', pass: false, why: '見つからない' });
      // ログ枠
      const lg = await centerOf('#combatLog');
      if (lg) await noWalk('ログ枠', () => page.mouse.click(lg[0], lg[1]));
      else res.push({ label: 'ログ枠', pass: false, why: '見つからない' });
      // 羊皮紙（出口の羊皮紙と同じ .exitHint の要素を #nodeLayer に一時的に置いて押す）
      {
        const c = await candidates(page, { min: 2, max: 6 });
        const t = c.list[0];
        await page.evaluate((t) => { const el = document.createElement('div'); el.className = 'exitHint'; el.id = '__cmFakeHint'; el.textContent = '1. 検証の羊皮紙';
          el.style.cssText = 'position:fixed;left:' + (t.sx - 60) + 'px;top:' + (t.sy - 20) + 'px;width:120px;height:40px;z-index:50;background:#e8d9b0;display:block;opacity:1'; nodeLayer.appendChild(el); }, t);
        await noWalk('羊皮紙', () => page.mouse.click(t.sx, t.sy));
        await page.evaluate(() => { const el = document.getElementById('__cmFakeHint'); if (el) el.remove(); });
      }
      // 選択（本物の showCharChoice）: ボタンを押す → 閉じた直後 150ms に床を押す（歩かない）→ 500ms 過ぎて床を押す（歩く）
      {
        await page.evaluate(() => { window.__cmChoice = showCharChoice('検証の選択', [{ label: 'はい' }, { label: 'いいえ' }]); });
        await sleep(400);
        const btn = await centerOf('#choiceDialog .choiceButtons button');
        if (btn) await noWalk('選択のボタン', () => page.mouse.click(btn[0], btn[1]));
        else res.push({ label: '選択のボタン', pass: false, why: 'ボタンが見つからない' });
        await sleep(700);
        await page.evaluate(() => { window.__cmChoice = showCharChoice('検証の選択 2', [{ label: 'はい' }]); });
        await sleep(400);
        const btn2 = await centerOf('#choiceDialog .choiceButtons button');
        const c = await candidates(page, { min: 3, max: 6 });
        const t = c.list[0];
        if (btn2 && t) {
          await noWalk('選択を閉じた直後 150ms の床', async () => { await page.mouse.click(btn2[0], btn2[1]); await sleep(150); await page.mouse.click(t.sx, t.sy); });
          const [sx, sy] = await screenOf(page, t.tx, t.ty);
          await page.mouse.click(sx, sy);
          const ok = await waitArrive(page, t.tx, t.ty, 15000);
          res.push({ label: '閉じて 500ms 過ぎたら床で歩く（ゲートが開く）', pass: ok, why: '着いた=' + ok });
        } else res.push({ label: '選択を閉じた直後', pass: false, why: 'ボタンか床が見つからない' });
      }
      await waitIdle(page, 5000);
      // 判定パネル（本物の判定パネル）: パネルを押しても歩かない・パネルの外の床を押すと覚えて、閉じたあと歩く
      {
        await page.evaluate(() => {
          skillCheckActive = true; dialogPaused = true;
          window.__cmPanelDone = false;
          Promise.resolve(window.SkillCheck.resolveSkillCheck('perception', 12, buildPerceptionParty(), {})).finally(() => { skillCheckActive = false; dialogPaused = false; window.__cmPanelDone = true; });
        });
        await sleep(500);
        const pc = await centerOf('#skillCheckCard');
        if (pc) await noWalk('判定パネル', () => page.mouse.click(pc[0], pc[1]));
        else res.push({ label: '判定パネル', pass: false, why: 'パネルが見つからない' });
        const c = await candidates(page, { min: 3, max: 6 });
        const t = c.list[0];
        let remembered = false, walkedLate = false, why = '';
        if (t && !(await page.evaluate(() => window.__cmPanelDone))) {
          const t0 = await heroTile(page);
          await page.mouse.click(t.sx, t.sy);
          await sleep(300);
          const st = await page.evaluate(() => ({ s: window.__clickMoveState(), t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], done: window.__cmPanelDone }));
          remembered = !!st.s.dest && st.t[0] === t0[0] && st.t[1] === t0[1] && !st.done;
          why = st.s.log.slice(-2).map(r => r.kind + ':' + (r.why || '')).join(',');
          for (let i = 0; i < 150 && !(await page.evaluate(() => window.__cmPanelDone)); i++) await sleep(100);
          walkedLate = st.s.dest ? await waitArrive(page, st.s.dest.tx, st.s.dest.ty, 15000) : false;
          if (!walkedLate) why += ' 終わりの様子=' + JSON.stringify(await page.evaluate(() => { const s = window.__clickMoveState(); return { dest: s.dest, idle: s.idle, t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], sca: skillCheckActive, dp: dialogPaused, nh: narrationHold, np: narrationPlaying, sl: heroSliding, enc: encounterActive || encounterRunning, ally: exploreAllyTurnRunning, en: exploreEnemyTurnRunning, atk: attackActive, ctr: counterActive, hs: playerHitStun, bl: isBacklineInPosition(), pause: heroTurnPause, ph: currentPhase, gs: gameStarted, go: gameOver, path: heroPath.length, goal: heroPathGoal, log: s.log.slice(-4) }; }));
        } else why = 'パネルがもう閉じた or 床が無い';
        res.push({ label: '判定パネルの間に押した床は覚えて、閉じたあと歩く', pass: remembered && walkedLate, why: `覚えた=${remembered} 閉じたあと着いた=${walkedLate} ${why}` });
        for (let i = 0; i < 150 && !(await page.evaluate(() => window.__cmPanelDone)); i++) await sleep(100);
      }
      add('4', '判定パネル・選択・羊皮紙・パーティの札・撤退ボタン・ログ枠を押しても歩かない・閉じた直後 500ms は受けない',
        res.length >= 9 && res.every(r => r.pass), res.map(r => `${r.pass ? '○' : '×'}${r.label}[${r.why}]`).join(' '));
    }
    await waitIdle(page, 8000);
    await settle(page);

    // ── (5) 10 秒立っていても揺れ 0・ワープ 0 ──
    {
      const r0 = await page.evaluate(() => { const r = window.__cmRec; r.stuckMax = 0; return { w: r.wiggle, j: r.jumps.length, n: r.tiles.length, x: playerX, y: playerY }; });
      await sleep(10000);
      const r1 = await page.evaluate(() => { const r = window.__cmRec; return { w: r.wiggle, j: r.jumps.length, n: r.tiles.length, x: playerX, y: playerY, stuck: r.stuckMax, idle: window.__clickMoveState().idle }; });
      const moved = Math.hypot(r1.x - r0.x, r1.y - r0.y);
      add('5', '10 秒立っていても揺れ 0・ワープ 0（足踏みの検知を数えない）',
        r1.w - r0.w === 0 && r1.j - r0.j === 0 && moved < 0.5 && r1.n === r0.n && r1.stuck <= 1 && r1.idle,
        `揺れ=${r1.w - r0.w} ワープ=${r1.j - r0.j} 動いた=${moved.toFixed(2)}px 足踏みの最大=${r1.stuck} tick 待ち=${r1.idle}`);
    }
    // 負のコントロールで揺れ・ワープしたあとは、主人公をマスに戻してから続ける
    await waitIdle(page, 8000);

    // ── (6) isTrusted=false では歩かない ──
    {
      const c = await candidates(page, { min: 3, max: 6 });
      const t = c.list[0];
      const t0 = await heroTile(page);
      const m = await page.evaluate(() => window.__clickMoveState().log.length);
      await page.evaluate((t) => {
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: t.sx, clientY: t.sy, button: 0 }));
        document.body.click();
        document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      }, t);
      await sleep(1200);
      const st = await page.evaluate(() => ({ s: window.__clickMoveState(), t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)] }));
      const evs = st.s.log.slice(m);
      add('6', 'isTrusted=false のクリック（道具の合成クリック）では歩かない',
        evs.length >= 2 && evs.every(r => r.kind === 'drop' && r.why === 'untrusted') && !st.s.dest && st.t[0] === t0[0] && st.t[1] === t0[1],
        `記録=${evs.map(r => r.kind + ':' + r.why).join(',')} 行き先=${JSON.stringify(st.s.dest)} 動いた=${st.t[0] !== t0[0] || st.t[1] !== t0[1]}`);
    }

    // ── (P1)(P2)(P3) 判断 7 う の芯 ──
    {
      // 落とし物を置くのは検証のページの中だけ（敵 0 番の「落とした武器」の印を立てる。乱数は引かない）
      const placeDrop = (t) => page.evaluate((t) => { const e = enemies[0]; e.weaponVisible = true; e.weaponX = t.tx * TILE_SIZE + TILE_SIZE / 2 - 13; e.weaponY = t.ty * TILE_SIZE + TILE_SIZE / 2 - 13; }, t);
      const dropTaken = () => page.evaluate(() => !enemies[0].weaponVisible);
      // P2: 敵が見えている間は取りに行かない
      const c = await candidates(page, { min: 4, max: 7 });
      const t = c.list.sort((a, b) => b.d - a.d)[0];
      await page.evaluate(() => { window.findNearestAliveEnemy = () => (enemies.find(e => e && e.alive) || { alive: true }); });
      const t0 = await heroTile(page);
      await placeDrop(t);
      await sleep(2000);
      const p2 = await page.evaluate(() => ({ t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], idle: window.__clickMoveState().idle, v: enemies[0].weaponVisible }));
      add('P2', '敵が見えていれば落とし物を取りに行かない（決まり (1)）', p2.t[0] === t0[0] && p2.t[1] === t0[1] && p2.idle && p2.v,
        `2 秒後の主人公=${p2.t}（前=${t0}） 待ち=${p2.idle} 落とし物が残っている=${p2.v}`);
      // P1: 敵が見えなくなれば取りに行く
      await page.evaluate(() => { window.findNearestAliveEnemy = () => null; });
      let took = false;
      for (let i = 0; i < 200 && !took; i++) { took = await dropTaken(); if (!took) await sleep(80); }
      const p1idle = await waitIdle(page, 8000);
      add('P1', '行き先が無ければ、落とし物を自動で取りに行き、取ったら止まって待つ（判断 7 う）', took && p1idle,
        `落とし物=${t.tx},${t.ty} 取った=${took} 取ったあと待ち=${p1idle}`);
      // P3: 取りに行く途中で押すと押した床が先・残りは着いたあとに取る
      const c3 = await candidates(page, { min: 7, max: 14 });
      const dropT = c3.list.sort((a, b) => b.d - a.d)[0];
      await placeDrop(dropT);
      const m = await recMark(page);
      for (let i = 0; i < 200; i++) { const n = await recMark(page); if (n - m >= 1) break; await sleep(20); }
      const c4 = await candidates(page, { min: 3, max: 7 });
      const clk = c4.list.map(x => ({ x, s: Math.hypot(x.tx - dropT.tx, x.ty - dropT.ty) })).sort((a, b) => b.s - a.s)[0].x;
      await page.mouse.click(clk.sx, clk.sy);
      const okClick = await waitArrive(page, clk.tx, clk.ty, 45000);
      const stillThere = await page.evaluate(() => enemies[0].weaponVisible);
      let took3 = false;
      for (let i = 0; i < 750 && !took3; i++) { took3 = await dropTaken(); if (!took3) await sleep(80); }
      add('P3', '取りに行く途中で押すと押した床が先・残りは着いたあとに取る（決まり (2)）', okClick && stillThere && took3,
        `落とし物=${dropT.tx},${dropT.ty} 押した=${clk.tx},${clk.ty} 先に押した床へ着いた=${okClick} その時まだ落とし物が残っていた=${stillThere} あとで取った=${took3}`);
    }
    await page.close();
  } catch (e) {
    console.error('[click] 失敗: ' + (e && e.stack || e));
    code = 3;
  }
  await browser.close(); srv.close();
  if (code) process.exit(code);
  const ok = R.filter(r => r.pass).length;
  if (NEG) {
    const caught = NEG_EXPECT[NEG].every(s => R.some(r => r.sec === s && !r.pass));
    console.log('[click] negative ' + NEG + ': ' + (caught ? '予告どおり (' + NEG_EXPECT[NEG].join(',') + ') が赤 ✅' : '赤くならない ❌'));
    process.exit(caught ? 0 : 1);
  }
  console.log('[click] ' + ok + '/' + R.length + ' 緑');
  process.exit(ok === R.length ? 0 : 1);
})();
