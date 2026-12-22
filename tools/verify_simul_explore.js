#!/usr/bin/env node
/*
 * verify_simul_explore.js — 探索フェーズ「仲間を全員同時に動かす見せ方」の受入
 * ════════════════════════════════════════════════════════════════════════════════
 *   依頼書: 実装依頼書/2026-12-21_simultaneous-explore-view.md §8
 *
 * ■ 設計 (依頼書 §8 方針)
 *   本番ページを実 Chrome (puppeteer-core)・http 配信で開き、廃坑 n0 を **素の速度** で起動する
 *   (measure_explore_turn.js と同じ直 index レシピ)。heroAI / moveEnemies を止めて盤面を自分で握り、
 *   仲間を 1 本のレーンへ電車状に並べて exploreAllyTurn(oldTile) を**直接駆動**して観測する。
 *   観測するのは 2 系統:
 *     ① 仲間の着地タイル (論理) が OFF/ON でバイト一致・firstTileStep の回数も一致 (本丸 = 振る舞い不変)
 *     ② 素の速度で、仲間の滑りが 2 人以上 同時刻に動く (見せ方) / OFF では 1 人ずつ (= 今の姿)
 *
 * ■ 使い方
 *   node tools/verify_simul_explore.js [--headful] [--port 9105] [--negative <variant>]
 *   --negative logicdrift|serialvisual|latchearly|novalve|orderswap
 *     → 本番 index.html を配信時に 1 箇所だけ壊して配り、予告した受入節が**赤くなること**を確かめる
 *       (= 受入が空振りでないことの証明)。予告どおり赤なら exit 0、赤くならなければ exit 1。
 *
 * exit 0=すべて PASS (negative では予告どおり赤) / 1=不一致・空振り / 2=環境不足 / 3=観測を作れなかった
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
const PORT = parseInt(arg('port', '9105'), 10);
const NEG  = arg('negative', null);
const URL  = 'http://localhost:' + PORT;

// ── 負のコントロール: 本番 index.html を配信時に 1 箇所だけ壊す (依頼書 §8 の表) ──
//   anchors はすべて実装本体 (index.html) に実在するユニーク文字列。見つからなければ tool を落とす。
const MUT = {
  // 確定パスの電車順スナップショット (startTiles) を壊す = ON の着地が OFF と食い違う (§2-2 の罠の機械検査)
  logicdrift:   [['/*SIMUL_EXPLORE_DRIFT*/', 'if (__simulOn) { targetTile = myStart; }']],
  // 再生を直列 (重ねない) に = 同時刻に 2 人動く瞬間が出ない
  serialvisual: [['pending.push(slideAnim(m.setPos, m.fromX, m.fromY, m.toX, m.toY, dms(m.dur || MOVE_SLIDE_MS)).catch(() => {}));',
                  'await slideAnim(m.setPos, m.fromX, m.fromY, m.toX, m.toY, dms(m.dur || MOVE_SLIDE_MS)).catch(() => {});']],
  // ラッチを再生の前に下ろす = 静止待ち (grid_p5) が再生中の動きを拾う
  latchearly:   [['/*SIMUL_EXPLORE_LATCH*/', 'exploreAllyTurnRunning = false;']],
  // 安全弁 (autoplay>1→従来) を外す = autoplay でも再生パスへ入ってしまう
  novalve:      [['if ((window.__autoplay || 1) > 1 && !window.__simulForce) return false; /*VALVE_EXPLORE*/', '/* valve removed for negative control */']],
  // ⑥⑦ を入れ替え敵を仲間より先に = 探索ターンの順が壊れる
  orderswap:    [['await exploreAllyTurn(oldPlayerTile);\n        await exploreEnemyTurn();',
                  'await exploreEnemyTurn();\n        await exploreAllyTurn(oldPlayerTile);']],
};
const NEG_EXPECT = { logicdrift: ['1a'], serialvisual: ['2a'], latchearly: ['1c'], novalve: ['4b'], orderswap: ['1d'] };
let mutApplied = 0; const mutMissing = [];
function applyMutation(src) {
  if (!NEG) return src;
  const rules = MUT[NEG];
  if (!rules) { mutMissing.push('unknown variant ' + NEG); return src; }
  const crlf = src.indexOf('\r\n') >= 0;   // index.html は CRLF。複数行アンカーの \n を揃える。
  let out = src;
  for (let [from, to] of rules) {
    if (crlf) { from = from.replace(/\n/g, '\r\n'); to = to.replace(/\n/g, '\r\n'); }
    if (out.indexOf(from) < 0) { mutMissing.push(NEG + ': anchor not found: ' + from.slice(0, 40)); continue; }
    out = out.split(from).join(to); mutApplied++;
  }
  return out;
}

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  try { return require('/tmp/df_pptr/node_modules/puppeteer-core'); } catch (e) {}
  console.error('[ve] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[ve] ブラウザが見つかりません'); process.exit(2);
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
        if (NEG && u === '/index.html') { res.end(applyMutation(fs.readFileSync(fp, 'utf8'))); return; }
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.statusCode = 500; res.end('500'); }
    });
    srv.on('error', reject);
    srv.listen(port, () => resolve(srv));
  });
}

