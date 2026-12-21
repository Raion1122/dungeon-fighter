#!/usr/bin/env node
/*
 * probe_simul_realtime.js — 戦闘「ATB 風の見せ方」本実装 (項目1) の受入
 * ════════════════════════════════════════════════════════════════════════════════
 *   依頼書: 実装依頼書/2026-12-20_simultaneous-combat-view.md §8 項目1 / §10
 *
 * ■ 何を確かめるか (廃坑 n0 の 1 戦闘)
 *   ③ 結果不変 (本丸) — 同じ乱数で simul OFF と 新方式(既定=side) が最終 HP・年代記・ラウンド数まで一致。
 *      ⚠ §14 の交絡対策どおり、両腕で演出の時計を完全に畳んで (sleepMs→0 / slideAnim→即時 /
 *        ON 側は __simulCollapse でずらしも畳む) render-RNG の混入をゼロにして比べる。
 *   (OV) 重なり — 素の速度で、1 戦闘の最中に「攻撃/判定アニメ (.dmgPop/.rollPop)」が
 *        同時刻に 2 つ以上 画面に出る瞬間がある (= 手番が重なって流れている・2a)。
 *   (GA) ゲージ — 素の速度で #simulGaugeLayer .simulGauge の DOM が出る (ATB ゲージ)。
 *   (ID) 待機の動き — 素の速度で、ある戦闘スプライトの **論理位置 (style.left/top) は同じまま
 *        見た目 (style.transform) が変わる** 瞬間がある (= 足踏み・見た目だけ・論理は不変・3)。
 *   (SW) スイッチ — ?simul=side で side・?simul=0 で off (ゲージ層が出ない)・既定は off (2026-12-22 から)。
 *   (E1) pageerror / console error 0 件。
 *
 * 使い方:
 *   node tools/probe_simul_realtime.js [--headful] [--port 9101] [--seed 12345] [--negative <variant>]
 *   --negative off: 素の速度の観測腕を ?simul=0 (機能 OFF) で回す → GA/ID/OV/SW が空振り = 予告赤。
 *                   「機能が効いていなければこれらの受入は赤になる」= 受入が空振りでないことの証明。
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
const PORT = parseInt(arg('port', '9101'), 10);
const SEED = parseInt(arg('seed', '1234567'), 10);
const NEG  = arg('negative', null);

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[rt] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[rt] ブラウザが見つかりません'); process.exit(2);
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

function seedSrc(seed) {
  return '(function(){var a=' + (seed >>> 0) + ';Math.random=function(){a|=0;a=(a+0x6D2B79F5)|0;' +
    'var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;' +
    'return ((t^(t>>>14))>>>0)/4294967296;};})();';
}

async function newPage(browser, opts) {
  opts = opts || {};
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 1 });   // スマホ幅
  page.on('pageerror', e => pageErrors.push((opts.tag || '') + ' PAGEERROR ' + e.message));
  // ⚠ console.error は「本番由来の無害なノイズ」(欠落アセットの 404・[DIAG] 監視ノート) を除いて数える。
  //   これらは simul OFF 腕にも等しく出る = 本 feature とは無関係 (真のクラッシュは pageerror が拾う)。
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const t = m.text() || '';
    if (/Failed to load resource/i.test(t)) return;   // 欠落アセットの 404 (OFF/ON 共通・既存)
    if (/\[DIAG\]/.test(t)) return;                    // 自動デバッグの監視ノート (エラーではない)
    pageErrors.push((opts.tag || '') + ' CONSOLE ' + t);
  });
  await page.evaluateOnNewDocument((o) => {
    try {
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.xp', '45000');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      if (o.force)    window.__simulForce = true;       // dev: autoplay でも解決パスを通す
      if (o.collapse) window.__simulCollapse = true;    // dev: 再生のずらしを畳む (決定論・高速)
    } catch (e) {}
  }, { force: !!opts.force, collapse: !!opts.collapse });
  await page.evaluateOnNewDocument(opts.seedSrc || seedSrc(SEED));
  return page;
}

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

async function bootAuto(page, qs) {
  await page.goto('http://localhost:' + PORT + '/index.html?' + qs, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof gameStarted !== 'undefined' && gameStarted && document.getElementById('combatLog')",
    { timeout: 45000 });
  await sleep(300);
}
async function bootPlain(page, qs) {
  await page.goto('http://localhost:' + PORT + '/index.html?' + qs, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof buildNode === 'function' && typeof isTileWall === 'function' && window.__graphRun && document.getElementById('combatLog')",
    { timeout: 25000 });
  await page.evaluate(() => { try { if (typeof gameStarted === 'undefined' || !gameStarted) startGame(); } catch (e) {} });
  await sleep(500);
  for (let i = 0; i < 16; i++) { if (await dismissDialogs(page)) break; await sleep(300); }
}

// ── ③ 結果不変 (autoplay で高速に・両腕で演出を畳む) ──
async function runIdentity(browser, label, simulQS, opts) {
  const page = await newPage(browser, Object.assign({ tag: label }, opts || {}));
  await bootAuto(page, 'autoplay=5&diag=1&intel=0' + (simulQS ? ('&' + simulQS) : ''));
  await page.evaluate(() => {
    window.sleepMs = function () { return new Promise(r => setTimeout(r, 0)); };
    window.slideAnim = function (setPos, fx, fy, tx, ty) { try { setPos(tx, ty); } catch (e) {} return Promise.resolve(); };
  });
  await page.evaluate(() => { window.__encEverStarted = false; window.__encWatch = setInterval(() => { try { if (encounterActive) window.__encEverStarted = true; } catch (e) {} }, 30); });
  const t0 = Date.now();
  let snap = null;
  while (Date.now() - t0 < 75000) {
    const st = await page.evaluate(() => {
      const enc = !!encounterActive;
      if (!window.__encEverStarted && enc) window.__encEverStarted = true;
      const ended = window.__encEverStarted && !enc;
      if (!ended) return { enc, ended: false };
      const ch = RunChronicle.snapshot(null);
      return {
        enc, ended: true,
        hp: Math.round(hp),
        allies: allies.map(a => ({ name: (a.def && a.def.name) || '?', hp: Math.round(a.hp), alive: !!a.alive })),
        enemies: enemies.map(e => ({ type: e.type || (e.def && e.def.name) || '?', hp: Math.round(e.hp), alive: !!e.alive })),
        rounds: ch ? ch.rounds : -1, kills: ch ? ch.kills : -1, outcome: ch ? ch.outcome : null,
        events: ch ? ch.events.length : -1,
        members: ch ? ch.members.map(m => ({ name: m.name, dealt: m.dealt, taken: m.taken, healed: m.healed, kills: m.kills,
                                             fell: m.fellAt ? (m.fellAt.round + '@' + m.fellAt.node) : null })) : [],
      };
    });
    if (st && st.ended) { snap = st; break; }
    await sleep(120);
  }
  await page.close();
  return { label, snap };
}

// ── 素の速度の観測 (重なり・ゲージ・待機の動き) ──
async function observePlain(browser, simulQS) {
  const page = await newPage(browser, { tag: 'PLAIN' });
  // ⚠ 2026-12-20: 既定で判定ロールの札 (.rollPop) は画面に出さずログへ流すようになった (rollpop→log)。
  //   この観測は ATB の「札が重なって見える」ことを測るので、?rollpop=1 で従来どおり札を画面へ戻してから数える。
  await bootPlain(page, 'diag=1&intel=0&rollpop=1' + (simulQS ? ('&' + simulQS) : ''));
  await page.evaluate(() => {
    window.__obs = { maxPops: 0, maxGauges: 0, idleMoved: false, encSeen: false, prev: {} };
    const sampleOnce = () => {
      try {
        if (encounterActive) window.__obs.encSeen = true;
        const pops = document.querySelectorAll('.dmgPop, .rollPop').length;
        if (pops > window.__obs.maxPops) window.__obs.maxPops = pops;
        const g = document.querySelectorAll('#simulGaugeLayer .simulGauge').length;
        if (g > window.__obs.maxGauges) window.__obs.maxGauges = g;
        // 待機の動き: 論理位置 (left/top) 不変のまま transform が変わった要素を探す
        const els = [];
        const p = document.getElementById('player'); if (p) els.push(['player', p]);
        (window.enemyElements || []).forEach((e, i) => { if (e) els.push(['e' + i, e]); });
        for (const pair of els) {
          const k = pair[0], el = pair[1];
          const cur = { l: el.style.left, t: el.style.top, tf: el.style.transform };
          const pr = window.__obs.prev[k];
          if (pr && pr.l === cur.l && pr.t === cur.t && pr.tf !== cur.tf && cur.tf && pr.tf) window.__obs.idleMoved = true;
          window.__obs.prev[k] = cur;
        }
      } catch (e) {}
    };
    window.__obsTimer = setInterval(sampleOnce, 55);
  });
  // 戦闘に入り、しばらく観測する (素の速度は自動進行が敵へ歩く)
  const t0 = Date.now();
  while (Date.now() - t0 < 70000) {
    const st = await page.evaluate(() => ({ enc: !!encounterActive, obs: window.__obs }));
    if (!st.enc) await dismissDialogs(page);
    if (st.obs && st.obs.encSeen && st.obs.maxPops >= 2 && st.obs.maxGauges >= 1 && st.obs.idleMoved) break;
    await sleep(400);
  }
  const mode = await page.evaluate(() => { try { return simulMode(); } catch (e) { return '?'; } });
  const obs = await page.evaluate(() => window.__obs);
  await page.close();
  return { mode, obs };
}

(async () => {
  const puppeteer = loadPuppeteer();
  const profile = require('./_pptr_profile')('df_simulrt_');
  const browserPath = findBrowser();
  console.log('[rt] serving ' + ROOT + '  seed=' + SEED + (NEG ? ('  negative=' + NEG) : ''));
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--user-data-dir=' + profile, '--no-sandbox', '--disable-dev-shm-usage',
           '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  let hardFail = null;
  try {
    // ── ③ 結果不変 ──
    console.log('\n[rt] ③ 結果不変 — 同じ乱数で OFF と 新方式(既定=side) を比べる');
    const off = await runIdentity(browser, 'OFF(simul=0)', 'simul=0', {});
    // ON 腕: ?simul=side を force+collapse で autoplay 中でも解決パスへ (結果不変を機械で比べる)。
    //   2026-12-22 から既定は OFF (順番制) なので、ON 腕は ?simul=side を明示する。
    const on  = await runIdentity(browser, 'ON(simul=side)', 'simul=side', { force: true, collapse: true });
    console.log('  [OFF] ' + JSON.stringify(off.snap));
    console.log('  [ON ] ' + JSON.stringify(on.snap));
    if (!off.snap || !on.snap) { hardFail = '最初の戦闘の終了スナップショットを採れなかった'; throw new Error(hardFail); }
    const jhp = (s) => JSON.stringify({ hp: s.hp, allies: s.allies, enemies: s.enemies });
    const jch = (s) => JSON.stringify({ outcome: s.outcome, kills: s.kills, events: s.events, members: s.members });
    check('(I1) 最終 HP が OFF と 新方式で完全一致', jhp(off.snap) === jhp(on.snap),
      jhp(off.snap) === jhp(on.snap) ? 'hp=' + off.snap.hp : ('\n        OFF=' + jhp(off.snap) + '\n        ON =' + jhp(on.snap)));
    check('(I2) 年代記の帰属が完全一致 (outcome/kills/events/members)', jch(off.snap) === jch(on.snap),
      jch(off.snap) === jch(on.snap) ? 'kills=' + off.snap.kills + ' events=' + off.snap.events : ('\n        OFF=' + jch(off.snap) + '\n        ON =' + jch(on.snap)));
    check('(I3) ラウンド数が一致', off.snap.rounds === on.snap.rounds && off.snap.rounds >= 1,
      'OFF=' + off.snap.rounds + ' ON=' + on.snap.rounds);

    // ── 素の速度の観測 (既定=side / negative=off では機能 OFF にして空振りを確認) ──
    const plainQS = (NEG === 'off') ? 'simul=0' : 'simul=side';
    console.log('\n[rt] 素の速度で観測 (' + plainQS + ')');
    const pl = await observePlain(browser, plainQS);
    note('観測 = ' + JSON.stringify({ mode: pl.mode, maxPops: pl.obs.maxPops, maxGauges: pl.obs.maxGauges, idleMoved: pl.obs.idleMoved, encSeen: pl.obs.encSeen }));
    check('(SW) ?simul=side で simulMode()=side', pl.mode === 'side', 'mode=' + pl.mode);
    check('(OV) ★2a: 攻撃/判定アニメ (.dmgPop/.rollPop) が同時刻に 2 つ以上 出る瞬間がある (= 手番が重なる)',
      pl.obs.maxPops >= 2, '同時最大 ' + pl.obs.maxPops + ' 個');
    check('(GA) 行動ゲージの DOM (#simulGaugeLayer .simulGauge) が出る', pl.obs.maxGauges >= 1,
      '同時最大 ' + pl.obs.maxGauges + ' 本');
    check('(ID) ★3: 論理位置 (left/top) 不変のまま見た目 (transform) が変わる = 待機中も動く (見た目だけ)',
      pl.obs.idleMoved, pl.obs.idleMoved ? 'ゆらぎ検出' : '待機の見た目変化を捕まえられなかった');

    // ── スイッチ: ?simul=0 でゲージ層が出ない ──
    console.log('\n[rt] (SW) ?simul=0 で従来の逐次 (ゲージ層なし)');
    const off0 = await observePlain(browser, 'simul=0');
    check('(SW2) ?simul=0 で simulMode()=off・ゲージが出ない', off0.mode === 'off' && off0.obs.maxGauges === 0,
      'mode=' + off0.mode + ' maxGauges=' + off0.obs.maxGauges);

    // ── 既定 (?simul なし) は 2026-12-22 から OFF = 順番制・ゲージなし ──
    console.log('\n[rt] (SW3) 既定 (?simul なし) は順番制 (ゲージ層なし)');
    const def0 = await observePlain(browser, '');
    check('(SW3) 既定 (?simul なし) で simulMode()=off・ゲージが出ない', def0.mode === 'off' && def0.obs.maxGauges === 0,
      'mode=' + def0.mode + ' maxGauges=' + def0.obs.maxGauges);

    check('(E1) pageerror / console error 0 件', pageErrors.length === 0,
      pageErrors.length ? pageErrors.slice(0, 5).join(' | ') : '0');
  } catch (e) {
    console.error('[rt] ⛔ ' + e.message);
  } finally {
    try { await browser.close(); } catch (e) {}
    try { srv.close(); } catch (e) {}
  }
  if (pageErrors.length) console.log('[rt] page errors: ' + pageErrors.slice(0, 6).join(' | '));
  const bad = results.filter(r => !r.ok);
  console.log('\n[rt] ' + (results.length - bad.length) + '/' + results.length + ' PASS');
  if (hardFail) { console.error('[rt] 測定不能: ' + hardFail); process.exit(3); }
  // negative モードは「予告した節が赤くなれば成功 (exit 0)」
  if (NEG) {
    const reddened = bad.length > 0;
    console.log('[rt] negative=' + NEG + ' → ' + (reddened ? '予告どおり赤 (OK)' : '赤くならなかった (NG)'));
    process.exit(reddened ? 0 : 1);
  }
  process.exit(bad.length ? 1 : 0);
})();
