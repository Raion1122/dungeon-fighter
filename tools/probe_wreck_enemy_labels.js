#!/usr/bin/env node
/*
 * probe_wreck_enemy_labels.js — 近海の難破船 (sea-wreck) の「敵情報」表示の実機確認。
 * サハギン専用グラフィック差し替え (6a1d9b9) 後、依頼ダイアログと出発準備の敵情報が
 * 旧「リザードマン戦士／リザードマン族長」のままだった不整合の修正検証。
 *   - 依頼ダイアログ (#metaEnemies) と出発準備 (#prepEnemyInfo) / マッチング画面 (#pmEnemyInfo) が
 *     実スポーン (サハギン / Giant Frog / サハギンの長) と一致すること。
 *   - どの表示にも「リザードマン」が残っていないこと (負のコントロール)。
 *   - Giant Frog は実際に出現する (buildSeaWreckRun の n0/n1 に plagueFrog あり) ので表示に残すこと。
 * 使い方: node tools/probe_wreck_enemy_labels.js [--headful] [--port 10763]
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
function arg(name, def) { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; }
const HEADFUL = has('headful');
const PORT = parseInt(arg('port', '10763'), 10);

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[drv] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) {
    if (fs.existsSync(c)) return c;
  }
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
const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? '  PASS' : '  FAIL') + ' ' + name + (detail ? '  — ' + detail : ''));
}

/* lizard-swamp クリア済みのセーブ (= sea-wreck 解放済み)。 */
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfWreckLblPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
      });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfWreckLblPurged', '1');
  } catch (e) {}
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[drv] serving ' + ROOT + '  :' + PORT);

  const profile = makeProfile('df_wrecklbl_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  const seed = { cleared: ['goblin-mine', 'bandits-forest', 'lizard-swamp'], xp: 12000 };
  await page.evaluateOnNewDocument(SEED, seed);

  try {
    /* ?pmsetup を既定のまま (下ごしらえ帯あり)、recruittalk=0 で素直に。autoplay は付けない */
    const TAVURL = '?dev=1&forcequest=sea-wreck&recruittalk=0';
    await page.goto('http://localhost:' + PORT + '/tavern.html' + TAVURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof openDialog === 'function' && typeof scenarioEnemyInfoText === 'function' && typeof openPrep === 'function'", { timeout: 30000 });
    await sleep(300);

    // 1) scenarioEnemyInfoText (準備画面 / マッチング画面が共有する唯一の正)
    const info = await page.evaluate(() => {
      const sc = scenarios.find(s => s.id === 'sea-wreck');
      return { text: scenarioEnemyInfoText(sc), raw: (sc.enemies || []).map(e => e.name) };
    });
    check('(1) scenarioEnemyInfoText にサハギン', info.text.indexOf('サハギン') >= 0, 'text=' + info.text);
    check('(2) scenarioEnemyInfoText にボス【サハギンの長】', info.text.indexOf('【サハギンの長】') >= 0, 'text=' + info.text);
    check('(3) scenarioEnemyInfoText に Giant Frog (実スポーンに居るので残す)', info.text.indexOf('Giant Frog') >= 0, 'text=' + info.text);
    check('(4) scenarioEnemyInfoText にリザードマンが残っていない', info.text.indexOf('リザードマン') < 0, 'text=' + info.text);

    // 2) 依頼ダイアログ #metaEnemies (openDialog が sc.enemies を描く)
    const dlg = await page.evaluate(() => {
      const sc = scenarios.find(s => s.id === 'sea-wreck');
      openDialog(sc, true);
      const box = document.getElementById('metaEnemies');
      const tags = Array.from(box.querySelectorAll('.tag')).map(t => ({ name: t.textContent, boss: t.classList.contains('boss') }));
      return { text: box.textContent, tags: tags };
    });
    const bossTag = dlg.tags.find(t => t.boss);
    check('(5) 依頼ダイアログにサハギン', dlg.text.indexOf('サハギン') >= 0, 'text=' + dlg.text);
    check('(6) 依頼ダイアログのボスタグ = サハギンの長', !!bossTag && bossTag.name === 'サハギンの長', 'boss=' + JSON.stringify(bossTag));
    check('(7) 依頼ダイアログに Giant Frog', dlg.text.indexOf('Giant Frog') >= 0, 'text=' + dlg.text);
    check('(8) 依頼ダイアログにリザードマンが残っていない', dlg.text.indexOf('リザードマン') < 0, 'text=' + dlg.text);

    // 3) 出発準備 #prepEnemyInfo
    const prep = await page.evaluate(async () => {
      const sc = scenarios.find(s => s.id === 'sea-wreck');
      try { openPrep(sc); } catch (e) {}
      await new Promise(r => setTimeout(r, 250));
      const el = document.getElementById('prepEnemyInfo');
      const pm = document.getElementById('pmEnemyInfo');
      return { prepText: el ? el.textContent : '(none)', pmText: pm ? pm.textContent : '(none)' };
    });
    check('(9) 出発準備 #prepEnemyInfo にサハギン / サハギンの長', prep.prepText.indexOf('サハギン') >= 0 && prep.prepText.indexOf('サハギンの長') >= 0, 'prep=' + prep.prepText);
    check('(10) 出発準備 #prepEnemyInfo に Giant Frog', prep.prepText.indexOf('Giant Frog') >= 0, 'prep=' + prep.prepText);
    check('(11) 出発準備 #prepEnemyInfo にリザードマンが残っていない', prep.prepText.indexOf('リザードマン') < 0, 'prep=' + prep.prepText);

    check('(Z) pageerror 0', pageerr.length === 0, pageerr.length ? JSON.stringify(pageerr) : 'none');
  } catch (e) {
    check('(FATAL) 例外なく通し', false, String((e && e.message) || e));
  } finally {
    await browser.close(); srv.close();
  }

  const pass = results.filter(r => r.ok).length, total = results.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)));
  process.exit(pass === total ? 0 : 1);
})();
