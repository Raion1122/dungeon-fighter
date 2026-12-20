#!/usr/bin/env node
/*
 * probe_simul_spike.js — 戦闘「見せ方だけ同時」試作 (項目0) の計測+実証
 * ════════════════════════════════════════════════════════════════════════════════
 *   依頼書: 実装依頼書/2026-12-20_simultaneous-combat-view.md §8 項目0
 *
 * ■ 何を測るか (廃坑 n0 の 1 戦闘)
 *   ① simul OFF の 1 ラウンドの壁時計を実測 (素の速度・?autoplay なし)。__diag.beat("round") を
 *      包んで連続する round ビートの差を読む (依頼書 §3-1)。
 *   ② 通常攻撃+移動だけの確定パス+再生を ?simul=side の裏に通したときの 1 ラウンド壁時計。
 *      OFF より縮むか (2c)。
 *   ③ 同じ乱数で simul OFF と ON (side) が **最終 HP・年代記・ラウンド数が一致** (結果不変・§10 (1a)(1b)(1c))。
 *      乱数は mulberry32 を evaluateOnNewDocument で Math.random に差し込んで固定。
 *      ⚠ ON の腕は dev 専用 window.__simulForce で autoplay 中でも解決パスを通す (§4-4 の許容)。
 *   ④ 見た目が 2 拍で重なるか — simulReplayMoves の再生中、味方側スライドの群れと敵側スライドの群れが
 *      時間的に分かれる (2b)。all 指定では 1 拍に重なる (大きな間が出ない)。
 *
 * ■ 判定
 *   (I1)(I2)(I3) 結果不変が本丸。ここが赤なら「強さを変えない」が崩れている = 項目1 に進めない。
 *   (M-shrink)   ON の 1 ラウンドが OFF より有意に短い (2c)。
 *   (O-twobeat)  side の再生に味方拍→敵拍の間がある / all には無い (2b)。
 *
 * 使い方:
 *   node tools/probe_simul_spike.js [--headful] [--port 9099] [--seed 12345]
 * exit 0=結果不変が一致し計測が取れた / 1=不一致 or 計測失敗 / 2=環境不足 / 3=観測を作れなかった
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
const PORT = parseInt(arg('port', '9099'), 10);
const SEED = parseInt(arg('seed', '1234567'), 10);

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[spike] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[spike] ブラウザが見つかりません'); process.exit(2);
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
const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond });
  console.log((cond ? '  PASS ' : '  FAIL ') + name + (detail !== undefined ? '  — ' + detail : ''));
}
function note(msg) { console.log('  ···· ' + msg); }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const pageErrors = [];

/* mulberry32 を Math.random に差し込む (全ページ共通シード = 決定論)。
   ⚠ evaluateOnNewDocument に渡す = ページの全スクリプトより前に走る。 */
function seedSrc(seed) {
  return '(function(){var a=' + (seed >>> 0) + ';Math.random=function(){a|=0;a=(a+0x6D2B79F5)|0;' +
    'var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;' +
    'return ((t^(t>>>14))>>>0)/4294967296;};})();';
}

async function newPage(browser, opts) {
  opts = opts || {};
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  page.on('pageerror', e => pageErrors.push((opts.tag || '') + ' PAGEERROR ' + e.message));
  await page.evaluateOnNewDocument((o) => {
    try {
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.xp', '45000');     // Lv10 の推奨編成
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      if (o.force) window.__simulForce = true;                // dev 専用: autoplay でも解決パスを通す
    } catch (e) {}
  }, { force: !!opts.force });
  await page.evaluateOnNewDocument(opts.seedSrc || seedSrc(SEED));
  return page;
}

