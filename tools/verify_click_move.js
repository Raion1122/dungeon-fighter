#!/usr/bin/env node
/*
 * verify_click_move.js — 探索のクリック移動 1 回目「クリックで歩く芯」・2 回目「出来事と戦闘のつなぎ」の受け入れ
 * ════════════════════════════════════════════════════════════════════════════════
 *   設計書: dev-meetings/2026-12-26_click-to-move.md §4 の 1 回目・2 回目（12/26 決定・判断 7 は う）。
 *
 *   ── 3 回目（2026-12-30・既定をクリック移動に）で足した項目（--only r3）──
 *   (13) 行き先の印が既定（クエリ無し）でも出て、着いたら消える（届かない所は × と歩く先の光）
 *   (14) おまかせボタン（本物のクリック）で今の自動探索・もう一度でクリック移動・選んだ方を覚える・戦闘中は戦闘のあと・パソコン幅で重ならない
 *        （§e3a〜c の一致は measure_smooth_motion --clickmove の「ボタンでおまかせ」の腕）
 *   (15) 390×844・page.touchscreen.tap でタップ 1 回で歩く・ダブルタップで拡大しない（床の上が touch-action: manipulation）・ボタンが重ならない
 *   (16) クエリ無しの素の index.html の分岐（webdriver の印を検証のページの中だけで false にして代用・起動の見張りには酒場から来た想定）
 *   (17) 残りの敵の方向の案内（立ち止まって見えている敵がいないときだけ・歩くと消える）
 *   負のコントロール: --negative nodefault（既定の切り替えを外す → (16) が赤）・--negative notouch（touch-action を外す → (15) が赤）
 *   --shot3 <フォルダ>: スマホ幅・パソコン幅の画面の写し
 *   ⚠ (0) の「?clickmove=0 の写し」は 3 回目から "0" で残す（既定がクリック移動になったので）。
 *
 *   ── 2 回目（2026-12-27）で足した項目（--only core,r2,11,13 で選べる。--play <シナリオ> で (12)）──
 *   (7)   （12/29 書き直し・判断 8 の置き換え）押した床（光った床）へ歩く途中で敵が見えても止まらず、着くまで戦闘にならない
 *         （敵は殴り始めず・触れても当たらず・主人公も振らない・床は光ったまま）。着いたら戦闘・オートバトルは今のまま
 *   (8)   戦闘のあと、落とし物と見つけた宝箱を自動で取ってから止まる（判断 3・判断 7 う）
 *   (9)   自動で取り終えて（敵も倒して）出口の矢印が出る
 *   (9b)  届かない宝箱（見つけた・届かない床）が残っても出口の矢印が出る（詰まらない）
 *   (10)  「留まる」のあと出口のマスを押しても扉の前まで・ノードは移らない。出口を選んだあとの押し直しで行き先が変わらず、選んだノードへ移る
 *   (11)  1 歩あたりの await/sleepMs の回数（sleepMs・waitSkillCheckIdle・仲間の番・敵の番・見た目の待ち）がおまかせと同じ
 *   (12)  --play goblin-mine|arcane-tower|haigane-ch1 : 酒場から（クエリ無し・写しで ON）出発し、制覇までクリックだけで遊ぶ
 *         （床・敵・出口の矢印・選択のボタンは page.mouse.click。語りの送りだけは今の道具と同じ合成の mousedown）
 *         --play <シナリオ> --omakase : 参考の腕。同じ出発でおまかせのまま遊ぶ（全滅がクリック移動のせいかを分けるため）
 *         --xp <数> : 一行の経験値を検証のページの中だけで置く（塔は経験値 0 の一行だとおまかせでも全滅する）
 *   (13') 気になる点 1: 壁 1 枚向こう 170px 以内（視線なし）に敵がいると、自動の素振りが続いて歩けなくなる → クリック移動では振らずに歩ける
 *   負のコントロール（追加）: --negative nowalkfirst … 着くまで戦闘を始めない守りを外す → (7) が赤（12/29 に nostop8 から差し替え）
 *                              --negative blindswing … 視線なしの素振りの守りを外す → (13') が赤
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
  nowalkfirst: [['if (CLICKMOVE_ON && clickMoveWalkFirst()) return;', '/* nowalkfirst */']],
  blindswing: [['if (CLICKMOVE_ON && clickMoveEngaged() && clickMoveSkipBlindSwing()) return;', '/* blindswing */']],
  // ★3 回目: 既定の切り替えを外す（既定をおまかせに戻す）→ (16) が赤
  nodefault: [['return { on: true, why: "default" };', 'return { on: false, why: "default" };']],
  // ★3 回目: ダブルタップの拡大止め (touch-action) を外す → (15) が赤
  notouch: [['html.cm-on, body.cm-on, body.cm-on #nodeLayer, body.cm-on #player, body.cm-on .ally, body.cm-on .allyLabel, body.cm-on .allyHpBar { touch-action: manipulation; }', '/* notouch */']],
};
const NEG_EXPECT = { idleguard: ['5'], anytarget: ['4'], nowalkfirst: ['7'], blindswing: ["13'"], nodefault: ['16'], notouch: ['15'] };
// 流す項目: core = (0)〜(6)(P1)〜(P3) / r2 = (7)(8)(9)(9b)(10) / 11 / 13 = (13') / r3 = (13)〜(17) / play = (12)（--play で 1 シナリオ）
const PLAY = arg('play', null);
const ONLY = new Set((arg('only', PLAY ? 'play' : 'core,r2,11,13,r3')).split(','));
const SHOT3 = arg('shot3', null);   // ★3 回目: 画面の写しを置くフォルダ（付けたときだけ撮る）
const want = (k) => ONLY.has(k);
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
async function settle(page, loose) {   // loose: おまかせ (歩き続ける) のときは「歩いていない」を求めない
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
    quiet = (last && !last.open && !last.sca && !last.dp && !last.nh && !last.np && !last.enc && (loose || !last.sl)) ? quiet + 1 : 0;
    await sleep(250);
  }
  if (quiet < 4) throw new Error('探索が静まらない: ' + JSON.stringify(last));
}
// 検証のページの中だけで、敵の邪魔・探索判定・罠を外す（敵の計算そのものは変えない）。記録係も置く。
async function neutralize(page) {
  await page.evaluate(() => {
    window.detectEngaged = () => [];
    window.findNearestAliveEnemy = () => null;
    window.clickMoveSeenEnemyIds = () => [];   // 2 回目: 「見えている敵」の物差し (判断 8・決まり (1)) も空にする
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

// ══════════════════════════════════════════════════════════════════════════════
// ★2026-12-27 2 回目「出来事と戦闘のつなぎ」(7)〜(13')
// ══════════════════════════════════════════════════════════════════════════════
// 画面の様子から次の一手を決める部品 (PLAN・botStep・SIG・botUntil) は tools/click_bot.js に切り出した (2026-12-27)
const { PLAN, botStep, SIG, botUntil } = require('./click_bot');
async function settleR2(page, ms) {
  const t0 = Date.now(); let quiet = 0;
  while (Date.now() - t0 < (ms || 40000) && quiet < 4) {
    const a = await botStep(page, { mode: 'passive' }, {});
    const q = await page.evaluate(() => !skillCheckActive && !dialogPaused && !narrationHold && !narrationPlaying && !heroSliding && !(encounterActive || encounterRunning) && currentPhase === 'explore');
    quiet = (q && a.kind !== 'choice' && a.kind !== 'narr') ? quiet + 1 : 0;
  }
}
const logSince = (page, n) => page.evaluate((n) => window.__clickMoveState().log.slice(n), n);
const logLen = (page) => page.evaluate(() => window.__clickMoveState().log.length);
async function newPageBare(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('  PAGEERROR ' + e.message));
  await page.evaluateOnNewDocument(() => {
    try {
      if (!sessionStorage.getItem('__cmBooted')) {
        [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
        sessionStorage.setItem('__cmBooted', '1');
        localStorage.setItem('dragonfighters.prologueSeen', '1');
        localStorage.setItem('dragonfighters.xp', '45000');   // Lv10 → 仲間 3 人
        localStorage.setItem('dragonfighters.cleared', JSON.stringify(['goblin-mine']));
      }
    } catch (e) {}
  });
  return page;
}
async function waitGameStarted(page) {
  for (let i = 0; i < 150; i++) {
    const gs = await page.evaluate(() => {
      try {
        const g = (typeof gameStarted !== 'undefined') ? gameStarted : false;
        const d = document.getElementById('choiceDialog');
        const open = !!(d && d.classList.contains('show'));
        if (!g) { if (open) { const b = d.querySelector('.choiceButtons button'); if (b) b.click(); } else document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }
        return g;
      } catch (e) { return false; }
    });
    if (gs) return true;
    await sleep(200);
  }
  return false;
}
const SWING_SETUP = () => {
  // 壁 (または閉じた扉) 1 枚の向こう・170px 以内・視線なしに敵を 1 体置く (ほかの敵は檻の中と同じ扱いで眠らせる)。主人公は右向きで手前の床に立つ
  const T = TILE_SIZE;
  const s = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
  const seen = new Map([[s.join(','), 0]]); let cur = [s];
  while (cur.length) { const nx = []; for (const [x, y] of cur) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const a = x + dx, b = y + dy, k = a + ',' + b; if (seen.has(k)) continue; seen.set(k, seen.get(x + ',' + y) + 1); if (isTileWall(a, b)) { seen.set(k, -1); continue; } nx.push([a, b]); } cur = nx; }
  let pick = null;
  for (const [k, d] of seen) { if (d < 2) continue; const [x, y] = k.split(',').map(Number);
    if (isTileWall(x + 1, y) && !isTileWall(x + 2, y) && !isTileWall(x - 1, y) && !isTileWall(x - 2, y) && !isTileWall(x - 3, y) && seen.get((x - 3) + ',' + y) > 0) { pick = { H: [x, y], W: [x + 1, y], E: [x + 2, y], door: isDoorBlocking(x + 1, y) }; break; } }
  if (!pick) return { err: 'no spot' };
  for (const e of enemies) if (e.alive) e.inactive = true;
  const e = enemies.find(x => x.alive);
  e.inactive = false;
  const ds = e.def.displaySize;
  const cx = pick.E[0] * T + 2, cy = pick.E[1] * T + T / 2;
  e.x = cx - ds / 2; e.y = cy - ds / 2; e.originX = e.x; e.originY = e.y; e.state = 'idle';
  window.runRoomSearchCheck = () => {}; window.runTrapDisarmCheck = () => {};
  playerX = pick.H[0] * T + SNAP_X_OFFSET; playerY = pick.H[1] * T + SNAP_Y_OFFSET; facing = 'right';
  heroPath = []; heroPathGoal = null;
  try { warpLaggingAlliesToPlayer(); } catch (er) {}
  markVisitedAround(pick.H[0], pick.H[1], 6);
  const pc = getPlayerCenter();
  window.__sw = 0; const o = window.runSwing; window.runSwing = function () { window.__sw++; return o.apply(this, arguments); };
  return { pick, enemy: e.def.name, dist: Math.round(Math.hypot(cx - pc.x, cy - pc.y)), los: hasLineOfSight(pc.x, pc.y, cx, cy) };
};

async function runRound2(browser, add) {
  // ── (7)(8)(9)(9b)(10) 廃坑を本物の敵でクリックだけで進める ──
  //   n0: 見えている敵を押して戦う → (8) 戦闘のあとの自動の取りに行き → (9)(9b) 出口の矢印 → (10) 出口のまわり → n1 へ
  //   n1 (大部屋・敵は霧の中): (7) 見えていない敵へ床だけで近づく → 見えた瞬間に止まる → 敵を押して戦闘
  if (want('r2')) {
    const page = await newPage(browser);
    await boot(page, 'clickmove=1');
    await sleep(800);
    await settleR2(page);
    const stats = {};
    const ST = {};
    // ── n0: 見えている敵を押して戦闘に入る。戦闘が始まったら、見つけた宝箱を 2 つ置く (届く床に 1 つ・届かない床に 1 つ) ──
    const m0 = await logLen(page);
    const encA = await botUntil(page, { mode: 'full' }, () => !!(encounterActive || encounterRunning), 120000, stats, 'n0 first encounter');
    ST.firstEnemyClick = (await logSince(page, m0)).some(r => r.kind === 'set' && r.enemy >= 0);
    ST.inj = await page.evaluate(() => {
      const T = TILE_SIZE;
      const hero = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
      const m = new Map([[hero.join(','), 0]]); let cur = [hero];
      while (cur.length) { const nx = []; for (const [x, y] of cur) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const a = x + dx, b = y + dy, k = a + ',' + b; if (m.has(k) || isTileWall(a, b)) continue; m.set(k, m.get(x + ',' + y) + 1); nx.push([a, b]); } cur = nx; }
      const used = new Set(enemies.concat(allies).filter(u => u && u.alive).map(u => Math.floor((u.x + u.def.displaySize / 2) / T) + ',' + Math.floor((u.y + u.def.displaySize / 2) / T)));
      const near = Array.from(m.entries()).filter(([k, d]) => d >= 3 && d <= 5 && !used.has(k)).map(([k]) => k.split(',').map(Number));
      let far = null;
      for (let y = 0; y < MAP_H && !far; y++) for (let x = 0; x < MAP_W; x++) { if (isTileWall(x, y) || m.has(x + ',' + y)) continue; far = [x, y]; break; }
      const mk = (t) => { const c = { tx: t[0], ty: t[1], opened: false, found: true, hidden: true, locked: false, loot: { kind: 'goldSmall', amount: 10 }, el: null }; roomChests.push(c); createRoomChestDom(c, roomChests.length - 1); return c; };
      // 見つけた宝箱 (探索判定で見つけたのと同じ印 found=true)。中身は金貨 10 枚に決めて置く (乱数を引かない)
      window.__r8chest = near.length ? mk(near[0]) : null;
      window.__r9chest = far ? mk(far) : null;
      return { hero, near: near[0] || null, far, enc: encounterActive || encounterRunning };
    });
    // 戦闘中に床を押しても捨てる
    await sleep(1500);
    { const m3 = await logLen(page); await page.mouse.click(640, 420); await sleep(200); const l3 = await logSince(page, m3); ST.busyDrop = l3.length > 0 && l3.every(r => r.kind === 'drop'); ST.busyWhy = l3.map(r => r.why).join(','); }
    const endA = await botUntil(page, { mode: 'passive' }, () => !(encounterActive || encounterRunning) && currentPhase === 'explore' && !narrationHold && !narrationPlaying, 300000, stats, 'n0 encounter end');
    ST.afterEncDest = await page.evaluate(() => window.__clickMoveState().dest);
    // 戦闘で何も落ちなかったときだけ、倒れた敵の 1 体に「落とした武器」の印を立てる (乱数は引かない)。宝箱が残っているので、この間に出口の矢印は出ない
    ST.drops = await page.evaluate(() => {
      const T = TILE_SIZE; const drops = [];
      for (const e of enemies) { if (e.coinVisible) drops.push('coin'); if (e.weaponVisible) drops.push('weapon'); if (e.armorVisible) drops.push('armor'); }
      let inj = null;
      if (!drops.length) {
        const hero = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
        const m = new Map([[hero.join(','), 0]]); let cur = [hero];
        while (cur.length) { const nx = []; for (const [x, y] of cur) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const a = x + dx, b = y + dy, k = a + ',' + b; if (m.has(k) || isTileWall(a, b)) continue; m.set(k, m.get(x + ',' + y) + 1); nx.push([a, b]); } cur = nx; }
        const dead = enemies.find(e => !e.alive && !e.weaponVisible);
        const spot = Array.from(m.entries()).filter(([k, d]) => d >= 3 && d <= 6).map(([k]) => k.split(',').map(Number))
          .filter(([x, y]) => !(window.__r8chest && window.__r8chest.tx === x && window.__r8chest.ty === y))[0];
        if (dead && spot) { dead.weaponVisible = true; dead.weaponX = spot[0] * T + T / 2 - 13; dead.weaponY = spot[1] * T + T / 2 - 13; inj = spot; }
      }
      return { drops, inj, arrows: document.querySelectorAll('.exitArrow').length };
    });
    // 見えている敵が残っていれば先に倒す (決まり (1): 見えている敵がいる間は取りに行かない)
    let fight8 = { ok: true };
    if (await page.evaluate(() => clickMoveSeenEnemyIds().length > 0))
      fight8 = await botUntil(page, { mode: 'full' }, () => clickMoveSeenEnemyIds().length === 0 && !(encounterActive || encounterRunning) && currentPhase === 'explore', 400000, stats, 'fight seen');
    // (8) 自動で取りに行くのを待つ (道具は床を押さない)
    const hero8 = await heroTile(page);
    const m8 = await logLen(page);
    const tk = await botUntil(page, { mode: 'passive' }, () => {
      const vis = enemies.some(e => e.coinVisible || e.weaponVisible || e.armorVisible);
      return !vis && (!window.__r8chest || window.__r8chest.opened) && !heroSliding && !skillCheckActive && (document.querySelectorAll('.exitArrow').length > 0 || (!dialogPaused && window.__clickMoveState().idle));
    }, 120000, stats, 'pickup');
    const a8 = await page.evaluate(() => ({ chestOpened: window.__r8chest ? !!window.__r8chest.opened : null, dropVis: enemies.some(e => e.coinVisible || e.weaponVisible || e.armorVisible), st: window.__clickMoveState(), t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)] }));
    await sleep(1500);
    const still8 = await heroTile(page);
    const sets8 = (await logSince(page, m8)).filter(r => r.kind === 'set').length;
    const walked8 = a8.t[0] !== hero8[0] || a8.t[1] !== hero8[1];
    add('8', '戦闘のあと、落とし物と見つけた宝箱を自動で取ってから止まる（判断 3・判断 7 う）',
      encA.ok && endA.ok && !ST.afterEncDest && fight8.ok && tk.ok && !a8.dropVis && a8.chestOpened === true && sets8 === 0 && walked8 && still8[0] === a8.t[0] && still8[1] === a8.t[1],
      `敵を押して戦闘=${encA.ok}（敵を押した記録=${ST.firstEnemyClick}） 戦闘中に置いた見つけた宝箱=${ST.inj.near}（届かない床=${ST.inj.far}） 戦闘のあと行き先なし=${!ST.afterEncDest} 戦闘で落ちた物=${ST.drops.drops.join('/') || 'なし'}${ST.drops.inj ? '（何も落ちなかったので落とした武器の印を ' + ST.drops.inj + ' に立てた）' : ''} 取り終えた=${tk.ok}${tk.ok ? '' : ' ' + tk.why + ' ' + (tk.sig || '')} 箱が開いた=${a8.chestOpened} 落とし物が残る=${a8.dropVis} 道具が床を押した回数=${sets8} 歩いた=${walked8}（${hero8}→${a8.t}） 取ったあと止まって待つ=${still8[0] === a8.t[0] && still8[1] === a8.t[1]}`);

    // (9)(9b) 残りの敵がいればクリックで倒し、自動で取り終えて出口の矢印が出る。届かない宝箱は残ったまま
    {
      const fight = await botUntil(page, { mode: 'full' }, () => (enemies.every(e => !e.alive || e.passiveNpc) && !(encounterActive || encounterRunning) && currentPhase === 'explore') || document.querySelectorAll('.exitArrow').length > 0, 600000, stats, 'clear node');
      const t0 = Date.now();
      const st = await botUntil(page, { mode: 'passive' }, () => document.querySelectorAll('.exitArrow').length > 0, 60000, stats, 'arrows');
      const after = await page.evaluate(() => ({ arrows: document.querySelectorAll('.exitArrow').length, chestLeft: window.__r9chest ? !window.__r9chest.opened : null, unreach: window.__r9chest ? unreachableDropTiles.has(dropTileKey(window.__r9chest.tx, window.__r9chest.ty)) : null, dropVis: enemies.some(e => e.coinVisible || e.weaponVisible || e.armorVisible), alive: enemies.filter(e => e.alive && !e.passiveNpc).length }));
      add('9', '自動で取り終えて（敵も倒して）出口の矢印が出る',
        fight.ok && st.ok && after.arrows > 0 && !after.dropVis && after.alive === 0,
        `敵を倒した=${fight.ok}${fight.ok ? '' : ' ' + fight.why} 矢印=${after.arrows} 本（倒し終えてから ${Math.round((Date.now() - t0) / 100) / 10} 秒） 残りの落とし物=${after.dropVis} 残りの敵=${after.alive} 道具の手=${JSON.stringify(stats)}`);
      add('9b', '届かない宝箱（見つけた・届かない床）が残っても出口の矢印が出る（詰まらない）',
        !!ST.inj.far && st.ok && after.arrows > 0 && after.chestLeft === true && after.unreach === true,
        !ST.inj.far ? '届かない床が見つからない' : `届かない床=${ST.inj.far}（見つけた宝箱を置いた） 矢印が出た=${after.arrows > 0} 箱は残っている=${after.chestLeft} 「届かない」の印=${after.unreach}`);
    }

    // (10) 「留まる」→ 出口 (閉じた扉) を押しても扉の前まで・ノードは移らない → 離れてから出口を選ぶ → 押し直しても行き先が変わらず、選んだノードへ移る
    {
      const r = {};
      const node0 = await page.evaluate(() => (window.__node0 = currentNodeId));
      await page.keyboard.press('Escape');
      await sleep(600);
      r.stayed = await page.evaluate(() => document.querySelectorAll('.exitArrow').length === 0 && !heroForcedGoal && !nodePendingExit);
      const exitAt = await page.evaluate(() => { const n = RUN.byId[currentNodeId]; const ex = n.exits[0]; return { at: ex.at, to: ex.to, door: isDoorBlocking(ex.at[0], ex.at[1]) }; });
      const clickNear = (at, far) => page.evaluate((at, far) => {
        const T = TILE_SIZE; const hero = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
        const m = new Set([hero.join(',')]); let cur = [hero];
        while (cur.length) { const nx = []; for (const [x, y] of cur) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const a = x + dx, b = y + dy, k = a + ',' + b; if (m.has(k) || isTileWall(a, b)) continue; m.add(k); nx.push([a, b]); } cur = nx; }
        let best = null; const ok = (el) => clickMoveTargetAllowed(el) && !(el.closest && el.closest('.enemy'));   // 12/29: ゲーム自身の受け口に合わせる (html に当たった押しも床として受ける)。敵の絵は除く
        for (const k of m) { const [tx, ty] = k.split(',').map(Number); if (!visitedTiles.has(ty * 100 + tx)) continue; const sx = ((tx * T + T / 2) - camX) * camZ, sy = ((ty * T + T / 2) - camY) * camZ; if (sx < 40 || sy < 40 || sx > innerWidth - 40 || sy > innerHeight - 40) continue; if (!ok(document.elementFromPoint(sx, sy))) continue; const d = Math.hypot(tx - at[0], ty - at[1]); const sc = far ? -d : d; if (!best || sc < best.sc) best = { x: Math.round(sx), y: Math.round(sy), sc, tx, ty, d }; }
        return best; }, at, !!far);
      for (let k = 0; k < 8; k++) {
        const on = await page.evaluate((at) => { const T = TILE_SIZE; const sx = ((at[0] * T + T / 2) - camX) * camZ, sy = ((at[1] * T + T / 2) - camY) * camZ; return sx >= 40 && sy >= 40 && sx <= innerWidth - 40 && sy <= innerHeight - 40; }, exitAt.at);
        if (on) break;
        const a = await clickNear(exitAt.at, false); if (!a) break;
        await page.mouse.click(a.x, a.y);
        await botUntil(page, { mode: 'passive' }, () => !window.__clickMoveState().dest && !heroSliding, 30000, {}, 'near exit');
      }
      await sleep(700);
      const m10 = await logLen(page);
      const sc = await page.evaluate((at) => { const T = TILE_SIZE; return [Math.round(((at[0] * T + T / 2) - camX) * camZ), Math.round(((at[1] * T + T / 2) - camY) * camZ)]; }, exitAt.at);
      await page.mouse.click(sc[0], sc[1]);
      await sleep(250);
      const set = (await logSince(page, m10)).find(x => x.kind === 'set');
      if (set) await botUntil(page, { mode: 'passive' }, () => !window.__clickMoveState().dest && !heroSliding, 30000, {}, 'to door');
      await sleep(3000);
      const at1 = await page.evaluate(() => ({ node: currentNodeId, t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], pend: !!nodePendingExit }));
      r.doorFront = !!set && set.exact === false && Math.abs(at1.t[0] - exitAt.at[0]) + Math.abs(at1.t[1] - exitAt.at[1]) <= 2;
      r.noMove = at1.node === node0 && !at1.pend;
      // 出口から離れる (矢印が出るまで・最大 3 回押す)
      for (let k = 0; k < 3; k++) {
        // 矢印が出ていれば「留まる」で閉じてから離れる (矢印の間は床の押しを捨てるため)
        if (await page.evaluate(() => document.querySelectorAll('.exitArrow').length > 0)) { await page.keyboard.press('Escape'); await sleep(600); }
        if (await page.evaluate((at) => { const t = [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)]; return Math.abs(t[0] - at[0]) + Math.abs(t[1] - at[1]) >= 3; }, exitAt.at)) break;
        const a = await clickNear(exitAt.at, true);
        if (!a || a.d < 3) { if (process.env.CM_DEBUG) console.log('  [10] away ' + k + ' 押す床なし ' + JSON.stringify(a)); break; }
        await page.mouse.click(a.x, a.y);
        const mA = await logLen(page);
        await botUntil(page, { mode: 'passive' }, () => !window.__clickMoveState().dest && !heroSliding, 40000, {}, 'away');
        if (process.env.CM_DEBUG) console.log('  [10] away ' + k + ' 押した=' + JSON.stringify(a) + ' 記録=' + JSON.stringify(await logSince(page, mA)) + ' 主人公=' + JSON.stringify(await heroTile(page)));
      }
      const ar = await botUntil(page, { mode: 'passive' }, () => document.querySelectorAll('.exitArrow').length > 0, 60000, {}, 'arrows again');
      r.away = await page.evaluate((at) => { const t = [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)]; return Math.abs(t[0] - at[0]) + Math.abs(t[1] - at[1]); }, exitAt.at);
      let chosenTo = null, dropsOk = false, goalSame = false, midNode = null;
      if (ar.ok) {
        await sleep(800);
        const a = await page.evaluate(PLAN, { mode: 'full' });
        if (a.kind === 'arrow') {
          chosenTo = a.to;
          await page.mouse.click(a.x, a.y);
          await sleep(700);
          const g0 = await page.evaluate(() => heroForcedGoal ? [heroForcedGoal.tx, heroForcedGoal.ty] : null);
          const m11 = await logLen(page);
          // 押し直し 3 回 (床・別の床・扉のマス)
          for (const p of [[300, 300], [900, 500], sc]) { await page.mouse.click(p[0], p[1]); await sleep(250); }
          const l11 = await logSince(page, m11);
          const g1 = await page.evaluate(() => ({ g: heroForcedGoal ? [heroForcedGoal.tx, heroForcedGoal.ty] : null, dest: window.__clickMoveState().dest, node: currentNodeId }));
          midNode = g1.node;
          dropsOk = l11.length >= 3 && l11.every(x => x.kind === 'drop') && !g1.dest;
          goalSame = JSON.stringify(g0) === JSON.stringify(g1.g) && !!g0;
          r.dropWhy = l11.map(x => x.kind + ':' + (x.why || '')).join(',');
        }
      }
      const moved = await botUntil(page, { mode: 'passive' }, () => currentNodeId !== window.__node0 && !nodeBusy, 90000, {}, 'node move');
      const node1 = await page.evaluate(() => currentNodeId);
      add('10', '「留まる」のあと出口を押しても扉の前まで・ノードは移らない／出口を選んだあとの押し直しで行き先が変わらず、選んだノードへ移る',
        r.stayed && r.doorFront && r.noMove && ar.ok && r.away >= 3 && dropsOk && goalSame && midNode === node0 && moved.ok && node1 === chosenTo,
        `留まる=${r.stayed} 出口のマス=${exitAt.at}（閉じた扉=${exitAt.door}） 押した→歩いた先=${set ? set.tx + ',' + set.ty : 'なし'}（扉の前=${r.doorFront}） 3 秒待ってもノード=${at1.node}（移らない=${r.noMove}） 離れて矢印がまた出た=${ar.ok}（出口から ${r.away} マス） 選んだ出口=${chosenTo} 押し直し 3 回=${r.dropWhy}（全部捨てた=${dropsOk}） 出口の行き先そのまま=${goalSame} 押し直しの間のノード=${midNode} 移った先=${node1}`);
    }

    // (7) n1: 見えていない敵へ床だけで近づく → 敵が見えても止まらず、押した床 (光った床) に着くまで戦闘にならない
    //   (2026-12-29 判断 8 の置き換え・判断 A い): 歩いている間は 戦闘の開始・敵の殴り始め・触れて当たる・主人公の振り がどれも起きない。着いたら戦闘
    await settleR2(page, 30000);
    let r7 = { hold: false };
    await page.evaluate(() => {
      // 検証のページの中だけで数える (呼ぶ回数を数えるだけ・中身は今のまま)
      window.__w7 = { dmg: 0, swing: 0, atk: 0, glowOff: 0, frames: 0 };
      const origDmg = damagePlayer;
      damagePlayer = function () { if (!encounterActive && clickMoveWalkingToFloor()) window.__w7.dmg++; return origDmg.apply(this, arguments); };
    });
    const cands = await page.evaluate(() => { const T = TILE_SIZE; const seen = new Set(clickMoveSeenEnemyIds()); const h = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
      return enemies.map((e, i) => ({ i, alive: e.alive && !e.inactive && !e.passiveNpc, seen: seen.has(i), t: [Math.floor((e.x + e.def.displaySize / 2) / T), Math.floor((e.y + e.def.displaySize / 2) / T)] }))
        .filter(o => o.alive && !o.seen).sort((a, b) => Math.hypot(a.t[0] - h[0], a.t[1] - h[1]) - Math.hypot(b.t[0] - h[0], b.t[1] - h[1])); });
    console.log('  [7] ノード=' + (await page.evaluate(() => currentNodeId)) + ' 見えていない敵=' + JSON.stringify(cands.map(c => c.i + '@' + c.t)) + ' 主人公=' + JSON.stringify(await heroTile(page)));
    for (const c of cands) {
      for (let hop = 0; hop < 14 && !r7.done; hop++) {
        const m = await logLen(page);
        const a = await botStep(page, { mode: 'toward', enemy: c.i }, stats);
        for (let k = 0; k < 600; k++) {
          const s = await page.evaluate(() => { const st = window.__clickMoveState(); const w = clickMoveWalkingToFloor();
            if (w && !encounterActive) { window.__w7.frames++; if (attackActive) window.__w7.swing++; if (enemies.some(e => e.alive && e.state === 'attack')) window.__w7.atk++;
              if (document.getElementById('clickMoveGlow').style.display !== 'block') window.__w7.glowOff++; }
            return { dest: !!st.dest, sl: !!heroSliding, enc: !!(encounterActive || encounterRunning), busy: !!(skillCheckActive || dialogPaused || narrationHold || narrationPlaying) }; });
          if (s.enc) break;
          if (!s.dest && !s.sl && !s.busy) break;
          const dlg = await page.evaluate(PLAN, { mode: 'passive' });
          if (dlg.kind === 'choice') { await page.mouse.click(dlg.x, dlg.y); await sleep(400); }
          else if (dlg.kind === 'narr') await page.evaluate(() => document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
          await sleep(40);
        }
        // 着いた次のコマで戦闘が始まる (判断 B あ)。道具の次の押しが先に入らないよう、少し待ってから見る
        await sleep(300);
        const lg = await logSince(page, m);
        if (process.env.CM_DEBUG) console.log('  [7] hop ' + hop + ' ' + JSON.stringify(a) + ' 記録=' + JSON.stringify(lg.slice(-4)) + ' 主人公=' + JSON.stringify(await heroTile(page)));
        const enc = await page.evaluate(() => !!(encounterActive || encounterRunning));
        if (lg.some(r => r.kind === 'hold')) r7.hold = true;
        // 押した床へ歩き出してから (押して 300ms より後に) 戦闘で行き先が消えたら「途中で戦闘になった」(あってはならない)
        { let lastSet = null; for (const r of lg) { if (r.kind === 'set') lastSet = r;
            if (r.kind === 'clear' && r.why === 'encounter' && (!lastSet || (lastSet.enemy < 0 && r.at - lastSet.at > 300))) r7.encMidway = (r7.encMidway || 0) + 1; } }
        if (lg.some(r => r.kind === 'clear' && r.why === 'enemy')) r7.oldStop = true;                              // 前の「見えたら止まる」(あってはならない)
        if (enc) { const fc = lg.filter(r => r.kind === 'clear' && (r.why === 'arrive' || r.why === 'blocked')); r7.encAfter = fc.length ? fc[fc.length - 1].why : '(行き先なし)'; r7.done = true; break; }
        if (a.kind === 'wait' && a.why && a.why.indexOf('noprogress') === 0) break;
      }
      if (r7.done) { r7.enemy = c.i; break; }
    }
    r7.w = await page.evaluate(() => window.__w7);
    if (r7.done) {
      r7.encStarted = true;
      await sleep(1500);
      const m3 = await logLen(page);
      await page.mouse.click(640, 420);
      await sleep(200);
      const l3 = await logSince(page, m3);
      r7.busyDrop = l3.length > 0 && l3.every(r => r.kind === 'drop');
      r7.glowInEnc = await page.evaluate(() => document.getElementById('clickMoveGlow').style.display === 'block');
      const t0 = Date.now();
      const endR = await botUntil(page, { mode: 'passive' }, () => !(encounterActive || encounterRunning) && currentPhase === 'explore' && !narrationHold && !narrationPlaying, 300000, stats, 'n1 encounter end');
      r7.encEnded = endR.ok; r7.encMs = Date.now() - t0;
      r7.afterDest = await page.evaluate(() => window.__clickMoveState().dest);
    }
    const w7 = r7.w || {};
    add('7', '押した床（光った床）へ歩く途中で敵が見えても止まらず、着くまで戦闘にならない（敵は殴り始めず・触れても当たらず・主人公も振らない）。着いたら戦闘・オートバトルは今のまま',
      r7.hold && !r7.encMidway && !r7.oldStop && (r7.encAfter === 'arrive' || r7.encAfter === 'blocked') && w7.frames > 0 && w7.dmg === 0 && w7.swing === 0 && w7.atk === 0 && w7.glowOff === 0 &&
        r7.encStarted && r7.busyDrop && !r7.glowInEnc && r7.encEnded && !r7.afterDest && ST.busyDrop,
      `戦闘を後回しにした=${r7.hold} 途中で戦闘になった回=${r7.encMidway || 0} 前の止まり=${!!r7.oldStop} 戦闘の前の行き先の消え方=${r7.encAfter}（arrive=着いた・blocked=ふさがれた） 歩いた間の見た回=${w7.frames} 当たった=${w7.dmg} 主人公の振り=${w7.swing} 敵の殴り=${w7.atk} 光っていない回=${w7.glowOff} 戦闘中の床は捨てた=${r7.busyDrop}（n0 でも=${ST.busyDrop}:${ST.busyWhy}） 戦闘中に光が消えた=${!r7.glowInEnc} 戦闘が終わった=${r7.encEnded}（${Math.round((r7.encMs || 0) / 1000)} 秒） 戦闘のあと行き先なし=${!r7.afterDest}`);
    await page.close();
  }

  // ── (11) 1 歩あたりの await/sleepMs の回数がおまかせと同じ ──
  //   主人公の 1 マス (heroSlideOneTileExplore) が自分で呼ぶ await/sleepMs の回数と順番を数える。
  //   仲間の番・敵の番・見た目の待ち (glideExpWaitHero) の「中で」呼ばれる sleepMs/slideAnim は、仲間の追いかけの長さで
  //   変わる (場面しだい) ので「中」として別に数え、参考に出す。glideExpWaitHero の回数は、敵や近づく出来事が近いマス (2 回) と
  //   静かなマス (1 回) で変わる = 歩きの種類。種類ごとに、おまかせとクリック移動の「自分の呼び出しの順番」が同じことを確かめる。
  //   (2026-12-27 直し: 前の比べ方は「中」も足していたので、場面が違うだけで赤になった)
  if (want('11')) {
    const instrument = (page) => page.evaluate(() => {
      const ABBR = { sleepMs: 'S', waitSkillCheckIdle: 'W', exploreAllyTurn: 'A', exploreEnemyTurn: 'E', glideExpWaitHero: 'G', slideAnim: 's' };
      const NEST = new Set(['exploreAllyTurn', 'exploreEnemyTurn', 'glideExpWaitHero']);
      let inner = 0, cur = null;
      window.__steps = [];
      for (const n of Object.keys(ABBR)) {
        const f = window[n];
        window[n] = function () {
          if (cur) { if (inner === 0) cur.seq.push(ABBR[n]); else cur.nest[ABBR[n]] = (cur.nest[ABBR[n]] || 0) + 1; }
          if (!NEST.has(n)) return f.apply(this, arguments);
          inner++;
          let r; try { r = f.apply(this, arguments); } catch (e) { inner--; throw e; }
          return Promise.resolve(r).finally(() => { inner--; });
        };
      }
      // 近いと見た理由 (a = 近づく出来事・e = 敵) も控える (読むだけ)
      for (const [n, c] of [['glideExpApproachNear', 'a'], ['glideExpEnemyNear', 'e']]) { const f = window[n]; window[n] = function () { const r = f.apply(this, arguments); if (cur && r) cur.why[c] = 1; return r; }; }
      const hs = window.heroSlideOneTileExplore;
      window.heroSlideOneTileExplore = function (wp, old) {
        if (heroSliding || cur) return hs.apply(this, arguments);
        const me = cur = { seq: [], nest: {}, why: {} };
        const r = hs.apply(this, arguments);
        Promise.resolve(r).then(() => { if (cur === me) cur = null; window.__steps.push({ seq: me.seq.join(''), nest: me.nest, why: Object.keys(me.why).join(''), to: [wp.tx, wp.ty] }); });
        return r;
      };
    });
    const cls = (d) => (d.seq.match(/G/g) || []).length;
    // 先にクリック移動で歩き、押した床を控える。おまかせも同じ床を歩かせて比べる (場所が違うと「近い/静か」の種類が変わるため)
    const clicked = [];
    const p1 = await newPage(browser);
    await boot(p1, 'clickmove=1');
    await sleep(800); await settle(p1); await neutralize(p1);
    await waitIdle(p1, 30000); await settle(p1);
    await instrument(p1);
    for (let hop = 0; hop < 8; hop++) {
      const n = await p1.evaluate(() => window.__steps.length); if (n >= 18) break;
      const c = await candidates(p1, { min: 4, max: 9 });
      const t = c.list.sort((a, b) => b.d - a.d)[0]; if (!t) break;
      clicked.push([t.tx, t.ty]);
      await p1.mouse.click(t.sx, t.sy);
      await waitArrive(p1, t.tx, t.ty, 30000);
    }
    const s1 = await p1.evaluate(() => window.__steps.slice());
    if (flag('debug11')) console.log('[11 debug p1] ' + JSON.stringify(s1.map(d => d.why + '@' + d.to)));
    await p1.close();
    const p0 = await newPage(browser);
    await boot(p0, 'clickmove=0');
    await sleep(800); await settle(p0, true); await neutralize(p0); await instrument(p0);
    // おまかせにも、クリック移動で押した床の順に、検証のページの中だけで落とし物を置いて取りに行かせる ((P1) と同じ置き方・乱数は引かない)
    const placeDrop0 = (t) => p0.evaluate((t) => { const e = enemies[0]; e.weaponVisible = true; e.weaponX = t[0] * TILE_SIZE + TILE_SIZE / 2 - 13; e.weaponY = t[1] * TILE_SIZE + TILE_SIZE / 2 - 13; }, t);
    let di = 0;
    for (let i = 0; i < 1200; i++) {
      const st = await p0.evaluate(() => ({ n: window.__steps.length, v: !!enemies[0].weaponVisible }));
      if (st.n >= 40) break;
      if (!st.v) { if (di >= clicked.length) break; await placeDrop0(clicked[di++]); }
      await p0.evaluate(() => { if (skillCheckActive || dialogPaused || narrationHold || narrationPlaying) document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }); await sleep(150);
    }
    for (let i = 0; i < 40; i++) { if (!(await p0.evaluate(() => !!heroSliding))) break; await sleep(150); }
    const s0 = await p0.evaluate(() => window.__steps.slice());
    if (flag('debug11')) console.log('[11 debug p0] ' + JSON.stringify(s0.map(d => d.why + '@' + d.to)) + ' 置いた=' + di + '/' + clicked.length);
    await p0.close();
    const byCls = (s) => { const m = {}; for (const d of s) { const k = cls(d); (m[k] = m[k] || {}); m[k][d.seq] = (m[k][d.seq] || 0) + 1; } return m; };
    const b0 = byCls(s0), b1 = byCls(s1);
    const shared = Object.keys(b1).filter(k => k in b0);
    // 種類ごとに 1 通りの順番しか無いこと (場面で変わらない) と、両方にある種類では同じ順番であること
    const oneEach = (b) => Object.values(b).every(m => Object.keys(m).length === 1);
    const sameOrder = shared.every(k => Object.keys(b0[k]).join() === Object.keys(b1[k]).join());
    // 自分で呼ぶ判定待ち・仲間の番・敵の番・sleepMs はどの歩きも 1 回ずつ (種類で変わるのは G と s だけ)
    const fixed = (d) => ['W', 'A', 'E', 'S'].every(c => (d.seq.split(c).length - 1) === 1);   // 主人公の滑り s は静かなマスでは呼ばない (論理を先に着ける) = 種類で決まる
    const allFixed = s0.concat(s1).every(fixed);
    const nestSum = (s) => { const t = {}; for (const d of s) for (const [k, v] of Object.entries(d.nest)) t[k] = (t[k] || 0) + v; return t; };
    add('11', '1 歩あたりの await/sleepMs の回数がおまかせと同じ（主人公の 1 マスが自分で呼ぶ sleepMs・判定待ち・仲間の番・敵の番・見た目の待ち・滑りの回数と順番を、歩きの種類ごとに比べる）',
      s0.length >= 12 && s1.length >= 12 && shared.length >= 1 && Object.keys(b1).every(k => k in b0) && oneEach(b0) && oneEach(b1) && sameOrder && allFixed,
      `おまかせ ${s0.length} 歩=${JSON.stringify(b0)} ／ クリック移動 ${s1.length} 歩=${JSON.stringify(b1)} ／ 両方にある種類（G の回数）=${shared} 順番が同じ=${sameOrder} クリックの種類が全部おまかせにもある=${Object.keys(b1).every(k => k in b0)} どの歩きも W/A/E/S が 1 回ずつ=${allFixed}`
      + ` ／ 参考（中で呼ばれた分・場面しだい） おまかせ=${JSON.stringify(nestSum(s0))} クリック=${JSON.stringify(nestSum(s1))}`);
  }

  // ── (13') 気になる点 1: 壁 1 枚向こう 170px 以内・視線なしの敵 ──
  if (want('13')) {
    const res = {};
    for (const qs of ['clickmove=1', 'clickmove=0']) {
      const page = await newPage(browser);
      await boot(page, qs);
      await sleep(2500);
      await settle(page, qs === 'clickmove=0');
      const setup = await page.evaluate(SWING_SETUP);
      if (setup.err) { res[qs] = { err: setup.err }; await page.close(); continue; }
      await settle(page, qs === 'clickmove=0');
      await page.evaluate((H) => { playerX = H[0] * TILE_SIZE + SNAP_X_OFFSET; playerY = H[1] * TILE_SIZE + SNAP_Y_OFFSET; facing = 'right'; heroPath = []; heroPathGoal = null; window.__sw = 0; }, setup.pick.H);
      await sleep(6000);
      const s1 = await page.evaluate(() => ({ sw: window.__sw, t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], enc: !!(encounterActive || encounterRunning), skips: window.__clickMoveState ? window.__clickMoveState().blindSkips : null }));
      const r = { setup, idleSwings: s1.sw, idleSkips: s1.skips, enc: s1.enc, idleTile: s1.t };
      const H = setup.pick.H;
      if (qs === 'clickmove=1') {
        const sc = await page.evaluate((tx, ty) => [Math.round(((tx * TILE_SIZE + TILE_SIZE / 2) - camX) * camZ), Math.round(((ty * TILE_SIZE + TILE_SIZE / 2) - camY) * camZ)], H[0] - 3, H[1]);
        const t0 = Date.now();
        await page.mouse.click(sc[0], sc[1]);
        let arrived = false;
        for (let i = 0; i < 200 && !arrived; i++) { const t = await page.evaluate(() => [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)]); arrived = t[0] === H[0] - 3 && t[1] === H[1]; if (!arrived) await sleep(100); }
        r.arrived = arrived; r.walkMs = Date.now() - t0; r.swings = await page.evaluate(() => window.__sw);
        r.set = (await page.evaluate(() => window.__clickMoveState().log.filter(x => x.kind === 'set').length)) > 0;
      } else {
        await sleep(6000);
        const s2 = await page.evaluate(() => ({ sw: window.__sw, t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)] }));
        r.swings12 = s2.sw; r.tile12 = s2.t;
      }
      res[qs] = r;
      await page.close();
    }
    const c = res['clickmove=1'] || {}, o = res['clickmove=0'] || {};
    add("13'", '気になる点 1: 壁 1 枚向こう 170px 以内（視線なし）の敵 — クリック移動では素振りをせず、押した床へ歩ける',
      !c.err && c.setup && c.setup.los === false && c.idleSwings === 0 && c.idleSkips > 0 && !c.enc && c.set && c.arrived && c.swings === 0,
      c.err ? '置けなかった: ' + c.err : `置いた所: 主人公=${c.setup.pick.H} ${c.setup.pick.door ? '扉' : '壁'}=${c.setup.pick.W} 敵=${c.setup.enemy}（${c.setup.dist}px・視線=${c.setup.los}） 立って 6 秒の素振り=${c.idleSwings}（振らなかった判定=${c.idleSkips} 回） 戦闘=${c.enc} 左 3 マスを押して着いた=${c.arrived}（${c.walkMs}ms・その間の素振り=${c.swings}）`
      + ` ／ 参考 おまかせ（直さない）: 立って 6 秒の素振り=${o.idleSwings} 12 秒で ${o.swings12} 回・主人公 ${o.idleTile}→${o.tile12}`);
  }

  // ── (12) 酒場から出発して、制覇までクリックだけで遊ぶ ──
  if (want('play')) {
    const sc = PLAY || 'goblin-mine';
    const page = await newPageBare(browser);
    await page.goto(URL + '/tavern.html?dev=1&recruittalk=0&handout=0', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction("typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function' && typeof scenarios !== 'undefined'" + (sc === 'haigane-ch1' ? " && window.__haiganeTV && window.__haiganeTV.buildSynthetic" : ''), { timeout: 60000 });
    await sleep(300);
    const OMA = flag('omakase');   // 参考の腕 (2026-12-27): 同じ出発でおまかせのまま遊ぶ。全滅がクリック移動のせいかを分けるため
    const XP = arg('xp', null);    // 参考 (2026-12-27): 一行の経験値を検証のページの中だけで置く (塔は経験値 0 の一行だとおまかせでも全滅する)
    const kick = await page.evaluate((sc, OMA, XP) => {
      try {
        if (XP) localStorage.setItem('dragonfighters.xp', String(XP));
        if (OMA) sessionStorage.removeItem('dragonfighters.clickMove');   // 参考の腕: おまかせで同じように遊ぶ
        else sessionStorage.setItem('dragonfighters.clickMove', '1');   // 酒場では ?clickmove=1 を付けない = index は写しで ON になる
        sessionStorage.setItem('dragonfighters.worldOff', '1');    // 地方全景を挟まない
        prepScenario = sc === 'haigane-ch1' ? window.__haiganeTV.buildSynthetic() : scenarios.find(s => s.id === sc);
        if (!prepScenario) return { err: 'no scenario ' + sc };
        regeneratePartyMembers(); departToScenario();
        return { ok: true, party: (selection.partyMembers || []).length };
      } catch (e) { return { err: String(e && e.message || e) }; }
    }, sc, OMA, XP);
    if (kick.err) { add('12', sc + ' を制覇までクリックだけで遊ぶ', false, '出発できない: ' + kick.err); await page.close(); return; }
    await page.waitForFunction("location.pathname.indexOf('index.html') >= 0 && typeof heroAI === 'function' && typeof CLICKMOVE_ON !== 'undefined'", { timeout: 60000 });
    const boot0 = await page.evaluate(() => ({ q: location.search, on: CLICKMOVE_ON, eng: CLICKMOVE_ON && clickMoveEngaged(), sc: scenarioId, wd: navigator.webdriver }));
    await waitGameStarted(page);
    const stats = {};
    const t0 = Date.now();
    const nodes = [];
    let res = null;
    const MAXMS = parseInt(arg('maxms', '1500000'), 10);
    let lastLog = Date.now();
    const deadline = t0 + MAXMS;
    while (Date.now() < deadline) {
      res = await botUntil(page, { mode: OMA ? 'omakase' : 'full' }, () => !!dungeonCleared || !!gameOver, Math.min(60000, deadline - Date.now()), stats, 'play');
      const n = await page.evaluate(() => typeof currentNodeId !== 'undefined' ? currentNodeId : null); if (nodes[nodes.length - 1] !== n) nodes.push(n);
      if (res.ok) break;
      if (res.why && res.why.indexOf('timeout') !== 0) break;
      if (Date.now() - lastLog > 120000) { lastLog = Date.now(); console.log('  [play] ' + Math.round((Date.now() - t0) / 1000) + ' 秒 ノード=' + n + ' 手=' + JSON.stringify(stats) + ' ' + (await page.evaluate(SIG))); }
    }
    const fin = await page.evaluate(() => ({ cleared: !!dungeonCleared, over: !!gameOver, node: typeof currentNodeId !== 'undefined' ? currentNodeId : null, hp, sets: window.__clickMoveState ? window.__clickMoveState().log.filter(x => x.kind === 'set').length : null }));
    add('12', OMA ? sc + ' を酒場から出発して制覇までおまかせで遊ぶ（参考の腕・クリック移動は OFF）' : sc + ' を酒場から出発して制覇までクリックだけで遊ぶ（床・敵・矢印・選択は page.mouse.click）',
      (OMA ? boot0.on === false : boot0.on && boot0.eng) && boot0.q.indexOf('clickmove') < 0 && fin.cleared && !fin.over,
      `${XP ? '経験値=' + XP + ' ' : ''}出発=${JSON.stringify(boot0)} 制覇=${fin.cleared} 全滅=${fin.over} 最後のノード=${fin.node} 通ったノード=${nodes.join('→')} かかった=${Math.round((Date.now() - t0) / 1000)} 秒 手=${JSON.stringify(stats)} 行き先が決まった回数(記録の末尾 400 件中)=${fin.sets}${res && !res.ok ? ' 止まった理由=' + res.why + ' ' + JSON.stringify(res.last) + ' ' + (res.sig || '') : ''}`);
    await page.close();
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ★2026-12-30 3 回目「見せ方と iPhone、既定の切り替え」(13)〜(17)（設計書 §4 の 3 回目・判断 4・5・13・14・小さな点 17）
//   (13) 行き先の印（押した床が光る・届かない所は × と歩く先の光）が既定（クエリ無し）でも出て、着いたら消える
//   (14) おまかせボタン（本物のクリック）で今の自動探索に替わり、もう一度でクリック移動。選んだ方を覚える・戦闘中は戦闘のあと・
//        パソコン幅で他の UI に重ならない（§e3a〜c の一致は measure_smooth_motion --clickmove の「ボタンでおまかせ」の腕）
//   (15) iPhone の大きさ（390×844・page.touchscreen.tap）でタップ 1 回で歩く・ダブルタップで拡大しない（床の上が touch-action: manipulation）・
//        ボタンが下の HP 欄・撤退・⚙・☰ に重ならない・ボタンのタップでおまかせ（touch-action も元に戻る）
//   (16) クエリ無しの素の index.html の分岐（webdriver の印を検証のページの中だけで false にして代用）:
//        素の既定 = クリック移動 / webdriver・?autoplay・?diag=1 = おまかせ / 保存した選択 / URL が保存より先 / ボタンで URL の写しを消す
//   (17) 方向の案内: 立ち止まって少し経ち、見えている敵がいないときだけ、残りの敵の方向に小さな矢印と「敵 あと N」。歩くと消える
//   負のコントロール: --negative nodefault … 既定の切り替えを外す → (16) が赤 / --negative notouch … touch-action を外す → (15) が赤
//   --shot3 <フォルダ> : スマホ幅とパソコン幅の画面の写しを撮る（クリック移動の既定・おまかせボタン・方向の案内・光った床）
// ══════════════════════════════════════════════════════════════════════════════
const PREF = 'dragonfighters.clickMovePref';
async function newPagePlain(browser, opt) {
  opt = opt || {};
  const page = await browser.newPage();
  await page.setViewport({ width: opt.w || 1280, height: opt.h || 800, deviceScaleFactor: opt.dsf || 1, isMobile: !!opt.mobile, hasTouch: !!opt.mobile });
  page.on('pageerror', e => console.error('  PAGEERROR ' + e.message));
  await page.evaluateOnNewDocument((spoof) => {
    // 「webdriver 無しで開いた想定」= 検証のページの中だけで navigator.webdriver を false にする（設計書 (16) の代用）
    try { if (spoof) Object.defineProperty(Navigator.prototype, 'webdriver', { configurable: true, get: () => false }); } catch (e) {}
    try {
      if (!sessionStorage.getItem('__cmBooted')) {
        [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
        sessionStorage.setItem('__cmBooted', '1');
      }
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '45000');   // Lv10 → 仲間 3 人
      // 起動の見張り (js/start-guard.js) は webdriver 無し・クエリ無しだとタイトルへ送る。酒場から来た想定 (同じサイトの referrer + 30 分以内) にする
      localStorage.setItem('dfLastSeenAt', String(Date.now()));
    } catch (e) {}
  }, opt.spoof !== false);
  return page;
}
async function loadPlain(page, qs) {
  await page.goto(URL + '/index.html' + (qs ? '?' + qs : ''), { waitUntil: 'domcontentloaded', timeout: 60000, referer: URL + '/tavern.html' });
  if (!/\/index\.html/.test(page.url())) throw new Error('index.html から別の画面へ送られた: ' + page.url());
  await page.waitForFunction("typeof buildNode === 'function' && typeof clickMoveDecideMode === 'function' && document.getElementById('combatLog')", { timeout: 60000 });
  return page.evaluate(() => ({ on: CLICKMOVE_ON, why: CLICKMOVE_START.why, seam: typeof window.__clickMoveState, btn: !!document.getElementById('cmToggle'),
    wd: navigator.webdriver, pref: localStorage.getItem('dragonfighters.clickMovePref'), ss: sessionStorage.getItem('dragonfighters.clickMove') }));
}
async function bootPlain(page, qs) {
  const st = await loadPlain(page, qs);
  await page.evaluate(() => { try { if (typeof gameStarted === 'undefined' || !gameStarted) startGame(); } catch (e) {} });
  await waitGameStarted(page);
  return st;
}
const btnInfo = (page) => page.evaluate(() => {
  const el = document.getElementById('cmToggle');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const shown = (x) => {
    for (let n = x; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false; }
    const b = x.getBoundingClientRect(); return b.width > 1 && b.height > 1;
  };
  const hits = [];
  for (const x of document.querySelectorAll('button, .hpChip, #phaseIndicator, #objectiveHud, #combatLog, #hpMiniBar, #info, #settingsBtn, #partyToggleBtn, #partyPanel, #skillCheckCard, #choiceDialog')) {
    if (x === el || el.contains(x) || x.contains(el) || !shown(x)) continue;
    const b = x.getBoundingClientRect();
    if (!(b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom)) hits.push((x.id || x.className) + '@' + [b.left, b.top, b.width, b.height].map(Math.round).join(','));
  }
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), rect: [r.left, r.top, r.width, r.height].map(Math.round), shown: shown(el),
    inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, hits, text: el.textContent, pressed: el.getAttribute('aria-pressed') };
});
const cmState = (page) => page.evaluate(() => { const s = window.__clickMoveState ? window.__clickMoveState() : null;
  return { on: CLICKMOVE_ON, pref: localStorage.getItem('dragonfighters.clickMovePref'), ss: sessionStorage.getItem('dragonfighters.clickMove'),
    glow: s ? s.glow : false, cross: s ? s.cross : false, dest: s ? s.dest : null, hint: s ? s.hint : null, pending: s ? s.pending : null, idle: s ? s.idle : null,
    t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], ta: getComputedStyle(document.body).touchAction, hta: getComputedStyle(document.documentElement).touchAction, cmOn: document.body.classList.contains('cm-on') }; });
