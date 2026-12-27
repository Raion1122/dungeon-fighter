#!/usr/bin/env node
/*
 * probe_enc_glide.js — 開戦時の整列を瞬間移動 → 滑らせる (2026-12-22) の受入
 * ════════════════════════════════════════════════════════════════════════════════
 *   依頼: 「戦闘開始時に、急に早送りみたいに、なるので、そのあたりをもう少し滑らかに移動するように」
 *
 * ■ 何を確かめるか (素の速度・?autoplay なし・廃坑 n0 の最初の戦闘)
 *   戦闘が始まってから 3 秒間、毎フレーム 主人公・仲間・交戦中の敵 の論理位置 (x,y) を採り、
 *   1 フレームあたりの最大の跳び (px) を測る。
 *   (GL1) 既定では 1 フレームの跳びが 16px 未満 (= 瞬間移動がない)。
 *   (GL0) ?encglide=0 (従来) の跳びも記録する (参考。整列の距離しだいで小さいこともある)。
 *   (E1)  pageerror / console error 0 件。
 *   [2026-12-24 止まらずに歩く 2 回目] 位置は「画面に描く位置」で採る (window.__exploreVisualPos があれば = 見た目の位置の版)。
 *     見た目の位置の版では、開戦の滑りが「見た目の位置 → 戦闘のマス」で論理の位置を書き始めるので、
 *     論理の位置だけを見ると「論理 → 見た目」の書き換え (画面には出ない・最大 ≈1.3 マス) が跳びに見える。
 *     論理の位置の跳びは参考 (GL1-logic) として並べて出す。見た目の口が無い版 (main 4fb4fdd 以前) では両者は同じ。
 * 使い方: node tools/probe_enc_glide.js [--browser <exe>] [--port 9105] [--headful] [--clickmove]
 *   --clickmove … ?clickmove=1 を足し、主人公を tools/click_bot.js でクリックだけで敵へ進める (2026-12-27 クリック移動 2 回目)
 * exit 0=PASS / 1=FAIL / 2=環境不足 / 3=戦闘を観測できなかった
 */
'use strict';
const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg  = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : d; };
const HEADFUL = argv.includes('--headful');
const CM = argv.includes('--clickmove');   // ★2026-12-27 クリック移動 2 回目: ?clickmove=1 で流す
const CMQ = CM ? '&clickmove=1' : '';
const clickBot = CM ? require('./click_bot') : null;
const PORT = parseInt(arg('port', '9105'), 10);
const JUMP_MAX = 16;

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[gl] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[gl] ブラウザが見つかりません'); process.exit(2);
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
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const pageErrors = [];

async function newPage(browser, tag) {
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 1 });
  page.on('pageerror', e => pageErrors.push(tag + ' PAGEERROR ' + e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const t = m.text() || '';
    if (/Failed to load resource/i.test(t) || /\[DIAG\]/.test(t)) return;
    pageErrors.push(tag + ' CONSOLE ' + t);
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

async function measure(browser, qs, tag) {
  const page = await newPage(browser, tag);
  await page.goto('http://localhost:' + PORT + '/index.html?' + qs + CMQ, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof buildNode === 'function' && window.__graphRun && typeof runEncounter === 'function'", { timeout: 25000 });
  await page.evaluate(() => { try { if (typeof gameStarted === 'undefined' || !gameStarted) startGame(); } catch (e) {} });
  await sleep(500);
  await page.evaluate(() => {
    window.__gl = { started: 0, frames: 0, maxJump: 0, who: '', done: false, logicMaxJump: 0, logicWho: '' };
    let prev = null, prevL = null;
    const snap = (drawn) => {
      const m = {};
      let v = null;
      try { if (drawn && typeof window.__exploreVisualPos === 'function') v = window.__exploreVisualPos(); } catch (e) {}
      const al = (allies || []).filter(a => a && a.alive);
      m.player = v ? [v.px, v.py] : [playerX, playerY];
      (allies || []).forEach((a, i) => { if (a && a.alive) { const j = al.indexOf(a); m['ally' + i] = (v && j >= 0) ? [v.ax[j], v.ay[j]] : [a.x, a.y]; } });
      (encounterEnemyIndices || []).forEach(i => { const e = enemies[i]; if (e) m['enemy' + i] = [e.x, e.y]; });
      return m;
    };
    const jumps = (a, b, g, kMax, kWho) => {
      for (const k of Object.keys(b)) {
        if (!a[k]) continue;
        const d = Math.hypot(b[k][0] - a[k][0], b[k][1] - a[k][1]);
        if (d > g[kMax]) { g[kMax] = d; g[kWho] = k; }
      }
    };
    const tick = (now) => {
      const g = window.__gl;
      if (g.done) return;
      if (!g.started) {
        if (encounterActive) { g.started = now; prev = snap(true); prevL = snap(false); }
      } else {
        const cur = snap(true), curL = snap(false);
        jumps(prev, cur, g, 'maxJump', 'who');
        jumps(prevL, curL, g, 'logicMaxJump', 'logicWho');
        prev = cur; prevL = curL; g.frames++;
        if (now - g.started > 3000) { g.done = true; return; }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    const g = await page.evaluate(() => window.__gl);
    if (g.done) break;
    if (!g.started) { if (CM) await clickBot.botStep(page, { mode: 'full' }, {}); else await dismissDialogs(page); }
    await sleep(300);
  }
  const g = await page.evaluate(() => window.__gl);
  await page.close();
  return g;
}

(async () => {
  const puppeteer = loadPuppeteer();
  const profile = path.join(os.tmpdir(), 'df_encglide_' + process.pid);
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({
    executablePath: findBrowser(), headless: !HEADFUL,
    args: ['--user-data-dir=' + profile, '--no-sandbox', '--disable-dev-shm-usage',
           '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  let hard = false;
  try {
    const on = await measure(browser, 'diag=1&intel=0', 'ON');
    console.log('  ···· 既定      = ' + JSON.stringify(on));
    if (on.done) console.log('  ···· (GL1-logic 参考) 論理の位置だけで見た跳び ' + on.logicMaxJump.toFixed(1) + 'px (' + on.logicWho + ') = 開戦の滑りが論理を見た目の位置から書き始める分 (画面には出ない)');
    const off = await measure(browser, 'diag=1&intel=0&encglide=0', 'OFF');
    console.log('  ···· encglide=0 = ' + JSON.stringify(off));
    if (!on.done) { hard = true; console.error('[gl] 戦闘を観測できなかった'); }
    else {
      check('(GL1) 既定: 開戦 3 秒間の 1 フレームの跳びが ' + JUMP_MAX + 'px 未満', on.maxJump < JUMP_MAX,
        on.maxJump.toFixed(1) + 'px (' + on.who + ', ' + on.frames + ' フレーム)');
      console.log('  ···· (GL0 参考) ?encglide=0 の最大の跳び ' + (off.done ? off.maxJump.toFixed(1) + 'px (' + off.who + ')' : '未観測'));
    }
    check('(E1) pageerror / console error 0 件', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | ') || '0');
  } finally {
    try { await browser.close(); } catch (e) {}
    srv.close();
  }
  if (hard) process.exit(3);
  const ng = results.filter(r => !r.ok).length;
  console.log('[gl] ' + (results.length - ng) + '/' + results.length + ' PASS');
  process.exit(ng ? 1 : 0);
})();