// 選択ダイアログ / 知覚判定を 1 回閉じる (素の速度は autoplay と違い自動決定しないので手で閉じる)
async function dismissDialogs(page) {
  return page.evaluate(() => {
    try {
      const scOn = (typeof skillCheckActive !== 'undefined' && skillCheckActive);
      const dp   = (typeof dialogPaused !== 'undefined' && dialogPaused);
      if (!scOn && !dp) return true;
      const btns = Array.from(document.querySelectorAll('#choiceDialog .choiceButtons button'));
      if (btns.length) btns[btns.length - 1].click();
      const ov = document.getElementById('skillCheckOverlay');
      if (ov && ov.classList.contains('show')) { const rb = document.getElementById('scRollBtn'); if (rb) rb.click(); ov.click(); }
      document.body.click();
      return false;
    } catch (e) { return true; }
  });
}

// autoplay 腕: 自動進行に任せる (verify_run_chronicle と同じ入口)。手で startGame / enter しない。
async function bootAuto(page, qs) {
  await page.goto('http://localhost:' + PORT + '/index.html?' + qs, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof gameStarted !== 'undefined' && gameStarted && document.getElementById('combatLog')",
    { timeout: 45000 });
  await sleep(300);
}

// 素の速度の腕: autoplay が無いので startGame() で開始し、入口のダイアログを数秒いなす。
//   以降は自動進行 (完全オートバトル) が敵へ歩いて交戦する。
async function bootPlain(page, qs) {
  await page.goto('http://localhost:' + PORT + '/index.html?' + qs, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof buildNode === 'function' && typeof isTileWall === 'function' && window.__graphRun && document.getElementById('combatLog')",
    { timeout: 25000 });
  await page.evaluate(() => { try { if (typeof gameStarted === 'undefined' || !gameStarted) startGame(); } catch (e) {} });
  await sleep(500);
  for (let i = 0; i < 16; i++) { if (await dismissDialogs(page)) break; await sleep(300); }
}

// ── ① / ② 素の速度の 1 ラウンド壁時計 (round ビートの差) ──
async function measureRounds(browser, label, simulQS, captureReplay) {
  const page = await newPage(browser, { tag: label });
  await bootPlain(page, 'diag=1&intel=0' + (simulQS ? ('&' + simulQS) : ''));
  await page.evaluate((cap) => {
    window.__roundBeats = [];
    const orig = window.__diag.beat;
    window.__diag.beat = function (kind, val) { if (kind === 'round') window.__roundBeats.push(performance.now()); return orig.apply(this, arguments); };
    if (cap) {
      window.__simulReplays = [];
      const oR = window.simulReplayMoves;
      window.simulReplayMoves = async function (moves) {
        const rec = { party: (moves || []).filter(m => m.side === 'party').length,
                      foe: (moves || []).filter(m => m.side === 'foe').length, starts: [] };
        window.__curReplay = rec; window.__inReplay = true;
        const r = await oR.apply(this, arguments);
        window.__inReplay = false;
        window.__simulReplays.push(rec); window.__curReplay = null; return r;
      };
      const oS = window.slideAnim;
      window.slideAnim = function () { if (window.__inReplay && window.__curReplay) window.__curReplay.starts.push(performance.now()); return oS.apply(this, arguments); };
    }
  }, !!captureReplay);
  // 戦闘に入るまで待ち (素の速度は自動進行が敵へ歩くので時間がかかる)、数ラウンド分のビートを拾う。
  //   途中の分かれ道ダイアログも閉じ続ける。
  const t0 = Date.now();
  while (Date.now() - t0 < 75000) {
    const st = await page.evaluate(() => ({ enc: !!encounterActive, beats: (window.__roundBeats || []).length }));
    if (st.beats >= 5) break;
    if (!st.enc) await dismissDialogs(page);
    await sleep(500);
  }
  const out = await page.evaluate(() => ({
    beats: window.__roundBeats || [],
    replays: window.__simulReplays || null,
  }));
  await page.close();
  // 連続する round ビートの差 = 1 ラウンドの壁時計。最初の差は接敵移動が乗るので warmup として別に持つ
  const deltas = [];
  for (let i = 1; i < out.beats.length; i++) deltas.push(Math.round(out.beats[i] - out.beats[i - 1]));
  const steady = deltas.slice(1);   // 2 ラウンド目以降 (落ち着いたラウンド)
  const avg = (a) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
  return { label, deltas, steadyAvg: avg(steady.length ? steady : deltas), replays: out.replays };
}