// 押すと「歩く先が押した所と違う」床 (霧の中・壁) を画面の中から 1 つ選ぶ（UI の下は検証のページの中だけで素通しにする）
async function pickOffFloor(page) {
  return page.evaluate(() => {
    const T = TILE_SIZE;
    const s = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
    const scr = (tx, ty) => [((tx * T + T / 2) - camX) * camZ, ((ty * T + T / 2) - camY) * camZ];
    const okEl = (el) => !!el && (el === document.body || el === document.documentElement || !!(el.closest && el.closest('#nodeLayer') && !el.closest('.exitArrow,.exitHint')));
    let best = null, bestD = 0;
    for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
      if (!(isTileWall(tx, ty) || !visitedTiles.has(ty * 100 + tx))) continue;
      const [sx, sy] = scr(tx, ty);
      if (sx < 60 || sy < 60 || sx > innerWidth - 60 || sy > innerHeight - 60) continue;
      if (!okEl(document.elementFromPoint(sx, sy))) continue;
      const d = Math.abs(tx - s[0]) + Math.abs(ty - s[1]);
      if (d >= 3 && d <= 9 && d > bestD) { bestD = d; best = { tx, ty, sx: Math.round(sx), sy: Math.round(sy) }; }
    }
    return best;
  });
}
async function waitHint(page, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const s = await cmState(page); if (s.hint) return s; await sleep(100); }
  return cmState(page);
}
// 案内の矢印が「いちばん近い残りの敵」の向きを指しているか（テスト側で独立に求めて、内積で比べる）
const hintAim = (page) => page.evaluate(() => {
  const el = document.getElementById('cmHint');
  if (!el || el.style.display !== 'block') return null;
  const pCX = playerX + 48, pCY = playerY + 58;
  let best = null, bestD = Infinity, n = 0;
  for (const e of enemies) {
    if (!e || !e.alive || e.inactive || e.passiveNpc || isEscortObjective(e)) continue;
    n++; const s = e.def.displaySize, d = Math.hypot(e.x + s / 2 - pCX, e.y + s / 2 - pCY);
    if (d < bestD) { bestD = d; best = [e.x + s / 2 - pCX, e.y + s / 2 - pCY]; }
  }
  const hx = parseFloat(el.style.left) - (pCX - camX) * camZ, hy = parseFloat(el.style.top) - (pCY - camY) * camZ;
  const hl = Math.hypot(hx, hy), bl = best ? Math.hypot(best[0], best[1]) : 0;
  return { n, dot: best ? (hx * best[0] + hy * best[1]) / (hl * bl) : null, r: Math.round(hl), text: el.lastChild.textContent };
});
async function shot3(page, name, label) {
  if (!SHOT3) return;
  if (!fs.existsSync(SHOT3)) fs.mkdirSync(SHOT3, { recursive: true });
  const fp = path.join(SHOT3, name + '.png');
  await page.screenshot({ path: fp });
  console.log('  [shot3] ' + fp + ' — ' + label);
}

