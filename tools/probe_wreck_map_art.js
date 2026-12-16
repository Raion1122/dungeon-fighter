#!/usr/bin/env node
/*
 * probe_wreck_map_art.js — 近海の難破船 (sea-wreck) の専用「幽霊船」マップが
 * 実機 (実 Chrome) で正しく差し替わったかを確かめる。
 *   - DFMapDef.paintingSrcFor("sea-wreck", n0big/n1big) が新しい room_sea-wreck_*.jpg を指す
 *   - 両ノードの mapDef.themeId === "sea-wreck"
 *   - n0 着地時の roomPaintings が新 src で loaded=true / failed=false (= 404 でない)
 *   - 画像 URL を fetch して 200 を確認
 *   - n0 の実画面スクショを保存 (fog 下の見た目確認用)
 * 使い方: node tools/probe_wreck_map_art.js [--headful] [--port 10763]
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
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfWreckPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
      });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfWreckPurged', '1');
  } catch (e) {}
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[drv] serving ' + ROOT + '  :' + PORT);

  const profile = makeProfile('df_wreckart_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, { cleared: ['goblin-mine', 'bandits-forest', 'lizard-swamp'], xp: 12000 });
  /* ★[2026-12-17 項目1] 難破船は廃坑縮尺の 2 大部屋 (a0big/a1big) が既定になった。この道具は旧 2 枚 (n0big/n1big) を
   *   見るので ?wreckmap=0 を強制して旧の腕で緑のままにする。宿 (tavern) → departToScenario の遷移では URL のスイッチが
   *   index へ渡らないため、document-start で URL に wreckmap=0 を差し込む (index の WRECK_MAP_OFF が location.search を読む前)。 */
  await page.evaluateOnNewDocument(() => {
    try { const u = new URL(location.href); if (!u.searchParams.has('wreckmap')) { u.searchParams.set('wreckmap', '0'); history.replaceState(null, '', u.pathname + u.search + u.hash); } } catch (e) {}
  });

  try {
    await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=30&dev=1&forcequest=sea-wreck&recruittalk=0',
      { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);
    await page.evaluate(() => { const sc = scenarios.find(s => s.id === 'sea-wreck'); prepScenario = sc; regeneratePartyMembers(); departToScenario(); });
    await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function' && typeof DFMapDef !== 'undefined'", { timeout: 60000 });
    await sleep(1800);

    const g = await page.evaluate(() => {
      const out = {};
      out.src0 = DFMapDef.paintingSrcFor('sea-wreck', 'n0big');
      out.src1 = DFMapDef.paintingSrcFor('sea-wreck', 'n1big');
      out.outdoor0 = DFMapDef.paintingOutdoorFor('sea-wreck', 'n0big');
      out.outdoor1 = DFMapDef.paintingOutdoorFor('sea-wreck', 'n1big');
      try {
        out.themeN0 = RUN.byId.n0.mapDef.themeId;
        out.themeN1 = RUN.byId.n1.mapDef.themeId;
        out.paintN0 = RUN.byId.n0.mapDef.rooms[0].painting;
        out.paintN1 = RUN.byId.n1.mapDef.rooms[0].painting;
      } catch (e) { out.runErr = String(e); }
      out.roomPaintings = (typeof roomPaintings !== 'undefined' ? roomPaintings : []).map(p => ({
        src: (p.img && p.img.src) || null, nw: (p.img && p.img.naturalWidth) || 0,
        loaded: p.loaded, failed: p.failed, tw: p.tw, th: p.th }));
      return out;
    });
    console.log('  roomPaintings(n0 着地) = ' + JSON.stringify(g.roomPaintings));
    console.log('  paint n0=' + JSON.stringify(g.paintN0) + ' n1=' + JSON.stringify(g.paintN1));

    check('(1) n0big の src が room_sea-wreck_n0_map.jpg', g.src0 === 'assets/room_sea-wreck_n0_map.jpg', 'src0=' + g.src0);
    check('(2) n1big の src が room_sea-wreck_n1_map.jpg', g.src1 === 'assets/room_sea-wreck_n1_map.jpg', 'src1=' + g.src1);
    check('(3) 両ノードの themeId = sea-wreck', g.themeN0 === 'sea-wreck' && g.themeN1 === 'sea-wreck', 'n0=' + g.themeN0 + ' n1=' + g.themeN1);
    check('(4) painting の theme/key が sea-wreck/n0big・n1big', g.paintN0 && g.paintN0.theme === 'sea-wreck' && g.paintN0.key === 'n0big' && g.paintN1 && g.paintN1.key === 'n1big', 'n0=' + JSON.stringify(g.paintN0) + ' n1=' + JSON.stringify(g.paintN1));
    check('(5) 2 枚とも outdoor=false (屋内・霧を効かせる=従来挙動)', g.outdoor0 === false && g.outdoor1 === false, 'o0=' + g.outdoor0 + ' o1=' + g.outdoor1);
    const rp = (g.roomPaintings || []).find(p => /room_sea-wreck_n0_map\.jpg$/.test(p.src || ''));
    check('(6) n0 着地で新 src が roomPaintings に載り loaded=true / failed=false', !!rp && rp.loaded === true && rp.failed !== true, 'rp=' + JSON.stringify(rp));

    const fetched = await page.evaluate(async () => {
      async function st(u) { try { const r = await fetch(u, { cache: 'no-store' }); return r.status; } catch (e) { return -1; } }
      return { n0: await st('assets/room_sea-wreck_n0_map.jpg'), n1: await st('assets/room_sea-wreck_n1_map.jpg') };
    });
    check('(7) 画像 URL が 200 (404 でない)', fetched.n0 === 200 && fetched.n1 === 200, 'n0=' + fetched.n0 + ' n1=' + fetched.n1);

    const shot = path.join(ROOT, 'tools', '_wreck_n0_ingame.png');
    await page.screenshot({ path: shot });
    console.log('  スクショ: ' + shot);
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
