#!/usr/bin/env node
/*
 * shot_unique_bosses.js — 2026-11-30 Codex 発注3件の取り込み目視。
 *   (A) 賢者ヴェラの立ち絵 … tavern.html?forcequest=arcane-tower の卓に座った
 *       依頼「崩れた魔術師の塔」の .clientArt (assets/client_arcane-tower.png) が
 *       読めているか (naturalWidth>0) を確認し卓をスクショ。
 *   (B) 固有ボス 2 体 … index.html へ着地し arcaneGuardian / raiderCaptain を dev スポーンして
 *       スプライト (assets/*_anim.png) が 404 せず描けているかを確認しスクショ + 図鑑記録を読む。
 *   使い方: node tools/shot_unique_bosses.js [--port 10942] [--out <dir>]
 *   exit 0=撮れた / 2=puppeteer/Chrome 無し・致命
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; };
const PORT = parseInt(arg('port', '10942'), 10);
const OUT = arg('out', path.join(os.tmpdir(), 'df_unique_boss_shots'));
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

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
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) if (fs.existsSync(c)) return c;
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
        const fp = path.join(ROOT, u.replace(/^\/+/, ''));
        res.setHeader('Cache-Control', 'no-store');
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end('404'); return; }
        res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.statusCode = 500; res.end('500'); }
    });
    srv.on('error', reject);
    srv.listen(port, '127.0.0.1', () => resolve(srv));
  });
}

(async () => {
  const puppeteer = loadPuppeteer();
  const srv = await startServer(PORT);
  const base = 'http://127.0.0.1:' + PORT + '/';
  console.log('[shot] serving ' + ROOT + '  :' + PORT + '  → ' + OUT);
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => { if (errs.length < 20) errs.push(String((e && e.message) || e).slice(0, 180)); });
    await page.setViewport({ width: 1440, height: 900 });

    // 種まき: 本筋4つクリア済 (arcane-tower は orc-fort クリア後に解放)
    await page.goto(base + '__nope.html', { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
    await page.evaluate(() => {
      try { localStorage.clear(); sessionStorage.clear();
        localStorage.setItem('dragonfighters.prologueSeen', '1');
        localStorage.setItem('dragonfighters.cleared', JSON.stringify(['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort']));
        localStorage.setItem('dragonfighters.xp', '10000');
      } catch (e) {}
    });

    // ───────── (A) 賢者ヴェラの立ち絵 (依頼ダイアログ #questAcceptPortrait) ─────────
    // テストプレイ指摘の不具合サイト = playQuestAcceptNarration が CLIENT_ART[sc.id] から組む肖像。
    await page.goto(base + 'tavern.html?dev=1&forcequest=arcane-tower&recruittalk=0', { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof playQuestAcceptNarration === 'function'", { timeout: 30000 }).catch(() => {});
    await sleep(400);
    await page.evaluate(() => {
      const sc = scenarios.find(s => s.id === 'arcane-tower');
      try { if (sc) playQuestAcceptNarration(sc); } catch (e) {}
    });
    await sleep(1600);
    const vera = await page.evaluate(() => {
      const el = document.getElementById('questAcceptPortrait');
      const inArt = (typeof CLIENT_ART !== 'undefined') ? CLIENT_ART['arcane-tower'] : undefined;
      return { exists: !!el,
               src: el ? el.getAttribute('src') : null,
               naturalWidth: el ? el.naturalWidth : 0,
               complete: el ? el.complete : null,
               hidden: el ? el.classList.contains('hidden') : null,
               dialogShown: !!document.querySelector('#prologueOverlay.quest-accept'),
               CLIENT_ART_arcane: inArt };
    });
    console.log('[A] vera questAcceptPortrait: ' + JSON.stringify(vera));
    await page.screenshot({ path: path.join(OUT, 'A_vera_dialog.png') });

    // ───────── (B) 固有ボス 2 体 ─────────
    // まず各スプライトの素の読込可否 (404 判定) を Image() で確認
    const spriteLoad = await page.evaluate(async () => {
      function probe(src) {
        return new Promise((res) => {
          const im = new Image();
          im.onload = () => res({ src, nw: im.naturalWidth, nh: im.naturalHeight, ok: im.naturalWidth > 0 });
          im.onerror = () => res({ src, nw: 0, nh: 0, ok: false });
          im.src = src;
        });
      }
      return { guardian: await probe('assets/arcaneGuardian_anim.png?v=1'),
               captain:  await probe('assets/raiderCaptain_anim.png?v=1') };
    });
    console.log('[B] sprite load: ' + JSON.stringify(spriteLoad));

    // index へ着地して実際にスポーン → 描画 + 図鑑
    for (const boss of [{ key: 'arcaneGuardian', quest: 'arcane-tower' }, { key: 'raiderCaptain', quest: 'raider-camp' }]) {
      await page.goto(base + 'index.html?dev=1&autoplay=0&forcequest=' + boss.quest, { waitUntil: 'load', timeout: 60000 });
      await page.waitForFunction("typeof ENEMY_TYPES !== 'undefined' && typeof mapData !== 'undefined' && typeof createEnemy === 'function' && typeof playerX !== 'undefined'", { timeout: 60000 }).catch(() => {});
      await sleep(800);
      const sp = await page.evaluate((key) => {
        try {
          const htx = Math.floor(playerX / TILE_SIZE), hty = Math.floor(playerY / TILE_SIZE);
          const tx = htx + 2, ty = hty;
          const e = createEnemy(key, tx, ty);
          e.everSeen = true; e.inactive = false; e.state = 'idle'; e.passiveNpc = true;
          snapEnemyToTile(e, tx, ty); enemies.push(e); createEnemyDom(enemies.length - 1, e.def, e.type);
          try { if (typeof centerCameraOn === 'function') centerCameraOn(playerX, playerY); } catch (e2) {}
          return { ok: true, name: e.def.name, sprite: ENEMY_TYPES[key].sprite, displaySize: ENEMY_TYPES[key].displaySize };
        } catch (e) { return { ok: false, err: String(e) }; }
      }, boss.key).catch((e) => ({ ok: false, err: String(e) }));
      await sleep(1300);
      await page.screenshot({ path: path.join(OUT, 'B_' + boss.key + '.png') });
      const be = await page.evaluate((key) => {
        try {
          const recs = (window.DFBestiary && typeof DFBestiary._read === 'function') ? DFBestiary._read() : null;
          const rec = recs ? recs[key] : null;
          return { recorded: !!rec, por: rec && rec.por ? { sprite: rec.por.sprite, sheetW: rec.por.sheetW } : null };
        } catch (e) { return { err: String(e) }; }
      }, boss.key);
      console.log('[B] ' + boss.key + ' spawn: ' + JSON.stringify(sp) + '  bestiary: ' + JSON.stringify(be));
    }

    console.log('[shot] pageerror: ' + (errs.length ? JSON.stringify(errs) : 'none'));
  } catch (e) {
    console.error('[shot] FATAL ' + ((e && e.message) || e));
  } finally {
    try { await browser.close(); } catch (e) {}
    try { srv.close(); } catch (e) {}
  }
  console.log('[shot] done → ' + OUT);
})();
