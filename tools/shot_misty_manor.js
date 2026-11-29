#!/usr/bin/env node
/*
 * shot_misty_manor.js — 霧の湖畔の廃屋敷 (misty-manor) の修正 1〜3 を目視するスクショ採取。
 *   smoke_misty_manor.js の着地手順を流用し、
 *     (1) 受注ダイアログの風景帯 (修正2)   → shot_dialog.png + sceneEl の load 状態
 *     (2) 着地後の C-2 青白い情景ティント + MAP (修正3 + 修正1 のMAP) → shot_scene.png
 *   を保存する。使い方: node tools/shot_misty_manor.js [--port 10941] [--out <dir>]
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const makeProfile = require('./_pptr_profile');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; };
const PORT = parseInt(arg('port', '10941'), 10);
const OUT = arg('out', path.join(os.tmpdir(), 'df_manor_shots'));
fs.mkdirSync(OUT, { recursive: true });

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[shot] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) {
    if (fs.existsSync(c)) return c;
  }
  console.error('[shot] ブラウザが見つかりません'); process.exit(2);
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
function SEED(cfg) {
  try {
    // ⚠ 1 回だけ purge する (departToScenario が書いた sessionStorage.currentScenario を
    //   index 読込時の再 SEED で消さないため)。smoke_misty_manor.js と同じ __dfManorPurged ガード。
    if (sessionStorage.getItem('__dfManorPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfManorPurged', '1');
  } catch (e) {}
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  const srv = await startServer(PORT);
  console.log('[shot] serving ' + ROOT + '  :' + PORT + '  → ' + OUT);
  const profile = makeProfile('df_manorshot_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 20) pageerr.push(e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, { cleared: ['goblin-mine', 'bandits-forest'], xp: 7000 });

  try {
    // ── (1) 受注ダイアログの風景帯 (修正2) ──
    await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=30&dev=1&forcequest=misty-manor&recruittalk=0',
      { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof playQuestAcceptNarration === 'function'", { timeout: 30000 });
    await sleep(400);
    await page.evaluate(() => {
      const sc = scenarios.find(s => s.id === 'misty-manor');
      try { playQuestAcceptNarration(sc); } catch (e) {}
    });
    await sleep(1600);
    const dlg = await page.evaluate(() => {
      const el = document.getElementById('questAcceptScene');
      return el ? { src: el.getAttribute('src'), nw: el.naturalWidth, nh: el.naturalHeight,
                    complete: el.complete, shown: !!document.querySelector('#prologueOverlay.quest-accept') } : null;
    });
    console.log('[shot] dialog scene: ' + JSON.stringify(dlg));
    await page.screenshot({ path: path.join(OUT, 'shot_dialog.png') });

    // ── (2) 着地 → C-2 情景ティント + MAP (修正3 + MAP) ──
    // ダイアログを開いた後の状態では departToScenario が遷移しないので、酒場を素の状態で読み直す。
    await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=30&dev=1&forcequest=misty-manor&recruittalk=0',
      { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);
    await page.evaluate(() => {
      const sc = scenarios.find(s => s.id === 'misty-manor');
      prepScenario = sc; regeneratePartyMembers(); departToScenario();
    });
    await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function' && typeof scenarioId !== 'undefined' && scenarioId === 'misty-manor'", { timeout: 60000 });
    await sleep(5200);   // autoplay で探索 → 探索済みタイルを増やして情景ティントを乗せる
    const sc2 = await page.evaluate(() => {
      const amb = (typeof SCENARIO_AMBIENT !== 'undefined') ? SCENARIO_AMBIENT['misty-manor'] : null;
      let explored = 0; try { for (const r of exploredTiles) if (r) for (const c of r) if (c) explored++; } catch (e) {}
      return { ambient: amb, explored: explored, scen: (typeof scenarioId !== 'undefined' ? scenarioId : null),
               daylight: (typeof __daylight !== 'undefined' ? __daylight : null) };
    });
    console.log('[shot] scene: ' + JSON.stringify(sc2));
    await page.screenshot({ path: path.join(OUT, 'shot_scene.png') });
    await sleep(900);
    await page.screenshot({ path: path.join(OUT, 'shot_scene2.png') });

    // ── (3) ボス「湖底館の亡霊」manorWraith の姿を捕捉 (修正1) ──
    // 決定論に撮るため、主人公の 2 マス東へ manorWraith を dev スポーンして姿を描かせる
    // (馬車 #51 の正典手順 createEnemy→snapEnemyToTile→enemies.push→createEnemyDom を写した)。
    const spawn = await page.evaluate(() => {
      try {
        const htx = Math.floor(playerX / TILE_SIZE), hty = Math.floor(playerY / TILE_SIZE);
        let tx = htx + 2, ty = hty;
        const e = createEnemy('manorWraith', tx, ty);
        e.everSeen = true; e.inactive = false; e.state = 'idle'; e.passiveNpc = true;
        snapEnemyToTile(e, tx, ty);
        enemies.push(e);
        createEnemyDom(enemies.length - 1, e.def, e.type);
        // カメラを主人公へ寄せて確実に画面内へ
        try { if (typeof centerCameraOn === 'function') centerCameraOn(playerX, playerY); } catch (e2) {}
        const spr = ENEMY_TYPES.manorWraith.sprite;
        return { ok: true, tx: tx, ty: ty, type: e.type, name: e.def.name, sprite: spr };
      } catch (e) { return { ok: false, err: String(e) }; }
    });
    console.log('[shot] wraith spawn: ' + JSON.stringify(spawn));
    await sleep(1200);   // スプライトの load + updateEnemyAnim を 1〜数フレーム回す
    await page.screenshot({ path: path.join(OUT, 'shot_wraith.png') });
    await sleep(700);
    await page.screenshot({ path: path.join(OUT, 'shot_wraith2.png') });

    // ── (4) 魔物図鑑の小アイコンに亡霊が出るか (修正1 の「図鑑の小アイコンでも読める」) ──
    const beInfo = await page.evaluate(() => {
      try {
        const recs = (window.DFBestiary && typeof DFBestiary._read === 'function') ? DFBestiary._read() : null;
        const rec = recs ? recs['manorWraith'] : null;
        return { recorded: !!rec, por: rec && rec.por ? { sprite: rec.por.sprite, frameW: rec.por.frameW, sheetW: rec.por.sheetW } : null };
      } catch (e) { return { err: String(e) }; }
    });
    console.log('[shot] bestiary manorWraith: ' + JSON.stringify(beInfo));

    console.log('[shot] pageerror: ' + (pageerr.length ? JSON.stringify(pageerr) : 'none'));
  } catch (e) {
    console.error('[shot] FATAL ' + ((e && e.message) || e));
  } finally {
    await browser.close(); srv.close();
  }
  console.log('[shot] done → ' + OUT);
})();
