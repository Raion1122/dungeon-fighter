#!/usr/bin/env node
/*
 * probe_inventory_icons.js — ②「道具袋まわり」の受入: I キーのインベントリに
 *   (1) 武器/防具/コイン/巻物のアイコン (.invIcon) が付くこと
 *   (2) ボスドロップ等でためた巻物の所持数が巻物の行に出ること (scrollStock を種まきして確認)
 * を実プレイ相当で観測する。本番ファイルは 1 バイトも触らない (ディスクからそのまま配る)。
 *   使い方: node tools/probe_inventory_icons.js [--headful] [--scen goblin-mine] [--port 10973]
 * exit 0=すべて期待どおり / 1=FAIL / 2=環境不足
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const makeProfile = require('./_pptr_profile');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const has = (n) => argv.indexOf('--' + n) >= 0;
const arg = (name, def) => { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; };
const HEADFUL = has('headful');
const PORT = parseInt(arg('port', '10973'), 10);
// 本筋外の行き先 (ワールドマップに札が無い) は departToScenario が index.html へ直行する。
// 本筋 6 シナリオは world.html を経由するので、インベントリを開くだけの試験には使わない。
const SCEN = arg('scen', 'arcane-tower');

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[drv] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) if (fs.existsSync(c)) return c;
  console.error('[drv] ブラウザが見つかりません'); process.exit(2);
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
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// 種まき: 全 dragonfighters.* を消して Lv1・未クリア + 巻物を 2 冊 (合計) 持たせる。
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfInvPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', '[]');
    localStorage.setItem('dragonfighters.xp', '0');
    localStorage.setItem('dragonfighters.scrollStock', JSON.stringify(cfg.scrollStock));
    sessionStorage.setItem('__dfInvPurged', '1');
  } catch (e) {}
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); } catch (e) { console.error('[drv] ポート ' + PORT + ' 不可: ' + e.message); process.exit(2); }
  console.log('[drv] serving ' + ROOT + ' :' + PORT + ' scen=' + SCEN);

  const SEED_SCROLLS = { 'scroll-fireball': 1, 'tome-bless': 1 };   // 合計 2 冊
  const results = [];
  const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log('  ' + (ok ? '✓' : '✗') + ' ' + name + '  -- ' + String(detail).slice(0, 300)); };

  const profile = makeProfile('df_inv_icons_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL, protocolTimeout: 600000,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  let exitCode = 0;
  try {
    const page = await browser.newPage();
    const perrs = [];
    page.on('pageerror', (e) => { perrs.push(String((e && e.message) || e)); console.log('  [pageerror] ' + e.message); });
    await page.setViewport({ width: 1280, height: 860 });
    await page.evaluateOnNewDocument(SEED, { scrollStock: SEED_SCROLLS });

    await page.goto('http://localhost:' + PORT + '/tavern.html?dev=1&recruittalk=0&forcequest=' + encodeURIComponent(SCEN), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);
    const kick = await page.evaluate((scen) => {
      try {
        const sc = scenarios.find(s => s.id === scen);
        if (!sc) return { ok: false, err: 'scenario 不在: ' + scen };
        prepScenario = sc; regeneratePartyMembers(); departToScenario();
        return { ok: true };
      } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    }, SCEN);
    console.log('[drv] 出発: ' + JSON.stringify(kick));
    if (!kick.ok) { check('出発', false, kick.err); throw new Error('depart 失敗'); }

    await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function'", { timeout: 60000 });
    console.log('[drv] index 着地: ' + page.url());

    // 開幕ナレが終わって n0 で動き出すまで待つ (クリックで Begin-gate と語りを送る)
    let stopClicks = false;
    (async () => { while (!stopClicks) { try { await page.mouse.click(6, 6); } catch (e) {} await sleep(700); } })();
    try {
      await page.waitForFunction(() => {
        try {
          return (typeof gameStarted !== 'undefined' && gameStarted === true)
              && (typeof narrationPlaying === 'undefined' || narrationPlaying === false)
              && (typeof narrationAwaitingBegin === 'undefined' || narrationAwaitingBegin === false);
        } catch (e) { return false; }
      }, { timeout: 90000 });
    } catch (e) { console.log('[drv] 開幕待ち timeout (続行)'); }
    stopClicks = true;
    await sleep(800);

    // I キーでインベントリを開く
    await page.keyboard.press('KeyI');
    await sleep(400);
    let shown = await page.evaluate(() => { const el = document.getElementById('inventory'); return el ? getComputedStyle(el).display : null; });
    if (shown !== 'block') { await page.keyboard.press('KeyI'); await sleep(400); shown = await page.evaluate(() => { const el = document.getElementById('inventory'); return el ? getComputedStyle(el).display : null; }); }
    check('インベントリが開く (display:block)', shown === 'block', 'display=' + shown);

    const dom = await page.evaluate(() => {
      const pick = (id) => { const el = document.getElementById(id); return el ? { html: el.innerHTML, text: el.textContent, icons: Array.from(el.querySelectorAll('.invIcon')).map(s => s.textContent) } : null; };
      return { w: pick('invWeapon'), a: pick('invArmor'), c: pick('invCoins'), s: pick('invScrolls') };
    });
    console.log('[drv] DOM: ' + JSON.stringify(dom));

    const EMOJI = /\p{Extended_Pictographic}/u;
    const hasIcon = (row) => row && row.icons.length === 1 && EMOJI.test(row.icons[0]);
    check('武器の行に .invIcon が 1 つ・絵柄あり', hasIcon(dom.w), dom.w && dom.w.icons);
    check('防具の行に .invIcon が 1 つ・絵柄あり', hasIcon(dom.a), dom.a && dom.a.icons);
    check('コインの行に .invIcon (🪙) がある', hasIcon(dom.c) && dom.c.icons[0].indexOf('🪙') >= 0, dom.c && dom.c.icons);
    check('巻物の行に .invIcon (📜) がある', hasIcon(dom.s) && dom.s.icons[0].indexOf('📜') >= 0, dom.s && dom.s.icons);
    // 名前テキストが素のまま (アイコンは別要素。名前が残っているか)
    check('武器名が空でない', dom.w && dom.w.text && dom.w.text.replace(/\s/g, '').length > 1, dom.w && dom.w.text);
    // 種まきした巻物 2 冊が巻物の行に出る
    check('巻物の行に「2 冊」が出る', dom.s && /2\s*冊/.test(dom.s.text), dom.s && dom.s.text);
    check('pageerror 0 件', perrs.length === 0, JSON.stringify(perrs.slice(0, 3)));

    await page.close().catch(() => {});
  } catch (e) {
    console.log('  ⛔ 例外: ' + String((e && e.stack) || e).slice(0, 500));
    check('実行', false, String((e && e.message) || e));
  } finally {
    await browser.close().catch(() => {});
    try { srv.close(); } catch (e) {}
  }
  const passed = results.filter(r => r.ok).length, failed = results.filter(r => !r.ok).length;
  console.log('\n══════════════════════════════════════');
  console.log('  ' + passed + '/' + results.length + ' PASSED   FAILED ' + failed);
  if (failed) results.filter(r => !r.ok).forEach(r => console.log('   ✗ ' + r.name + ' -- ' + String(r.detail).slice(0, 200)));
  console.log('══════════════════════════════════════');
  exitCode = failed ? 1 : 0;
  process.exit(exitCode);
})();