async function runRound3(browser, add) {
  // ── (16) の素の既定 + (13)(17)(14) はこのページ（パソコン幅・クエリ無し・webdriver の印は false）──
  const pg = await newPagePlain(browser);
  const st0 = await bootPlain(pg, '');
  await sleep(800);
  await settle(pg, st0.seam !== 'function');   // おまかせで始まったときは歩き続けるので「歩いていない」を待たない
  const r16 = { plain: st0 };
  if (st0.seam !== 'function') {
    for (const k of ['13', '17', '14']) add(k, '素の既定がクリック移動でないので確かめられない', false, '素の既定=' + JSON.stringify(st0));
  }
  if (st0.seam === 'function') {
    await neutralize(pg);
    await waitIdle(pg, 30000);
    await settle(pg);
    // ── (13) 行き先の印 ──
    {
      const c = await candidates(pg, { min: 4, max: 7 });
      const t = c.list.sort((a, b) => b.d - a.d)[0];
      if (!t) throw new Error('(13) の押す床が見つからない');
      await pg.mouse.click(t.sx, t.sy);
      await sleep(150);
      const a = await cmState(pg);
      if (SHOT3) { await sleep(250); await shot3(pg, 'pc_glow', 'パソコン幅・既定（クエリ無し）: 押した床が光って歩いていく・右下におまかせボタン'); }
      const ok = await waitArrive(pg, t.tx, t.ty, 20000);
      await sleep(200);
      const b = await cmState(pg);
      await pg.evaluate(() => { const st = document.createElement('style'); st.id = '__cmPassUi'; st.textContent = 'body > *:not(#nodeLayer), body > *:not(#nodeLayer) * { pointer-events: none !important; }'; document.head.appendChild(st); });
      const off = await pickOffFloor(pg);
      let x1 = null, ok2 = false, x2 = null;
      if (off) {
        await pg.mouse.click(off.sx, off.sy);
        await sleep(150);
        x1 = await cmState(pg);
        ok2 = x1.dest ? await waitArrive(pg, x1.dest.tx, x1.dest.ty, 30000) : false;
        await sleep(800);
        x2 = await cmState(pg);
      }
      await pg.evaluate(() => { const st = document.getElementById('__cmPassUi'); if (st) st.remove(); });
      const pass = a.glow && a.dest && a.dest.tx === t.tx && a.dest.ty === t.ty && ok && !b.glow && !b.dest &&
        !!off && x1 && x1.cross && x1.glow && x1.dest && x1.dest.exact === false && ok2 && !x2.glow && !x2.cross;
      add('13', '行き先の印: 既定（クエリ無し）でも押した床が光り、着いたら消える・届かない所は × と歩く先の光（着いたら両方消える）', pass,
        `押した=${t.tx},${t.ty} 押した直後 光=${a.glow} 着いた=${ok} 着いたあと 光=${b.glow} 行き先=${JSON.stringify(b.dest)} / 霧・壁=${off ? off.tx + ',' + off.ty : '無し'} ×=${x1 && x1.cross} 光=${x1 && x1.glow} 歩く先=${x1 && x1.dest ? x1.dest.tx + ',' + x1.dest.ty + ' exact=' + x1.dest.exact : null} 着いた=${ok2} 着いたあと 光=${x2 && x2.glow} ×=${x2 && x2.cross}`);
    }
    await waitIdle(pg, 8000);
    // ── (17) 方向の案内 ──
    {
      const h1 = await waitHint(pg, 6000);
      const aim = await hintAim(pg);
      if (SHOT3) await shot3(pg, 'pc_hint', 'パソコン幅・既定: 立ち止まると残りの敵の方向に小さな矢印と「敵 あと N」・右下におまかせボタン');
      const c = await candidates(pg, { min: 3, max: 6 });
      const t = c.list[0];
      await pg.mouse.click(t.sx, t.sy);
      await sleep(300);
      const h2 = await cmState(pg);
      await waitArrive(pg, t.tx, t.ty, 20000);
      const h3 = await waitHint(pg, 6000);
      const pass = !!h1.hint && h1.hint.kind === 'enemy' && aim && aim.n > 0 && aim.text === ('敵 あと ' + aim.n) && aim.dot > 0.95 && !h2.hint && !!h3.hint;
      add('17', '方向の案内: 立ち止まって見えている敵がいないとき、残りの敵の方向に小さな矢印と「敵 あと N」・歩くと消え、止まるとまた出る', pass,
        `案内=${JSON.stringify(h1.hint)} 残りの敵=${aim && aim.n} 向きの一致(内積)=${aim && aim.dot != null ? aim.dot.toFixed(3) : null} 主人公からの距離=${aim && aim.r}px 歩いている間=${JSON.stringify(h2.hint)} 着いて止まったあと=${JSON.stringify(h3.hint)}`);
    }
    // ── (14) おまかせボタン ──
    {
      const res = [];
      const b0 = await btnInfo(pg);
      res.push({ k: 'パソコン幅で見えていて他の UI に重ならない', pass: !!b0 && b0.shown && b0.inView && b0.hits.length === 0 && b0.pressed === 'false' && /おまかせ/.test(b0.text) && !/おまかせ中/.test(b0.text), why: JSON.stringify(b0) });
      const m = await recMark(pg);
      await pg.mouse.click(b0.x, b0.y);
      await sleep(250);
      const s1 = await cmState(pg);
      const b1 = await btnInfo(pg);
      res.push({ k: '押すとおまかせ・選んだ方を覚える', pass: s1.on === false && s1.pref === '0' && !s1.glow && !s1.hint && !s1.cmOn && b1.pressed === 'true' && /おまかせ中/.test(b1.text), why: JSON.stringify({ on: s1.on, pref: s1.pref, glow: s1.glow, hint: s1.hint, cmOn: s1.cmOn, text: b1.text }) });
      let moved = 0;
      for (let i = 0; i < 80 && moved < 2; i++) { moved = (await recMark(pg)) - m; await sleep(100); }
      res.push({ k: 'おまかせで主人公が自分で歩き出す', pass: moved >= 2, why: '歩いたマス=' + moved });
      const lg = await logLen(pg);
      const c = await candidates(pg, { min: 3, max: 6 });
      if (c.list[0]) await pg.mouse.click(c.list[0].sx, c.list[0].sy);
      await sleep(300);
      const sets = (await logSince(pg, lg)).filter(r => r.kind === 'set');
      res.push({ k: 'おまかせの間は床を押しても行き先にならない', pass: sets.length === 0, why: 'set=' + sets.length });
      await pg.mouse.click(b1.x, b1.y);
      await sleep(250);
      const s2 = await cmState(pg);
      const idle2 = await waitIdle(pg, 15000);
      res.push({ k: 'もう一度押すとクリック移動（止まってクリックを待つ）', pass: s2.on === true && s2.pref === '1' && s2.cmOn && idle2, why: JSON.stringify({ on: s2.on, pref: s2.pref, cmOn: s2.cmOn, idle: idle2 }) });
      // 戦闘中に押したら戦闘のあとで替わる（検証のページの中だけで「戦闘中」の印を 1 秒立てる）
      await pg.evaluate(() => { encounterRunning = true; });
      await pg.mouse.click(b1.x, b1.y);
      await sleep(300);
      const s3 = await cmState(pg); const b3 = await btnInfo(pg);
      await pg.evaluate(() => { encounterRunning = false; });
      await sleep(700);
      const s4 = await cmState(pg);
      res.push({ k: '戦闘中に押すと戦闘のあとで替わる', pass: s3.on === true && s3.pending === false && /戦闘のあとで/.test(b3.text) && s4.on === false && s4.pending === null, why: JSON.stringify({ during: { on: s3.on, pending: s3.pending, text: b3.text }, after: { on: s4.on, pending: s4.pending } }) });
      // 覚えた方が次に開いたとき (次のクエスト) も効く
      const re0 = await loadPlain(pg, '');
      const re0b = await btnInfo(pg);
      await pg.evaluate(() => document.getElementById('cmToggle').click());   // 始まる前はボタンが隠れているので、ここだけ合成のクリック
      const re1 = await loadPlain(pg, '');
      res.push({ k: '覚えた方が次に開いたときも効く（おまかせ → クリック移動）', pass: re0.on === false && re0.why === 'saved' && /おまかせ中/.test(re0b.text) && re1.on === true && re1.why === 'saved', why: JSON.stringify({ re0, text: re0b.text, re1 }) });
      add('14', 'おまかせボタンで今の自動探索に替わり、もう一度でクリック移動・選んだ方を覚える・戦闘中は戦闘のあと・重ならない', res.every(r => r.pass),
        res.map(r => `${r.pass ? '○' : '×'}${r.k}[${r.why}]`).join(' '));
    }
  }
  await pg.close();

  // ── (16) 分岐 ──
  {
    const res = [];
    res.push({ k: '素の既定（クエリ無し・webdriver 無しの想定）= クリック移動・ボタンあり', pass: st0.on === true && st0.why === 'default' && st0.btn && st0.seam === 'function' && st0.wd === false, why: JSON.stringify(st0) });
    const p = await newPagePlain(browser);
    await loadPlain(p, '');
    const table = await p.evaluate(() => {
      const f = clickMoveDecideMode;
      const cases = [[{}, true, 'default'], [{ verify: true }, false, 'verify'], [{ verify: true, saved: '1' }, false, 'verify'], [{ saved: '0' }, false, 'saved'], [{ saved: '1' }, true, 'saved'],
        [{ url: '0', saved: '1' }, false, 'url'], [{ url: '1', verify: true }, true, 'url'], [{ copy: '0', saved: '1' }, false, 'copy'], [{ copy: '1', verify: true }, true, 'copy'], [{ url: '1', copy: '0' }, true, 'url']];
      return cases.map(([o, on, why]) => { const r = f(o); return { o, ok: r.on === on && r.why === why, got: r }; });
    });
    res.push({ k: '決める関数の 10 通り（URL > 写し > 検証の印 > 保存 > 既定）', pass: table.every(x => x.ok), why: table.filter(x => !x.ok).map(x => JSON.stringify(x)).join(' ') || '10/10' });
    // 保存した選択 → URL が先 → 写し → ボタンで写しを消す
    await p.evaluate(() => localStorage.setItem('dragonfighters.clickMovePref', '0'));
    const a = await loadPlain(p, '');
    await p.evaluate(() => localStorage.setItem('dragonfighters.clickMovePref', '1'));
    const b = await loadPlain(p, 'clickmove=0');
    const c2 = await loadPlain(p, '');
    await p.evaluate(() => document.getElementById('cmToggle').click());
    const d = await loadPlain(p, '');
    res.push({ k: '保存「0」→ おまかせ・URL ?clickmove=0 が保存「1」より先・クエリ無しでも写し「0」・ボタンで写しを消すと覚えた方', pass:
      a.on === false && a.why === 'saved' && a.btn && b.on === false && b.why === 'url' && c2.on === false && c2.why === 'copy' && c2.ss === '0' && d.on === true && d.why === 'saved' && d.ss === null && d.pref === '1',
      why: JSON.stringify({ a, b, c2, d }) });
    await p.close();
    // 検証の印: ?autoplay=1・?diag=1（webdriver 無しの想定でも）・本物の webdriver
    const p2 = await newPagePlain(browser);
    await p2.evaluateOnNewDocument(() => { try { localStorage.setItem('dragonfighters.clickMovePref', '1'); } catch (e) {} });
    const e1 = await loadPlain(p2, 'autoplay=1');
    const e2 = await loadPlain(p2, 'diag=1');
    await p2.close();
    const p3 = await newPagePlain(browser, { spoof: false });
    const e3 = await loadPlain(p3, '');
    await p3.close();
    res.push({ k: '検証の印 (?autoplay=1・?diag=1・webdriver) は保存「1」より先でおまかせ・ボタンも口も置かない', pass:
      [e1, e2, e3].every(e => e.on === false && e.why === 'verify' && !e.btn && e.seam === 'undefined') && e3.wd === true && e1.pref === '1',
      why: JSON.stringify({ e1, e2, e3 }) });
    r16.res = res;
    add('16', 'クエリ無しの素の index.html の分岐（既定 = クリック移動・検証の印はおまかせ・保存・URL の順）', res.every(r => r.pass),
      res.map(r => `${r.pass ? '○' : '×'}${r.k}[${r.why}]`).join(' '));
  }

  // ── (15) iPhone の大きさ ──
  {
    const res = [];
    const pm = await newPagePlain(browser, { w: 390, h: 844, mobile: true, dsf: 2 });
    const s0 = await bootPlain(pm, '');
    await sleep(800);
    await settle(pm, s0.seam !== 'function');
    if (s0.seam !== 'function') { res.push({ k: '素の既定でクリック移動', pass: false, why: JSON.stringify(s0) }); }
    else {
      await neutralize(pm);
      await waitIdle(pm, 30000);
      await settle(pm);
      const b0 = await btnInfo(pm);
      res.push({ k: '390×844 で見えていて下の HP 欄・撤退・⚙・☰・ログ枠に重ならない', pass: !!b0 && b0.shown && b0.inView && b0.hits.length === 0, why: JSON.stringify(b0) });
      if (SHOT3) { await waitHint(pm, 6000); await shot3(pm, 'sp_hint', 'スマホ幅 390×844・既定: 方向の案内・右下（HP 欄のすぐ上）におまかせボタン'); }
      const c = await candidates(pm, { min: 3, max: 6 });
      const t = c.list.sort((x, y) => y.d - x.d)[0];
      const lg = await logLen(pm);
      await pm.touchscreen.tap(t.sx, t.sy);
      if (SHOT3) { await sleep(350); await shot3(pm, 'sp_glow', 'スマホ幅 390×844・既定: タップした床が光って歩いていく'); }
      const ok1 = await waitArrive(pm, t.tx, t.ty, 20000);
      const sets1 = (await logSince(pm, lg)).filter(r => r.kind === 'set').length;
      res.push({ k: 'タップ 1 回で歩く', pass: ok1 && sets1 === 1, why: `押した=${t.tx},${t.ty} 着いた=${ok1} 行き先を決めた回=${sets1}` });
      await waitIdle(pm, 8000);
      const c2 = await candidates(pm, { min: 3, max: 6 });
      const t2 = c2.list.sort((x, y) => y.d - x.d)[0];
      const ta = await pm.evaluate((x, y) => {
        const el = document.elementFromPoint(x, y); const chain = [];
        for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push((n.id || n.tagName.toLowerCase()) + ':' + getComputedStyle(n).touchAction);
        return { chain, ok: chain.some(s => /:(manipulation|none)$/.test(s)) };
      }, t2.sx, t2.sy);
      await pm.touchscreen.tap(t2.sx, t2.sy); await sleep(90); await pm.touchscreen.tap(t2.sx, t2.sy);
      await sleep(700);
      const sc = await pm.evaluate(() => (window.visualViewport ? visualViewport.scale : 1));
      const ok2 = await waitArrive(pm, t2.tx, t2.ty, 20000);
      res.push({ k: 'ダブルタップで拡大しない（床の上が touch-action: manipulation・拡大 1 のまま・その床へ歩く）', pass: ta.ok && sc === 1 && ok2, why: `床の上=${ta.chain.join(' < ')} 拡大=${sc} 着いた=${ok2}` });
      await waitIdle(pm, 8000);
      const bb = await btnInfo(pm);
      await pm.touchscreen.tap(bb.x, bb.y);
      await sleep(300);
      const s1 = await cmState(pm);
      res.push({ k: 'ボタンのタップでおまかせ・touch-action も元に戻る', pass: s1.on === false && s1.pref === '0' && !s1.cmOn && s1.ta === 'auto' && s1.hta === 'auto', why: JSON.stringify({ on: s1.on, pref: s1.pref, cmOn: s1.cmOn, ta: s1.ta, hta: s1.hta }) });
    }
    await pm.close();
    add('15', 'iPhone の大きさ（390×844・タップ）: タップ 1 回で歩く・ダブルタップで拡大しない・ボタンが重ならない', res.length >= 4 && res.every(r => r.pass),
      res.map(r => `${r.pass ? '○' : '×'}${r.k}[${r.why}]`).join(' '));
  }
}

