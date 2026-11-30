/* probe_dragonlair_portrait.js — 参考所見: 竜の巣の依頼ダイアログで「謎の語り部」の
   小さい肖像枠が空の四角になる件を実機で特定する。dragon-lair を解放し、
   (1) 卓カード (2) 依頼カード #dialog (3) 受注ナレ overlay の各 portrait 要素の
   src / 表示状態 / 実読込を読み出し、スクリーンショットを残す。*/
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = 10976;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.jpg': 'image/jpeg' };
function startServer(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        res.on('error', () => {});
        let rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
        if (rel === '') rel = 'tavern.html';
        res.setHeader('Cache-Control', 'no-store');
        const fp = path.join(ROOT, rel);
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end('404'); return; }
        res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        fs.createReadStream(fp).pipe(res);
      } catch (e) { try { res.statusCode = 500; res.end('500'); } catch (e2) {} }
    });
    srv.on('error', reject);
    srv.listen(port, '127.0.0.1', () => resolve(srv));
  });
}
function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[env] puppeteer-core 無し'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) if (fs.existsSync(c)) return c;
  console.error('[env] Chrome/Edge 無し'); process.exit(2);
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const BASE = 'http://127.0.0.1:' + PORT + '/';

(async () => {
  const puppeteer = loadPuppeteer();
  const exe = findBrowser();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ headless: true, executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    try {
      localStorage.setItem('dragonfighters.cleared', JSON.stringify(['goblin-mine','bandits-forest','lizard-swamp','orc-fort','undead-temple']));
      localStorage.setItem('dragonfighters.xp', '45000');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.prepOnboardingSeen', '1');
    } catch (e) {}
  });
  await page.goto(BASE + 'tavern.html?tavernmap=0&prepskip=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(800);

  // 1) 卓カード: dragon-lair の table.innerHTML と clientArt を読む
  const cardInfo = await page.evaluate(() => {
    const out = { tables: [] };
    document.querySelectorAll('#tableArea .table').forEach((t) => {
      const img = t.querySelector('img.clientArt');
      const npc = t.querySelector('.npc');
      out.tables.push({
        placeText: (t.querySelector('.place') || {}).textContent || '',
        hasImg: !!img, imgSrc: img ? img.getAttribute('src') : null,
        imgComplete: img ? (img.complete && img.naturalWidth > 0) : null,
        hasNpcDoll: !!npc, npcClass: npc ? npc.className : null,
      });
    });
    return out;
  });
  console.log('=== 卓カード (tavernmap=0) ===');
  cardInfo.tables.forEach((t, i) => console.log(`  [${i}] "${t.placeText}" img=${t.hasImg} src=${t.imgSrc} ok=${t.imgComplete} npcDoll=${t.hasNpcDoll} (${t.npcClass})`));
  await page.screenshot({ path: path.join(os.tmpdir(), 'dl_tables.png') });

  // 2) 依頼カード #dialog を dragon-lair で開く
  const dlgInfo = await page.evaluate(() => {
    const sc = (typeof scenarios !== 'undefined') ? scenarios.find(s => s.id === 'dragon-lair') : null;
    if (!sc) return { err: 'no dragon-lair scenario' };
    openDialog(sc, true);
    const dlg = document.getElementById('dialog');
    const imgs = Array.from(dlg.querySelectorAll('img')).map(im => ({ src: im.getAttribute('src'), ok: im.complete && im.naturalWidth > 0, cls: im.className }));
    return {
      name: (dlg.querySelector('.clientName') || {}).textContent,
      role: (dlg.querySelector('.clientRole') || {}).textContent,
      imgs,
      dollCount: dlg.querySelectorAll('.npc').length,
    };
  });
  console.log('\n=== 依頼カード #dialog (dragon-lair) ===');
  console.log('  name=' + dlgInfo.name + ' role=' + dlgInfo.role + ' imgs=' + JSON.stringify(dlgInfo.imgs) + ' dolls=' + dlgInfo.dollCount);
  await page.screenshot({ path: path.join(os.tmpdir(), 'dl_dialog.png') });

  // 3) 受注ナレ overlay を dragon-lair で開く (playQuestAcceptNarration を直接呼び、400ms 後に測る)
  const narrInfo = await page.evaluate(async () => {
    const sc = scenarios.find(s => s.id === 'dragon-lair');
    try { playQuestAcceptNarration(sc); } catch (e) { return { err: String(e) }; }
    await new Promise(r => setTimeout(r, 500));
    const ov = document.getElementById('prologueOverlay');
    const scene = document.getElementById('questAcceptScene');
    const port = document.getElementById('questAcceptPortrait');
    const rd = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
    return {
      overlayClass: ov ? ov.className : null,
      header: (ov && ov.querySelector('.dmHeader')) ? ov.querySelector('.dmHeader').textContent : null,
      scene: { src: scene ? scene.getAttribute('src') : null, ok: scene ? (scene.complete && scene.naturalWidth > 0) : null, hidden: scene ? scene.classList.contains('hidden') : null, rect: rd(scene) },
      portrait: { src: port ? port.getAttribute('src') : null, ok: port ? (port.complete && port.naturalWidth > 0) : null, hidden: port ? port.classList.contains('hidden') : null, rect: rd(port) },
    };
  });
  console.log('\n=== 受注ナレ overlay (dragon-lair) ===');
  console.log('  overlayClass=' + narrInfo.overlayClass);
  console.log('  header=' + narrInfo.header);
  console.log('  scene   =' + JSON.stringify(narrInfo.scene));
  console.log('  portrait=' + JSON.stringify(narrInfo.portrait));
  await page.screenshot({ path: path.join(os.tmpdir(), 'dl_narration.png') });

  console.log('\npageErrs:', errs.length ? errs : '(none)');
  console.log('shots: dl_tables.png / dl_dialog.png / dl_narration.png in', os.tmpdir());
  await browser.close();
  srv.close();
})();
