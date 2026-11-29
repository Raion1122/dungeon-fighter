/* probe_bestiary_gargoyle.js — 魔物図鑑のガーゴイルのアイコンが空四角になる件の実機再現。
   tavern.html を実 Chrome で開き、ガーゴイルの遭遇記録を localStorage に仕込んで図鑑を開き、
   描かれたアイコンのスプライトが実際に読めているか (naturalWidth) と背景幾何を読み出す。 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const I = 'tavern.html';
const PORT = 10971;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
function startServer(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        res.on('error', () => {});
        let rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
        if (rel === '') rel = I;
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

// 実ゲームで index.html の bestiaryPortraitOf(gargoyle def) が焼く por と同じ内容。
const GARG_POR = { sprite: 'assets/gargoyle_anim.png?v=1', frameW: 96, frameH: 96, cols: 6, rowOffset: 0, sheetW: 576, sheetH: 480 };

(async () => {
  const puppeteer = loadPuppeteer();
  const exe = findBrowser();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ headless: true, executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const BASE = 'http://127.0.0.1:' + PORT + '/';
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument((por) => {
    try {
      localStorage.setItem('dragonfighters.bestiary', JSON.stringify({
        gargoyle: { name: 'ガーゴイル', flavor: '砦の軒に潜む石の翼獣', por: por, seen: 3, slain: 2, lore: false },
        animatedArmor: { name: '動く鎧', flavor: '古い甲冑が独りでに動く',
          por: { sprite: 'assets/animatedArmor_anim.png', frameW: 96, frameH: 96, cols: 6, rowOffset: 0, sheetW: 576, sheetH: 480 },
          seen: 2, slain: 1, lore: false },
      }));
    } catch (e) {}
  }, GARG_POR);
  await page.goto(BASE + I + '?tavernmap=0', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(600);
  const r = await page.evaluate(async () => {
    const out = { ok: false };
    try { window.__bestiary.open(); } catch (e) { out.openErr = String(e); }
    await new Promise(r => setTimeout(r, 300));
    const rows = Array.from(document.querySelectorAll('#bestiaryBody .bzRow'));
    out.rows = rows.map(row => {
      const name = (row.querySelector('.bzName') || {}).textContent || '';
      const p = row.querySelector('.bzPortrait');
      const pic = row.querySelector('.bzPic');
      let bg = '', url = '';
      if (p) {
        const cs = getComputedStyle(p);
        bg = cs.backgroundImage;
        const mm = /url\(["']?([^"')]+)["']?\)/.exec(bg);
        url = mm ? mm[1] : '';
      }
      return { name, hasPortrait: !!p, picText: pic ? pic.textContent.trim() : '(none)', bg: bg.slice(0, 80), url };
    });
    // 各アイコンのスプライトが実際に読めるか単体で確かめる
    out.probe = [];
    for (const row of out.rows) {
      if (!row.url) { out.probe.push({ name: row.name, url: '', ok: false }); continue; }
      const res = await new Promise(resolve => {
        const im = new Image();
        im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight, ok: im.naturalWidth > 0 });
        im.onerror = () => resolve({ w: 0, h: 0, ok: false });
        im.src = row.url;
      });
      out.probe.push({ name: row.name, url: row.url, ok: res.ok, w: res.w, h: res.h });
    }
    out.ok = true;
    return out;
  });
  console.log('pageErrs:', errs.length ? errs : '(none)');
  console.log(JSON.stringify(r, null, 2));
  try { await page.screenshot({ path: path.join(os.tmpdir(), 'bestiary_garg.png') }); console.log('shot: ' + path.join(os.tmpdir(), 'bestiary_garg.png')); } catch (e) {}
  await browser.close();
  srv.close();
})();