const results = [];
function check(id, name, cond, detail) {
  results.push({ id, name, ok: !!cond });
  console.log((cond ? '  PASS ' : '  FAIL ') + '(' + id + ') ' + name + (detail !== undefined ? '  — ' + detail : ''));
}
function note(msg) { console.log('  ···· ' + msg); }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const pageErrors = [];

async function newPage(browser, tag) {
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 1 });   // スマホ幅
  page.on('pageerror', e => pageErrors.push((tag || '') + ' PAGEERROR ' + e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const t = m.text() || '';
    if (/Failed to load resource/i.test(t)) return;   // 欠落アセットの 404 (OFF/ON 共通・既存)
    if (/\[DIAG\]/.test(t)) return;                    // 自動デバッグの監視ノート (エラーではない)
    pageErrors.push((tag || '') + ' CONSOLE ' + t);
  });
  await page.evaluateOnNewDocument(() => {
    try {
      [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '45000');   // Lv10 → 仲間が満員 (3 人)
    } catch (e) {}
  });
  return page;
}

// 直 index 起動 (素の速度 = autoplay 無し)。gameStarted まで進め、自動歩行 (heroAI/moveEnemies) を止める。
async function bootExplore(browser, tag, qs) {
  const page = await newPage(browser, tag);
  await page.goto(URL + '/index.html?diag=1&intel=0' + (qs ? '&' + qs : ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction("typeof buildNode === 'function' && typeof isTileWall === 'function' && window.__graphRun && document.getElementById('combatLog')", { timeout: 60000 });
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
  // 自分で盤面を握るため、フレーム駆動の自動歩行 / 敵接近 (engage) を止める。
  await page.evaluate(() => { try { window.heroAI = function () {}; window.moveEnemies = function () {}; } catch (e) {} });
  // 進行中の探索ターンが静まるのを待つ
  for (let i = 0; i < 40; i++) {
    const busy = await page.evaluate(() => {
      try { return (typeof exploreAllyTurnRunning !== 'undefined' && exploreAllyTurnRunning) || (typeof heroSliding !== 'undefined' && heroSliding) || !!encounterActive; }
      catch (e) { return true; }
    });
    if (!busy) break;
    await sleep(120);
  }
  return page;
}

// 最大の部屋に、壁・敵のいない水平レーンを 1 本選ぶ。
async function setupLane(page, minLen) {
  return page.evaluate((minLen) => {
    try {
      const T = TILE_SIZE;
      if (typeof MAPDEF === 'undefined' || !MAPDEF || !MAPDEF.rooms || !MAPDEF.rooms.length) return { err: 'no MAPDEF' };
      const best = MAPDEF.rooms.reduce((b, r) => { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a, r } : b; }, null);
      const rc = best.r.rect;  // [r0, c0, r1, c1]
      const occ = new Set();
      if (typeof enemies !== 'undefined') for (const e of enemies) if (e && e.alive) occ.add(Math.floor((e.x + e.def.displaySize / 2) / T) + ',' + Math.floor((e.y + e.def.displaySize / 2) / T));
      let lane = null;
      for (let ty = rc[0]; ty <= rc[2]; ty++) {
        let run = 0, start = 0;
        for (let tx = rc[1]; tx <= rc[3]; tx++) {
          const free = !isTileWall(tx, ty) && !occ.has(tx + ',' + ty);
          if (free) { if (run === 0) start = tx; run++; if (!lane || run > lane.len) lane = { ty, x0: start, len: run }; }
          else run = 0;
        }
      }
      if (!lane || lane.len < minLen) return { err: 'lane too short', len: lane ? lane.len : 0 };
      return { ty: lane.ty, x0: lane.x0, len: lane.len };
    } catch (e) { return { err: String((e && e.message) || e) }; }
  }, minLen);
}

// 仲間を電車状にレーンへ並べ、主人公は先へ置く。各仲間がちょうど 1 タイル前進する配置。
//   ally_i → tile (x0 + (n-1-i), ty) / oldPlayerTile = (x0+n, ty) / player = (x0+n+1, ty)
async function placeTrain(page, geom) {
  return page.evaluate((g) => {
    try {
      const T = TILE_SIZE;
      const al = allies.filter(a => a.alive);
      const n = al.length;
      for (let i = 0; i < n; i++) {
        const tx = g.x0 + (n - 1 - i), ty = g.ty, a = al[i];
        a.x = tx * T + T / 2 - a.def.displaySize / 2;
        a.y = ty * T + T / 2 - a.def.displaySize / 2;
        a.slideTargetTile = null;
      }
      const pTx = g.x0 + n + 1, pTy = g.ty;
      playerX = pTx * T + T / 2 - 48;
      playerY = pTy * T + T / 2 - 58;
      const oldTile = { tx: g.x0 + n, ty: g.ty };
      const tilesOf = () => al.map(a => [Math.floor((a.x + a.def.displaySize / 2) / T), Math.floor((a.y + a.def.displaySize / 2) / T)]);
      return { n, oldTile, startTiles: tilesOf() };
    } catch (e) { return { err: String((e && e.message) || e) }; }
  }, geom);
}

// ══════════════════════════════════════════════════════════════════════════════
// アーム ① 結果不変 (1a 着地一致 / 1b firstTileStep 回数一致 / 3b 道中詠唱の呼び口一致) + 0a-on / 0b
//   同じ盤面から legacy (autoplay>1 で安全弁=直列) と simul (確定+再生) を比べる。
//   演出の壁時計は両腕で畳む (slideAnim/sleepMs を即時へ上書き) = 論理だけを突き合わせる。
// ══════════════════════════════════════════════════════════════════════════════
async function armIdentity(browser) {
  const page = await bootExplore(browser, 'IDENT', '');  // 既定 = simul ON
  try {
    const modeOn = await page.evaluate(() => { try { return simulExploreMode(); } catch (e) { return '?'; } });
    check('0a-on', '既定 (?simulexplore 無し) で simulExploreMode()=on', modeOn === 'on', 'mode=' + modeOn);

    const nAllies = await page.evaluate(() => (typeof allies !== 'undefined' ? allies.filter(a => a.alive).length : -1));
    const lane = await setupLane(page, nAllies + 3);
    if (lane.err) { check('0b', '観測レーンを作れた (仲間 2 人以上を並べられる)', false, 'allies=' + nAllies + ' lane=' + JSON.stringify(lane)); return; }

    // 演出を畳む + firstTileStep カウンタ + 道中詠唱カウンタ
    await page.evaluate(() => {
      window.slideAnim = function (setPos, fx, fy, tx, ty) { try { setPos(tx, ty); } catch (e) {} return Promise.resolve(); };
      window.sleepMs = function () { return Promise.resolve(); };
      const _ap = window.apTryTravelCast;
      window.apTryTravelCast = function () { window.__apCalls = (window.__apCalls || 0) + 1; try { return _ap.apply(this, arguments); } catch (e) { return Promise.resolve(false); } };
    });

    async function run(prep) {
      await placeTrain(page, lane);                 // 毎回同じ起点へ置く
      return page.evaluate(async (p) => {
        if (p.autoplay) window.__autoplay = 5; else { window.__autoplay = undefined; window.__simulCollapse = true; }
        const T = TILE_SIZE;
        const oldTile = { tx: p.x0 + allies.filter(a => a.alive).length, ty: p.ty };
        window.__pathRescue = { calls: 0, n: 0, hardFail: 0 };
        window.__apCalls = 0;
        const engaged = simulExploreMode() === 'on' && !((window.__autoplay || 1) > 1 && !window.__simulForce);
        try { await exploreAllyTurn(oldTile); } catch (e) {}
        const calls = window.__pathRescue.calls; window.__pathRescue = undefined;
        const tiles = allies.filter(a => a.alive).map(a => [Math.floor((a.x + a.def.displaySize / 2) / T), Math.floor((a.y + a.def.displaySize / 2) / T)]);
        return { tiles, calls, engaged, ap: window.__apCalls };
      }, { autoplay: prep === 'legacy', x0: lane.x0, ty: lane.ty });
    }

    const leg = await run('legacy');   // autoplay=5 → 安全弁で直列 (= OFF 相当)
    const sim = await run('simul');     // 既定 ON → 確定 + 再生
    note('legacy = ' + JSON.stringify(leg));
    note('simul  = ' + JSON.stringify(sim));

    const movedLeg = leg.tiles.filter((t, i) => t[0] !== (lane.x0 + (leg.tiles.length - 1 - i))).length;
    check('0b', '観測した追従で仲間が 2 人以上 実際に動いた', movedLeg >= 2, 'legacy で動いた仲間 = ' + movedLeg + ' / ' + leg.tiles.length);

    const jtiles = (a) => JSON.stringify(a.tiles);
    check('1a', '★仲間の着地タイルが OFF(安全弁) と ON でバイト一致 (論理不変)', jtiles(leg) === jtiles(sim),
      jtiles(leg) === jtiles(sim) ? 'tiles=' + jtiles(sim) : ('\n        legacy=' + jtiles(leg) + '\n        simul =' + jtiles(sim)));
    check('1b', 'firstTileStep の呼ばれた回数が OFF と ON で一致', leg.calls === sim.calls, 'legacy=' + leg.calls + ' simul=' + sim.calls);
    check('3b', '道中詠唱 apTryTravelCast の呼び口が OFF と ON で一致 (RNG/順の消費点が不変)', leg.ap === sim.ap,
      'legacy=' + leg.ap + ' simul=' + sim.ap + ' (ACTION_PRIORITY_ON=' + await page.evaluate(() => !!window.ACTION_PRIORITY_ON) + ')');
  } finally { await page.close(); }
}

// ══════════════════════════════════════════════════════════════════════════════
// アーム ② 見せ方 (2a 同時 / 2b 直列) — 素の速度・演出を畳まない。滑りの小刻みな変位で同時性を測る。
//   ⚠ 確定パスの「一瞬の最終位置へのジャンプ」(≈1 タイル=大変位) は除外し、**滑走中の小変位**だけを数える。
// ══════════════════════════════════════════════════════════════════════════════
async function observeVisual(page, lane) {
  return page.evaluate(async (g) => {
    const T = TILE_SIZE;
    const al0 = allies.filter(a => a.alive);
    const n = al0.length;
    for (let i = 0; i < n; i++) {
      const tx = g.x0 + (n - 1 - i), ty = g.ty, a = al0[i];
      a.x = tx * T + T / 2 - a.def.displaySize / 2;
      a.y = ty * T + T / 2 - a.def.displaySize / 2; a.slideTargetTile = null;
    }
    playerX = (g.x0 + n + 1) * T + T / 2 - 48; playerY = g.ty * T + T / 2 - 58;
    const oldTile = { tx: g.x0 + n, ty: g.ty };
    const samples = [];
    const iv = setInterval(() => { try { samples.push({ t: performance.now(), x: allies.filter(a => a.alive).map(a => +a.x.toFixed(2)) }); } catch (e) {} }, 16);
    try { await exploreAllyTurn(oldTile); } catch (e) {}
    await new Promise(r => setTimeout(r, 160));
    clearInterval(iv);
    // 滑走中 (0.8px < |Δ| < 40px/16ms) に同時に動いた最大人数と、各仲間の初動時刻
    let maxConc = 0; const firstMove = new Array(n).fill(-1);
    for (let i = 1; i < samples.length; i++) {
      let conc = 0;
      for (let u = 0; u < n; u++) {
        const a = samples[i - 1].x[u], b = samples[i].x[u];
        if (a != null && b != null) { const d = Math.abs(b - a); if (d > 0.8 && d < 40) { conc++; if (firstMove[u] < 0) firstMove[u] = samples[i].t; } }
      }
      if (conc > maxConc) maxConc = conc;
    }
    const starts = firstMove.filter(x => x >= 0).sort((a, b) => a - b);
    const gaps = []; for (let i = 1; i < starts.length; i++) gaps.push(Math.round(starts[i] - starts[i - 1]));
    const replaySrc = (typeof simulExploreReplay === 'function') ? simulExploreReplay.toString() : '?';
    // 診断: 各仲間の「滑走フレーム数」(小変位) と、最大の瞬間同時滑走人数の時刻
    const slideFrames = new Array(n).fill(0);
    for (let i = 1; i < samples.length; i++) for (let u = 0; u < n; u++) { const a = samples[i - 1].x[u], b = samples[i].x[u]; if (a != null && b != null) { const d = Math.abs(b - a); if (d > 0.8 && d < 40) slideFrames[u]++; } }
    return { n, maxConc, nMoved: starts.length, gaps, slideFrames, nSamples: samples.length,
             replaySerial: replaySrc.indexOf('await slideAnim') >= 0 && replaySrc.indexOf('pending.push') < 0 };
  }, lane);
}

async function armVisualOn(browser) {
  const page = await bootExplore(browser, 'VIS-ON', '');  // 既定 = ON
  try {
    const nAllies = await page.evaluate(() => allies.filter(a => a.alive).length);
    const lane = await setupLane(page, nAllies + 3);
    if (lane.err) { check('2a', '★ON・素の速度で仲間が 2 人以上 同時刻に滑る', false, 'lane=' + JSON.stringify(lane)); return; }
    const obs = await observeVisual(page, lane);
    note('ON 観測 = ' + JSON.stringify(obs));
    check('2a', '★ON・素の速度で仲間の滑りが 2 人以上 同時刻に動く瞬間がある', obs.maxConc >= 2 && obs.nMoved >= 2, '同時最大 ' + obs.maxConc + ' 人 / 動いた ' + obs.nMoved + ' 人');
  } finally { await page.close(); }
}

async function armVisualOff(browser) {
  const page = await bootExplore(browser, 'VIS-OFF', 'simulexplore=0');
  try {
    const modeOff = await page.evaluate(() => { try { return simulExploreMode(); } catch (e) { return '?'; } });
    const engOff = await page.evaluate(() => { try { return simulExploreEngaged(); } catch (e) { return null; } });
    check('0a-off', '?simulexplore=0 で simulExploreMode()=off', modeOff === 'off', 'mode=' + modeOff);
    check('4a', '?simulexplore=0 → simulExploreEngaged()=false (従来の直列へ)', engOff === false, 'engaged=' + engOff);
    const nAllies = await page.evaluate(() => allies.filter(a => a.alive).length);
    const lane = await setupLane(page, nAllies + 3);
    if (lane.err) { check('2b', 'OFF・素の速度で仲間が 1 人ずつ (直列)', false, 'lane=' + JSON.stringify(lane)); return; }
    const obs = await observeVisual(page, lane);
    note('OFF 観測 = ' + JSON.stringify(obs));
    const serial = obs.maxConc === 1 && obs.nMoved >= 2 && obs.gaps.every(g => g >= 300);
    check('2b', 'OFF (?simulexplore=0) は仲間の滑りが 1 人ずつ (同時最大 1・開始のずれ ≈ 640ms)', serial,
      '同時最大 ' + obs.maxConc + ' 人 / 開始のずれ = [' + obs.gaps.join(',') + ']ms');
  } finally { await page.close(); }
}

// ══════════════════════════════════════════════════════════════════════════════
// アーム ③ ラッチ (1c) — simulExploreReplay 突入時に exploreAllyTurnRunning が true のままか
// ══════════════════════════════════════════════════════════════════════════════
async function armLatch(browser) {
  const page = await bootExplore(browser, 'LATCH', '');
  try {
    const nAllies = await page.evaluate(() => allies.filter(a => a.alive).length);
    const lane = await setupLane(page, nAllies + 3);
    if (lane.err) { check('1c', 'exploreAllyTurnRunning が再生の最後まで true', false, 'lane=' + JSON.stringify(lane)); return; }
    await placeTrain(page, lane);
    const latch = await page.evaluate(async (g) => {
      window.slideAnim = function (setPos, fx, fy, tx, ty) { try { setPos(tx, ty); } catch (e) {} return Promise.resolve(); };
      window.sleepMs = function () { return Promise.resolve(); };
      const _r = window.simulExploreReplay;
      window.__latchAtReplay = null; window.__replayCalled = 0;
      window.simulExploreReplay = function () {
        window.__replayCalled++;
        window.__latchAtReplay = (typeof exploreAllyTurnRunning !== 'undefined') ? exploreAllyTurnRunning : null;
        return _r.apply(this, arguments);
      };
      window.__simulCollapse = true; window.__autoplay = undefined;
      const oldTile = { tx: g.x0 + allies.filter(a => a.alive).length, ty: g.ty };
      try { await exploreAllyTurn(oldTile); } catch (e) {}
      return { called: window.__replayCalled, at: window.__latchAtReplay };
    }, lane);
    note('latch = ' + JSON.stringify(latch));
    check('1c', '★exploreAllyTurnRunning が再生 (simulExploreReplay) 突入時も true (確定+再生を跨ぐ)',
      latch.called >= 1 && latch.at === true, 'replay 呼ばれ=' + latch.called + ' そのとき latch=' + latch.at);
  } finally { await page.close(); }
}

// ══════════════════════════════════════════════════════════════════════════════
// アーム ④ 安全弁 (4b) — autoplay>1 では従来経路 (再生パスへ入らない)
// ══════════════════════════════════════════════════════════════════════════════
async function armValve(browser) {
  const page = await bootExplore(browser, 'VALVE', '');
  try {
    const nAllies = await page.evaluate(() => allies.filter(a => a.alive).length);
    const lane = await setupLane(page, nAllies + 3);
    if (lane.err) { check('4b', 'autoplay>1 では従来経路 (再生パスへ入らない)', false, 'lane=' + JSON.stringify(lane)); return; }
    await placeTrain(page, lane);
    const out = await page.evaluate(async (g) => {
      window.slideAnim = function (setPos, fx, fy, tx, ty) { try { setPos(tx, ty); } catch (e) {} return Promise.resolve(); };
      window.sleepMs = function () { return Promise.resolve(); };
      const _r = window.simulExploreReplay; window.__replayCalled = 0;
      window.simulExploreReplay = function () { window.__replayCalled++; return _r.apply(this, arguments); };
      window.__autoplay = 5; window.__simulForce = undefined;   // 多くの graph driver に相当
      const engaged = simulExploreEngaged();
      const oldTile = { tx: g.x0 + allies.filter(a => a.alive).length, ty: g.ty };
      try { await exploreAllyTurn(oldTile); } catch (e) {}
      return { engaged, replayCalled: window.__replayCalled };
    }, lane);
    note('valve = ' + JSON.stringify(out));
    check('4b', '★autoplay>1 で simulExploreEngaged()=false かつ 再生パスへ入らない (従来経路)',
      out.engaged === false && out.replayCalled === 0, 'engaged=' + out.engaged + ' replay呼ばれ=' + out.replayCalled);
  } finally { await page.close(); }
}

// ══════════════════════════════════════════════════════════════════════════════
// アーム ⑤ 探索ターンの順 (1d) — heroSlideOneTileExplore で exploreEnemyTurn が exploreAllyTurn の後
//   + (3a) 敵は今どおり並列 (exploreEnemyTurn が Promise.all) を配信ソースで確認
// ══════════════════════════════════════════════════════════════════════════════
async function armOrder(browser) {
  const page = await bootExplore(browser, 'ORDER', '');
  try {
    const ord = await page.evaluate(async () => {
      window.slideAnim = function (setPos, fx, fy, tx, ty) { try { setPos(tx, ty); } catch (e) {} return Promise.resolve(); };
      window.sleepMs = function () { return Promise.resolve(); };
      // ⑥⑦ の呼び順だけを見たいので、中の判定/罠/待ちは無害化し、仲間/敵ターンは記録に差し替える。
      try { window.runRoomSearchCheck = function () {}; window.runTrapDisarmCheck = function () {}; window.checkTrapTrigger = function () {}; window.waitSkillCheckIdle = function () { return Promise.resolve(); }; } catch (e) {}
      window.__order = [];
      window.exploreAllyTurn = function () { window.__order.push('ally'); return Promise.resolve(); };
      window.exploreEnemyTurn = function () { window.__order.push('enemy'); return Promise.resolve(); };
      const T = TILE_SIZE;
      const oldTile = { tx: Math.floor((playerX + 48) / T), ty: Math.floor((playerY + 58) / T) };
      const wp = { tx: oldTile.tx, ty: oldTile.ty };   // 同タイルへ (slide は即時上書き)
      try { if (typeof heroSliding !== 'undefined') heroSliding = false; } catch (e) {}
      try { await heroSlideOneTileExplore(wp, oldTile); } catch (e) { return { err: String((e && e.message) || e), order: window.__order }; }
      return { order: window.__order };
    });
    note('order = ' + JSON.stringify(ord));
    check('1d', '★探索ターンの順が不変 = exploreAllyTurn → exploreEnemyTurn (仲間が先・敵が後)',
      ord.order && ord.order.length === 2 && ord.order[0] === 'ally' && ord.order[1] === 'enemy', 'order=' + JSON.stringify(ord.order) + (ord.err ? ' err=' + ord.err : ''));
    // (3a) 敵は本チケットで不変 = exploreEnemyTurn は Promise.all のまま。配信するソース (負のコントロール
    //   適用後も含む) を Node 側で直接読んで確認する (ページ内 fetch はしない = res.end(string) 配信との相性回避)。
    const idxSrc = applyMutation(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'));
    const k = idxSrc.indexOf('async function exploreEnemyTurn');
    const srcHasParallel = k >= 0 && idxSrc.slice(k, k + 2000).indexOf('await Promise.all(moves)') >= 0;
    check('3a', '敵は今どおり並列 = exploreEnemyTurn が await Promise.all(moves) のまま', srcHasParallel, srcHasParallel ? 'ok' : '配信ソースに見当たらない');
  } finally { await page.close(); }
}

(async () => {
  const puppeteer = loadPuppeteer();
  const profile = require('./_pptr_profile')('df_simulexp_');
  const browserPath = findBrowser();
  console.log('[ve] serving ' + ROOT + '  :' + PORT + (NEG ? ('  negative=' + NEG) : ''));
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--user-data-dir=' + profile, '--no-sandbox', '--disable-dev-shm-usage',
           '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  let hardFail = null;
  try {
    console.log('\n[ve] ① 結果不変 (着地バイト一致 / firstTileStep 回数 / 道中詠唱の呼び口)');
    await armIdentity(browser);
    console.log('\n[ve] ② 見せ方 — ON は同時 / OFF は直列');
    await armVisualOn(browser);
    await armVisualOff(browser);
    console.log('\n[ve] ③ ラッチ (確定+再生を跨ぐ)');
    await armLatch(browser);
    console.log('\n[ve] ④ 安全弁 (autoplay>1 は従来経路)');
    await armValve(browser);
    console.log('\n[ve] ⑤ 探索ターンの順 (仲間→敵) + 敵は並列のまま');
    await armOrder(browser);

    check('9a', 'pageerror / 真の console error 0 件 (欠落アセット 404・[DIAG] は除外)', pageErrors.length === 0,
      pageErrors.length ? pageErrors.slice(0, 5).join(' | ') : '0');
  } catch (e) {
    console.error('[ve] ⛔ ' + e.message); hardFail = e.message;
  } finally {
    try { await browser.close(); } catch (e) {}
    try { srv.close(); } catch (e) {}
  }
  if (pageErrors.length) console.log('[ve] page errors: ' + pageErrors.slice(0, 8).join(' | '));
  if (NEG && mutMissing.length) { console.error('[ve] ⛔ 負のコントロールのアンカーが見つからない: ' + mutMissing.join(' ; ')); process.exit(3); }
  if (NEG && mutApplied === 0) { console.error('[ve] ⛔ 負のコントロールが 1 箇所も当たらなかった'); process.exit(3); }

  const bad = results.filter(r => !r.ok);
  console.log('\n[ve] ' + (results.length - bad.length) + '/' + results.length + ' PASS' + (NEG ? ('  (negative=' + NEG + ')') : ''));
  if (hardFail) { console.error('[ve] 測定不能: ' + hardFail); process.exit(3); }

  if (NEG) {
    const reds = bad.map(r => r.id);
    const expect = NEG_EXPECT[NEG] || [];
    const allRed = expect.length > 0 && expect.every(id => reds.includes(id));
    console.log('[ve] negative=' + NEG + ' 予告赤=' + JSON.stringify(expect) + ' 実赤=' + JSON.stringify(reds) + ' → ' + (allRed ? '予告どおり赤 (OK)' : '予告の節が赤くならなかった (NG)'));
    process.exit(allRed ? 0 : 1);
  }
  process.exit(bad.length ? 1 : 0);
})();