(async () => {
  const puppeteer = loadPuppeteer();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: !HEADFUL, args: ['--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const R = [];
  const add = (sec, name, pass, detail) => { R.push({ sec, name, pass: !!pass, detail }); console.log((pass ? '  ✅ ' : '  ❌ ') + '(' + sec + ') ' + name + ' — ' + detail); };
  let code = 0;
  try {
    if (want('core')) {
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
      // ★2026-12-30 3 回目: ?clickmove=0 も写しに "0" で残す（既定がクリック移動になったので、酒場から入っても 0 が効くように・判断 15）。
      //   2 回目までは「0 で写しを消す」（= 既定のおまかせに戻る）だったので、期待値を null → "0" に直した。
      //   「既定 OFF」は検証の印 (?diag=1・webdriver) で開いたときの既定 = おまかせ（判断 14）。素の既定は (16) で見る。
      add('0', 'スイッチ: 検証の既定 OFF（口なし）・?clickmove=1 で ON・クエリ無しでも写しで ON・?clickmove=0 で OFF（写しは "0"）',
        off.on === false && off.seam === 'undefined' && on1.on && on1.eng && on1.seam === 'function' && on2 === true && off2.on === false && off2.ss === '0',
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
      await page.evaluate(() => { window.findNearestAliveEnemy = () => (enemies.find(e => e && e.alive) || { alive: true }); window.clickMoveSeenEnemyIds = () => [0]; });
      const t0 = await heroTile(page);
      await placeDrop(t);
      await sleep(2000);
      const p2 = await page.evaluate(() => ({ t: [Math.floor((playerX + 48) / TILE_SIZE), Math.floor((playerY + 58) / TILE_SIZE)], idle: window.__clickMoveState().idle, v: enemies[0].weaponVisible }));
      add('P2', '敵が見えていれば落とし物を取りに行かない（決まり (1)）', p2.t[0] === t0[0] && p2.t[1] === t0[1] && p2.idle && p2.v,
        `2 秒後の主人公=${p2.t}（前=${t0}） 待ち=${p2.idle} 落とし物が残っている=${p2.v}`);
      // P1: 敵が見えなくなれば取りに行く
      await page.evaluate(() => { window.findNearestAliveEnemy = () => null; window.clickMoveSeenEnemyIds = () => []; });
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
    } // ← if (want('core'))
    await runRound2(browser, add);
    if (want('r3')) await runRound3(browser, add);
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