// ── ③ 同じ乱数で OFF / ON の最終 HP・年代記・ラウンド数 (autoplay で高速に) ──
async function runIdentity(browser, label, simulQS, force) {
  const page = await newPage(browser, { tag: label, force: !!force });
  await bootAuto(page, 'autoplay=5&diag=1&intel=0' + (simulQS ? ('&' + simulQS) : ''));
  /* ⭐⭐⭐ render-RNG の交絡を消す — 両腕で演出の時計を完全に畳む。
   *   戦闘を同期バーストで走らせると rAF フレームが 1 枚も挟まらない = 描画ループが Math.random を
   *   引く機会がゼロ → OFF と ON が **同じ combat 乱数列** を引く。これで「計算順・帰属が不変」を
   *   render の雑音抜きで比べられる (依頼書 §2-3: sleepMs/slide は乱数を引かない・計算は瞬時)。
   *   ⚠ slideAnim を「即時に最終位置へ置く」のは legacy が slide 後に到達する最終座標そのもの =
   *     手番境界で計算が読む座標は両腕で一致 (罠C の確定座標と同値)。中間座標はどの計算も読まない。 */
  await page.evaluate(() => {
    window.sleepMs = function () { return new Promise(r => setTimeout(r, 0)); };
    window.slideAnim = function (setPos, fx, fy, tx, ty) { try { setPos(tx, ty); } catch (e) {} return Promise.resolve(); };
  });
  // 戦闘開始を取りこぼさないよう 30ms 監視でラッチ (autoplay だと 1 戦が数秒で済むため)
  await page.evaluate(() => { window.__encEverStarted = false; window.__encWatch = setInterval(() => { try { if (encounterActive) window.__encEverStarted = true; } catch (e) {} }, 30); });
  // 最初の戦闘が「始まって → 終わる」瞬間を掴んでスナップショット
  const t0 = Date.now();
  let snap = null, started = false;
  while (Date.now() - t0 < 75000) {
    const st = await page.evaluate(() => {
      const enc = !!encounterActive;
      if (!window.__encEverStarted && enc) window.__encEverStarted = true;
      const ended = window.__encEverStarted && !enc;
      if (!ended) return { enc, ended: false, everStarted: !!window.__encEverStarted };
      // 戦闘終了の瞬間: 盤面 HP と年代記を同じ 1 回で採る
      const ch = RunChronicle.snapshot(null);
      return {
        enc, ended: true,
        hp: Math.round(hp),
        allies: allies.map(a => ({ name: (a.def && a.def.name) || '?', hp: Math.round(a.hp), alive: !!a.alive })),
        enemies: enemies.map(e => ({ type: e.type || (e.def && e.def.name) || '?', hp: Math.round(e.hp), alive: !!e.alive })),
        rounds: ch ? ch.rounds : -1,
        kills: ch ? ch.kills : -1,
        outcome: ch ? ch.outcome : null,
        events: ch ? ch.events.length : -1,
        members: ch ? ch.members.map(m => ({ name: m.name, dealt: m.dealt, taken: m.taken, healed: m.healed, kills: m.kills,
                                             fell: m.fellAt ? (m.fellAt.round + '@' + m.fellAt.node) : null })) : [],
      };
    });
    if (st && st.enc) started = true;
    if (st && st.ended) { snap = st; break; }
    await sleep(120);
  }
  let diag = null;
  if (!snap) {
    diag = await page.evaluate(() => {
      try {
        return { node: window.__graphRun ? window.__graphRun.nodeId() : null,
                 everStarted: !!window.__encEverStarted, enc: !!encounterActive,
                 gameOver: (typeof gameOver !== 'undefined') ? gameOver : null,
                 dungeonCleared: (typeof dungeonCleared !== 'undefined') ? dungeonCleared : null,
                 enemies: (typeof enemies !== 'undefined') ? enemies.length : -1 };
      } catch (e) { return { err: String(e && e.message || e) }; }
    });
  }
  await page.close();
  return { label, started, snap, diag };
}

