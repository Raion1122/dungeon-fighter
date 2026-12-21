#!/usr/bin/env node
/*
 * probe_rollpop_to_log.js — 戦闘中の「数値・ダイスの札」を画面下のログ欄だけに出す (2026-12-20) の受入
 * ════════════════════════════════════════════════════════════════════════════════
 *   依頼: 「イニシアチブや、攻撃ダイスなど、下のテキスト表示のところで出して、
 *          キャラ等映ってる画面の方には出さないようにしよう」
 *
 * ■ 何を確かめるか (素の速度・?autoplay なし・廃坑 n0 の 1 戦闘)
 *   (SW)      既定 (?simul なし) で simulMode()=off (2026-12-22 から順番制が既定)。
 *   (CARD0)   戦闘中、画面に判定ロールの札 (.rollPop) が 1 つも出ない (= キャラに重ならない)。
 *   (DMG)     ダメージの数字 (.dmgPop) は従来どおり画面に出る (残す演出)。
 *   (LOGINIT) 戦闘ログ (#combatLog) にイニシアチブの行 (INITIATIVE) が出る。
 *   (LOGHIT)  戦闘ログに命中のダイスの行 (HIT … vs AC …) が出る。
 *   (LOGSP0)  札の行 (1d20 を含む) をログで 1 行以上観測した (母集団)。
 *   (LOGSP1)  判定の読み (出目/会心のみ/届かない) を含む札の行がある。
 *   (LOGSP2)  札の行に「英数字→出目」「ラベル→1d20」の貼り付き (DC 12出目 / HIT1d20) が無い。
 *   (SYN)     検証シーム window.__rollCardPlain に全種類の札 (攻撃/伝承/イニシ/前進/技/バフ/セーヴ) を
 *             通し、LORE歴史 / DC 12出目 の貼り付きが解け、+3装+2 や 2タイル を割らずに空白が補われる。
 *   (RP1)     ?rollpop=1 では従来どおり札 (.rollPop) が画面に出る (元の見え方へ戻せる)。
 *   (E1)      pageerror / 真の console error 0 件。
 *
 * 使い方:
 *   node tools/probe_rollpop_to_log.js [--headful] [--port 9103] [--negative screen] [--shots <dir>]
 *   --negative screen: 既定の観測腕を ?rollpop=1 (= 札を画面に出す) で回す → CARD0/LOGHIT が空振り = 予告赤。
 *                      「機能が効いていなければこの受入は赤になる」= 受入が空振りでないことの証明。
 *   --shots <dir>:     素の速度の戦闘途中を 430x900 (dsf 2) で 4 枚撮り <dir>/01..04.png へ保存 (受入とは独立)。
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
const PORT = parseInt(arg('port', '9103'), 10);
const NEG  = arg('negative', null);
const SHOTS = arg('shots', null);

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[rp] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[rp] ブラウザが見つかりません'); process.exit(2);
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

async function newPage(browser, opts) {
  opts = opts || {};
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900, deviceScaleFactor: opts.dsf || 1 });   // スマホ幅
  page.on('pageerror', e => pageErrors.push((opts.tag || '') + ' PAGEERROR ' + e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const t = m.text() || '';
    if (/Failed to load resource/i.test(t)) return;   // 欠落アセットの 404 (既存ノイズ)
    if (/\[DIAG\]/.test(t)) return;                    // 自動デバッグの監視ノート
    pageErrors.push((opts.tag || '') + ' CONSOLE ' + t);
  });
  await page.evaluateOnNewDocument(() => {
    try {
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.xp', '45000');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
    } catch (e) {}
  });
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

async function bootPlain(page, qs) {
  await page.goto('http://localhost:' + PORT + '/index.html?' + qs, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof buildNode === 'function' && typeof isTileWall === 'function' && window.__graphRun && document.getElementById('combatLog')",
    { timeout: 25000 });
  await page.evaluate(() => { try { if (typeof gameStarted === 'undefined' || !gameStarted) startGame(); } catch (e) {} });
  await sleep(500);
  for (let i = 0; i < 16; i++) { if (await dismissDialogs(page)) break; await sleep(300); }
}

// 素の速度の戦闘を観測: .rollPop / .dmgPop の同時最大・ログ本文の到達を追う。
async function observe(page) {
  await page.evaluate(() => {
    window.__obs = { maxRollPops: 0, maxDmgPops: 0, encSeen: false, logInit: false, logHit: false, cardLines: [] };
    const seenCard = {};   // [空白補い] 札の行 (#combatLog 内で 1d20 を含む logLine) を重複なく拾う
    const sampleOnce = () => {
      try {
        if (encounterActive) window.__obs.encSeen = true;
        const rp = document.querySelectorAll('.rollPop').length;
        if (rp > window.__obs.maxRollPops) window.__obs.maxRollPops = rp;
        const dp = document.querySelectorAll('.dmgPop').length;
        if (dp > window.__obs.maxDmgPops) window.__obs.maxDmgPops = dp;
        const log = document.getElementById('combatLog');
        const txt = log ? (log.textContent || '') : '';
        if (/INITIATIVE/.test(txt)) window.__obs.logInit = true;
        if (/HIT/.test(txt) && /vs\s*AC/.test(txt)) window.__obs.logHit = true;
        const lines = log ? log.querySelectorAll('.logLine') : [];
        for (let i = 0; i < lines.length; i++) {
          const t = lines[i].textContent || '';
          if (t.indexOf('1d20(') >= 0 && !seenCard[t]) { seenCard[t] = 1; window.__obs.cardLines.push(t); }
        }
      } catch (e) {}
    };
    window.__obsTimer = setInterval(sampleOnce, 45);
  });
  const t0 = Date.now();
  // 2026-12-22 から既定は順番制 (1 ラウンド ~16 秒) なので、観測の上限を 72 → 150 秒へ延ばす。
  while (Date.now() - t0 < 150000) {
    const st = await page.evaluate(() => ({ enc: !!encounterActive, obs: window.__obs }));
    if (!st.enc) await dismissDialogs(page);
    // 既定の観測が十分に揃ったら早めに切り上げる (rollpop=1 腕は札が出れば十分)
    if (st.obs && st.obs.encSeen && st.obs.maxDmgPops >= 1 && st.obs.logInit && st.obs.logHit) break;
    if (st.obs && st.obs.encSeen && st.obs.maxRollPops >= 1) break;
    await sleep(350);
  }
  const mode = await page.evaluate(() => { try { return simulMode(); } catch (e) { return '?'; } });
  const obs = await page.evaluate(() => window.__obs);
  return { mode, obs };
}

// ── [空白補い 2026-12-21] 検証シーム window.__rollCardPlain に各種の札を通し素のテキストを得る ──
//   ⭐ 実戦闘の運 (どの技能判定/技が出るか) に頼らず、全種類の札 (攻撃/伝承/イニシアチブ/前進/技/
//      バフ/セーヴ) を決定論で確かめる。期待する「空白を補った形」を must[] で照合する。
const SYN_CASES = [
  { k: 'hit',   t: 'hit',   h: '<span class="label">HIT</span>1d20(<b>12</b>)+6 = <span class="big">18</span><br>vs AC 14',
    must: ['HIT 1d20(', 'AC 14 出目'] },
  { k: 'lore',  t: 'hit',   h: '<span class="label">LORE</span>歴史 1d20(<b>12</b>)+3 = <span class="big">15</span> vs DC 10',
    must: ['LORE 歴史', 'DC 10 出目'] },
  { k: 'init',  t: 'init',  h: '<span class="label">INITIATIVE</span>1d20(8)+1 = <span class="big">9</span>',
    must: ['INITIATIVE 1d20('] },
  { k: 'adv',   t: 'init',  h: '<span class="label">ADVANCE</span>前進 2タイル',
    must: ['ADVANCE 前進 2タイル'] },
  { k: 'skill', t: 'skill', h: '<span class="label">SKILL</span><span class="big">強斬り</span>',
    must: ['SKILL 強斬り'] },
  { k: 'buff',  t: 'buff',  h: '<span class="label">STRIKING</span>戦士: 武器 <span class="big">+1d6</span> ダメージ (3T)',
    must: ['STRIKING 戦士:', '+1d6 ダメージ'] },
  { k: 'save',  t: 'hit',   h: '<span class="label">SAVE</span>1d20(<b>14</b>)+3装+2 = 19<br>vs DC 15',
    must: ['+3装+2', 'DC 15 出目'] },   // ⭐ 装 の 2 項を割らない (入れすぎ防止) + DC 15出目 の貼り付き解消
];
// 貼り付きの検出子 (札の行に出てはいけない形)。⛔ 「数字→漢字」総当たりはしない (+3装 を誤検出する)。
const GLUE_OIME  = /[0-9A-Za-z]出目/;    // 例: DC 12出目
const GLUE_LABEL = /[A-Za-z!]1d20\(/;    // 例: HIT1d20 / INITIATIVE1d20
async function synSeam(page) {
  return page.evaluate((cs) => {
    const f = window.__rollCardPlain;
    if (typeof f !== 'function') return { ok: false, rows: null };
    const rows = {};
    for (const c of cs) { try { rows[c.k] = f(c.h, c.t); } catch (e) { rows[c.k] = 'ERR:' + e.message; } }
    return { ok: true, rows: rows };
  }, SYN_CASES);
}

async function captureShots(browser, dir) {
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) {}
  const page = await newPage(browser, { tag: 'SHOTS', dsf: 2 });
  await bootPlain(page, 'diag=1&intel=0');
  // 戦闘に入るまで待つ
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const enc = await page.evaluate(() => { try { return !!encounterActive; } catch (e) { return false; } });
    if (enc) break;
    await dismissDialogs(page);
    await sleep(300);
  }
  await sleep(3800);   // 戦闘開始から ~4 秒 (札がログへ流れ、ダメージ数字が出ている頃)
  for (let i = 1; i <= 4; i++) {
    const fp = path.join(dir, String(i).padStart(2, '0') + '.png');
    try { await page.screenshot({ path: fp }); console.log('  [shot] ' + fp); } catch (e) { console.log('  [shot] fail ' + e.message); }
    await sleep(1100);
  }
  await page.close();
}

(async () => {
  const puppeteer = loadPuppeteer();
  const profile = require('./_pptr_profile')('df_rollpoplog_');
  const browserPath = findBrowser();
  console.log('[rp] serving ' + ROOT + (NEG ? ('  negative=' + NEG) : '') + (SHOTS ? ('  shots=' + SHOTS) : ''));
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--user-data-dir=' + profile, '--no-sandbox', '--disable-dev-shm-usage',
           '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  let hardFail = null;
  try {
    // ── 既定の観測 (素の速度・?simul なし=side)。negative=screen では ?rollpop=1 で回す ──
    const defQS = (NEG === 'screen') ? 'rollpop=1' : '';
    console.log('\n[rp] 既定 (' + (defQS || '?simul なし=side・札はログへ') + ') で戦闘を観測');
    const defPage = await newPage(browser, { tag: 'DEFAULT' });
    await bootPlain(defPage, 'diag=1&intel=0' + (defQS ? ('&' + defQS) : ''));
    const d = await observe(defPage);
    const syn = await synSeam(defPage);   // [空白補い] 検証シームはページを閉じる前に採る
    await defPage.close();
    note('観測 = ' + JSON.stringify({ mode: d.mode, maxRollPops: d.obs.maxRollPops, maxDmgPops: d.obs.maxDmgPops,
      logInit: d.obs.logInit, logHit: d.obs.logHit, encSeen: d.obs.encSeen,
      cardLines: (d.obs.cardLines || []).length }));
    if (!d.obs || !d.obs.encSeen) { hardFail = '戦闘を観測できなかった (n0 に入れなかった)'; throw new Error(hardFail); }

    // 2026-12-22 から戦闘の既定は順番制 (simul OFF)。札→ログは既定の見え方で確かめる。
    check('(SW) 既定 (?simul なし) で simulMode()=off (順番制)', d.mode === 'off', 'mode=' + d.mode);
    check('(CARD0) 戦闘中、画面に判定ロールの札 (.rollPop) が 1 つも出ない', d.obs.maxRollPops === 0,
      '同時最大 ' + d.obs.maxRollPops + ' 枚');
    check('(DMG) ダメージの数字 (.dmgPop) は画面に出る (残す演出)', d.obs.maxDmgPops >= 1,
      '同時最大 ' + d.obs.maxDmgPops + ' 個');
    check('(LOGINIT) 戦闘ログにイニシアチブの行 (INITIATIVE) が出る', d.obs.logInit,
      d.obs.logInit ? 'あり' : 'なし');
    check('(LOGHIT) 戦闘ログに命中のダイスの行 (HIT … vs AC …) が出る', d.obs.logHit,
      d.obs.logHit ? 'あり' : 'なし');

    // ── [空白補い 2026-12-21] 札の行で言葉の間の空白が抜けていないこと (依頼 項目1) ──
    const cardLines = (d.obs && d.obs.cardLines) ? d.obs.cardLines : [];
    const verdictLines = cardLines.filter(t => /出目|会心のみ|届かない/.test(t));
    const gluedDom = cardLines.filter(t => GLUE_OIME.test(t) || GLUE_LABEL.test(t));
    check('(LOGSP0) 札の行 (1d20 を含む) を 1 行以上ログで観測', cardLines.length >= 1,
      cardLines.length + ' 行  例: ' + JSON.stringify((cardLines[0] || '').slice(0, 64)));
    check('(LOGSP1) 判定の読み (出目/会心のみ/届かない) を含む札の行がある', verdictLines.length >= 1,
      verdictLines.length + ' 行  例: ' + JSON.stringify((verdictLines[0] || '').slice(0, 72)));
    check('(LOGSP2) 札の行に「英数字→出目」「ラベル→1d20」の貼り付きが無い', gluedDom.length === 0,
      gluedDom.length ? '貼り付き: ' + JSON.stringify(gluedDom.slice(0, 3)) : 'なし');

    // ── [空白補い] 検証シームで全種類の札を決定論で確かめる (LORE歴史 / DC 12出目 / +3装+2 ほか) ──
    const synBad = [];
    if (!syn || !syn.ok) synBad.push('seam なし (window.__rollCardPlain が無い)');
    else {
      for (const c of SYN_CASES) {
        const out = syn.rows[c.k];
        if (typeof out !== 'string') { synBad.push(c.k + '=非文字列(' + out + ')'); continue; }
        if (/  /.test(out)) synBad.push(c.k + '=二重空白');
        if (GLUE_OIME.test(out)) synBad.push(c.k + '=英数字出目の貼り付き');
        if (GLUE_LABEL.test(out)) synBad.push(c.k + '=ラベル1d20の貼り付き');
        for (const mm of c.must) if (out.indexOf(mm) < 0) synBad.push(c.k + '=「' + mm + '」欠落');
      }
    }
    check('(SYN) 全種類の札 (攻撃/伝承/イニシ/前進/技/バフ/セーヴ) が空白補い済み', synBad.length === 0,
      synBad.length ? synBad.join(' / ')
        : 'seam あり  例(伝承)=' + JSON.stringify((syn.rows && syn.rows.lore) || '')
          + '  例(攻撃)=' + JSON.stringify((syn.rows && syn.rows.hit) || ''));

    // ── ?rollpop=1 で従来どおり画面へ札が出る ──
    console.log('\n[rp] ?rollpop=1 で従来どおり画面へ札を出す');
    const rpPage = await newPage(browser, { tag: 'ROLLPOP1' });
    await bootPlain(rpPage, 'diag=1&intel=0&rollpop=1');
    const r = await observe(rpPage);
    await rpPage.close();
    note('観測 = ' + JSON.stringify({ mode: r.mode, maxRollPops: r.obs.maxRollPops, maxDmgPops: r.obs.maxDmgPops }));
    check('(RP1) ?rollpop=1 で画面に札 (.rollPop) が出る', r.obs.maxRollPops >= 1,
      '同時最大 ' + r.obs.maxRollPops + ' 枚');

    check('(E1) pageerror / console error 0 件', pageErrors.length === 0,
      pageErrors.length ? pageErrors.slice(0, 5).join(' | ') : '0');

    if (SHOTS) { console.log('\n[rp] スクリーンショット (430x900 dsf2) を ' + SHOTS + ' へ'); await captureShots(browser, SHOTS); }
  } catch (e) {
    console.error('[rp] ⛔ ' + e.message);
  } finally {
    try { await browser.close(); } catch (e) {}
    try { srv.close(); } catch (e) {}
  }
  if (pageErrors.length) console.log('[rp] page errors: ' + pageErrors.slice(0, 6).join(' | '));
  const bad = results.filter(r => !r.ok);
  console.log('\n[rp] ' + (results.length - bad.length) + '/' + results.length + ' PASS');
  if (hardFail) { console.error('[rp] 測定不能: ' + hardFail); process.exit(3); }
  if (NEG) {
    const reddened = bad.length > 0;
    console.log('[rp] negative=' + NEG + ' → ' + (reddened ? '予告どおり赤 (OK)' : '赤くならなかった (NG)'));
    process.exit(reddened ? 0 : 1);
  }
  process.exit(bad.length ? 1 : 0);
})();
