#!/usr/bin/env node
/*
 * probe_display_check.js — 表示系の残り③ の実測。
 *   (1) 北端の見切れ: 指定シナリオで主人公を MAP_USED.r0 (北端) へ瞬間移動し、
 *       computeCameraTarget → camTargetY を実測。北端行が画面上端より下に来るか / 上部オーバレイが被るかを測る。
 *   (2) 廃屋敷入口の亡霊: misty-manor の入口 (n0) の enemies 一覧を dump し、
 *       manorWraith (亡霊) が入口に居るかを判定。
 * 使い方: node tools/probe_display_check.js [--port 10955] [--scenario misty-manor] [--out <dir>]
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
const PORT = parseInt(arg('port', '10955'), 10);
const SCEN = arg('scenario', 'misty-manor');
const OUT = arg('out', path.join(os.tmpdir(), 'df_display_probe'));
fs.mkdirSync(OUT, { recursive: true });

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[probe] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) {
    if (fs.existsSync(c)) return c;
  }
  console.error('[probe] ブラウザが見つかりません'); process.exit(2);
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
    if (sessionStorage.getItem('__dfProbePurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfProbePurged', '1');
  } catch (e) {}
}

async function landScenario(page, scen) {
  await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=30&dev=1&forcequest=' + scen + '&recruittalk=0',
    { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
  await sleep(300);
  await page.evaluate((scenId) => {
    const sc = scenarios.find(s => s.id === scenId);
    prepScenario = sc; regeneratePartyMembers(); departToScenario();
  }, scen);
  await page.waitForFunction((scenId) => typeof mapData !== 'undefined' && typeof heroAI === 'function' && typeof scenarioId !== 'undefined' && scenarioId === scenId, { timeout: 60000 }, scen);
  await sleep(1200);
}

function readState() {
  const out = {};
  try {
    out.scenarioId = (typeof scenarioId !== 'undefined') ? scenarioId : null;
    out.TILE = (typeof TILE_SIZE !== 'undefined') ? TILE_SIZE : null;
    out.MAP_W = (typeof MAP_W !== 'undefined') ? MAP_W : null;
    out.MAP_H = (typeof MAP_H !== 'undefined') ? MAP_H : null;
    out.MAP_USED = (typeof MAP_USED !== 'undefined') ? MAP_USED : null;
    out.camZ = (typeof camZ !== 'undefined') ? camZ : null;
    out.UI_MENU_WIDTH = (typeof UI_MENU_WIDTH !== 'undefined') ? UI_MENU_WIDTH : null;
    out.UI_LOG_HEIGHT = (typeof UI_LOG_HEIGHT !== 'undefined') ? UI_LOG_HEIGHT : null;
    out.UI_MINIBAR_H = (typeof UI_MINIBAR_H !== 'undefined') ? UI_MINIBAR_H : null;
    out.innerW = window.innerWidth; out.innerH = window.innerHeight;
    out.currentNodeId = (typeof currentNodeId !== 'undefined') ? currentNodeId : null;
    out.IS_FIELD_THEME = (typeof IS_FIELD_THEME !== 'undefined') ? IS_FIELD_THEME : null;
    out.playerX = (typeof playerX !== 'undefined') ? playerX : null;
    out.playerY = (typeof playerY !== 'undefined') ? playerY : null;
    out.enemies = [];
    if (typeof enemies !== 'undefined' && enemies) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e) continue;
        const dom = document.getElementById('enemy' + i) || (e.dom || null);
        let domVis = null, domRect = null;
        try {
          const el = dom;
          if (el) {
            const cs = getComputedStyle(el);
            domVis = (cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0.01);
            const r = el.getBoundingClientRect();
            domRect = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
          }
        } catch (e2) {}
        out.enemies.push({
          i, type: e.type, name: (e.def && e.def.name) || null,
          tx: (typeof TILE_SIZE !== 'undefined') ? Math.floor((e.x + ((e.def && e.def.displaySize) || 96) / 2) / TILE_SIZE) : null,
          ty: (typeof TILE_SIZE !== 'undefined') ? Math.floor((e.y + ((e.def && e.def.displaySize) || 96) / 2) / TILE_SIZE) : null,
          inactive: !!e.inactive, everSeen: !!e.everSeen, alive: !!e.alive,
          isBoss: !!(e.def && e.def.isBoss), domVisible: domVis, domRect,
        });
      }
    }
    const rectOf = (id) => { const el = document.getElementById(id); if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { present: true, display: cs.display, top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) }; };
    out.phaseIndicator = rectOf('phaseIndicator');
    out.dmNarration = rectOf('dmNarration');
    out.hpMiniBar = rectOf('hpMiniBar');
    out.canvasRect = rectOf('mapCanvas');
  } catch (e) { out.err = String(e); }
  return out;
}

function northProbe() {
  const o = {};
  try {
    const r0 = MAP_USED ? MAP_USED.r0 : 0;
    const c0 = MAP_USED ? MAP_USED.c0 : 0, c1 = MAP_USED ? MAP_USED.c1 : (MAP_W - 1);
    const midC = Math.floor((c0 + c1) / 2);
    let placedTy = r0;
    for (let ty = r0; ty <= r0 + 3; ty++) {
      try { snapPlayerToTile(midC, ty); placedTy = ty; break; } catch (e) {}
    }
    computeCameraTarget();
    camX = camTargetX; camY = camTargetY;
    try { renderMap(); } catch (e) {}
    try { renderLighting(); } catch (e) {}
    o.r0 = r0; o.placedTy = placedTy; o.midC = midC;
    o.camTargetY = camTargetY; o.camY = camY;
    o.topVisibleRow = camTargetY / TILE_SIZE;
    o.northEdgeWorldY = r0 * TILE_SIZE;
    o.northEdgeScreenY = (r0 * TILE_SIZE - camTargetY) * camZ;
    o.playerScreenY = (playerY - camTargetY) * camZ;
  } catch (e) { o.err = String(e); }
  return o;
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  const srv = await startServer(PORT);
  console.log('[probe] serving ' + ROOT + '  :' + PORT + '  → ' + OUT + '  scenario=' + SCEN);
  const profile = makeProfile('df_displayprobe_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });

  for (const vp of [{ label: 'desktop', width: 1280, height: 860 }, { label: 'mobile', width: 390, height: 844 }]) {
    const page = await browser.newPage();
    const pageerr = [];
    page.on('pageerror', (e) => { if (pageerr.length < 20) pageerr.push(e.message); });
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.evaluateOnNewDocument(SEED, { cleared: ['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort'], xp: 20000 });
    try {
      await landScenario(page, SCEN);
      const st = await page.evaluate(readState);
      console.log('\n===== [' + vp.label + '] ' + SCEN + ' landed =====');
      console.log(JSON.stringify(st, null, 1));
      await page.screenshot({ path: path.join(OUT, 'entrance_' + vp.label + '.png') });
      const np = await page.evaluate(northProbe);
      console.log('[north] ' + JSON.stringify(np, null, 1));
      await sleep(250);
      await page.screenshot({ path: path.join(OUT, 'north_' + vp.label + '.png') });
      console.log('[probe] pageerror: ' + (pageerr.length ? JSON.stringify(pageerr) : 'none'));
    } catch (e) {
      console.error('[probe] FATAL (' + vp.label + ') ' + ((e && e.message) || e));
    }
    await page.close();
  }
  await browser.close(); srv.close();
  console.log('\n[probe] done → ' + OUT);
})();