(async () => {
  const puppeteer = loadPuppeteer();
  const profile = require('./_pptr_profile')('df_simulspike_');
  const browserPath = findBrowser();
  console.log('[spike] serving ' + ROOT + '  seed=' + SEED);
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--user-data-dir=' + profile, '--no-sandbox', '--disable-dev-shm-usage',
           '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  let hardFail = null;
  try {
    // ── ③ 結果不変 (本丸) ──────────────────────────────────────────────
    console.log('\n[spike] ③ 結果不変 — 同じ乱数で OFF と ON(side) を比べる (autoplay で高速に)');
    const off = await runIdentity(browser, 'OFF(simul=0)', 'simul=0', false);
    const on  = await runIdentity(browser, 'ON(simul=side+force)', 'simul=side', true);
    console.log('  [OFF] ' + JSON.stringify(off.snap) + (off.diag ? ('  diag=' + JSON.stringify(off.diag)) : ''));
    console.log('  [ON ] ' + JSON.stringify(on.snap) + (on.diag ? ('  diag=' + JSON.stringify(on.diag)) : ''));
    if (!off.snap || !on.snap) { hardFail = '最初の戦闘の終了スナップショットを採れなかった'; throw new Error(hardFail); }

    const jhp = (s) => JSON.stringify({ hp: s.hp, allies: s.allies, enemies: s.enemies });
    const jch = (s) => JSON.stringify({ outcome: s.outcome, kills: s.kills, events: s.events, members: s.members });
    check('(I1) 最終 HP が OFF と ON で完全一致 (主人公・全仲間・全敵)',
      jhp(off.snap) === jhp(on.snap),
      jhp(off.snap) === jhp(on.snap) ? 'hp=' + off.snap.hp : ('\n        OFF=' + jhp(off.snap) + '\n        ON =' + jhp(on.snap)));
    check('(I2) 年代記の帰属が OFF と ON で完全一致 (outcome/kills/events/members の dealt/taken/healed/kills)',
      jch(off.snap) === jch(on.snap),
      jch(off.snap) === jch(on.snap) ? 'kills=' + off.snap.kills + ' events=' + off.snap.events : ('\n        OFF=' + jch(off.snap) + '\n        ON =' + jch(on.snap)));
    check('(I3) ラウンド数が OFF と ON で一致',
      off.snap.rounds === on.snap.rounds && off.snap.rounds >= 1,
      'OFF=' + off.snap.rounds + ' ON=' + on.snap.rounds);

    // ── ① / ② 素の速度の 1 ラウンド壁時計 ────────────────────────────────
    console.log('\n[spike] ① simul OFF の 1 ラウンド壁時計 (素の速度・?autoplay なし)');
    const mOff = await measureRounds(browser, 'OFF', 'simul=0', false);
    console.log('  [OFF] ラウンド間 ms = ' + JSON.stringify(mOff.deltas) + '  落ち着いた平均=' + mOff.steadyAvg);
    console.log('\n[spike] ② simul=side の 1 ラウンド壁時計 (素の速度) + 重なりの観測');
    const mOn = await measureRounds(browser, 'SIDE', 'simul=side', true);
    console.log('  [SIDE] ラウンド間 ms = ' + JSON.stringify(mOn.deltas) + '  落ち着いた平均=' + mOn.steadyAvg);
    console.log('\n[spike] (参考) simul=all の 1 ラウンド壁時計 (素の速度) + 重なりの観測');
    const mAll = await measureRounds(browser, 'ALL', 'simul=all', true);
    console.log('  [ALL ] ラウンド間 ms = ' + JSON.stringify(mAll.deltas) + '  落ち着いた平均=' + mAll.steadyAvg);

    check('(M-capture) OFF と ON の両方で 1 ラウンド壁時計を実測できた (round ビートが 2 つ以上)',
      mOff.steadyAvg != null && mOn.steadyAvg != null,
      'OFF=' + mOff.steadyAvg + 'ms / SIDE=' + mOn.steadyAvg + 'ms');
    if (mOff.steadyAvg != null && mOn.steadyAvg != null) {
      check('(M-shrink) ★2c: ON(side) の 1 ラウンドが OFF より有意に短い (0.8 倍未満)',
        mOn.steadyAvg < mOff.steadyAvg * 0.8,
        'OFF=' + mOff.steadyAvg + 'ms → SIDE=' + mOn.steadyAvg + 'ms (' + (mOff.steadyAvg ? (mOn.steadyAvg / mOff.steadyAvg).toFixed(2) : '?') + '倍)');
    }

    // ── ④ 2 拍の重なり (side) / 1 拍 (all) ──────────────────────────────
    const dual = (reps) => (reps || []).filter(r => r.party > 0 && r.foe > 0);
    const maxGap = (starts) => {
      const s = (starts || []).slice().sort((a, b) => a - b);
      let g = 0; for (let i = 1; i < s.length; i++) g = Math.max(g, s[i] - s[i - 1]);
      return Math.round(g);
    };
    const sideDual = dual(mOn.replays);
    const allDual = dual(mAll.replays);
    note('side 再生: ' + JSON.stringify((mOn.replays || []).map(r => ({ p: r.party, f: r.foe, gap: maxGap(r.starts) }))));
    note('all  再生: ' + JSON.stringify((mAll.replays || []).map(r => ({ p: r.party, f: r.foe, gap: maxGap(r.starts) }))));
    if (sideDual.length) {
      const g = Math.max.apply(null, sideDual.map(r => maxGap(r.starts)));
      check('(O-twobeat) ★2b: side の再生で、味方側と敵側が同じラウンドで動いたとき味方拍→敵拍の間がある (最大スライド開始間隔 > 250ms)',
        g > 250, '味方/敵 両方が動いたラウンド ' + sideDual.length + ' 件・最大間隔 ' + g + 'ms');
      if (allDual.length) {
        const ga = Math.max.apply(null, allDual.map(r => maxGap(r.starts)));
        check('(O-allflat) 参考: all の再生は 1 拍 = side より間が小さい (味方も敵も同時)',
          ga < g, 'all 最大間隔 ' + ga + 'ms < side ' + g + 'ms');
      } else {
        note('all で味方/敵両方が動くラウンドは捕まらなかった (参考チェックのみスキップ)');
      }
    } else {
      note('⚠ side で「味方と敵が同じラウンドで両方移動した」場面を捕まえられなかった '
        + '(接敵済みで移動ゼロのラウンドが多い)。2 拍の重なりは実機 (素の速度) で目視確認が残る。');
      check('(O-replay) side の再生パスが 1 回以上動いた (重なり再生の経路に入っている)',
        (mOn.replays || []).length >= 1, '再生 ' + (mOn.replays || []).length + ' 回');
    }

    check('(E1) pageerror / console error 0 件', pageErrors.length === 0,
      pageErrors.length ? pageErrors.slice(0, 5).join(' | ') : '0');
  } catch (e) {
    console.error('[spike] ⛔ ' + e.message);
  } finally {
    try { await browser.close(); } catch (e) {}
    try { srv.close(); } catch (e) {}
  }
  if (pageErrors.length) console.log('[spike] page errors: ' + pageErrors.slice(0, 6).join(' | '));
  const bad = results.filter(r => !r.ok);
  console.log('\n[spike] ' + (results.length - bad.length) + '/' + results.length + ' PASS');
  if (hardFail) { console.error('[spike] 測定不能: ' + hardFail); process.exit(3); }
  process.exit(bad.length ? 1 : 0);
})();
