/* verify_bestiary_preload.js — 項目5 第3報: 魔物図鑑を初めて開くときの「空の四角 ~5 秒」の
   対策 (initBestiaryEntry の preloadBestiarySprites) が効いているかを実機で確かめる。
   検証の骨子:
     (A) 記録済み敵の姿スプライトが、図鑑を**開かずとも** tavern 読み込み直後に裏で
         リクエストされる (= キャッシュが温まる → 初回オープンが即描ける)。
     (B) 負のコントロール: ?bestiary=0 では図鑑導線ごと remove され、先読みは**走らない**
         (姿スプライトがリクエストされない)。
   ⚠ 姿シートは tavern の他の用途では読まれない (酒場は敵を描かない) ので、リクエストに
      現れたら原因は preload だけ = 誤検出なし。*/
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = 10978;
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

// 記録済み敵 3 種 (実在する姿シートを使う)。
const SPRITES = ['assets/gargoyle_anim.png', 'assets/skeleton_anim.png', 'assets/animatedArmor_anim.png'];
const SEED = {
  gargoyle:      { name: 'ガーゴイル', flavor: 'x', seen: 3, slain: 2, lore: false,
                   por: { sprite: SPRITES[0], frameW: 96, frameH: 96, cols: 6, rowOffset: 0, sheetW: 576, sheetH: 480 } },
  skeleton:      { name: 'スケルトン', flavor: 'x', seen: 2, slain: 1, lore: false,
                   por: { sprite: SPRITES[1], frameW: 96, frameH: 96, cols: 6, rowOffset: 0, sheetW: 576, sheetH: 480 } },
  animatedArmor: { name: '動く鎧', flavor: 'x', seen: 2, slain: 1, lore: false,
                   por: { sprite: SPRITES[2], frameW: 96, frameH: 96, cols: 6, rowOffset: 0, sheetW: 576, sheetH: 480 } },
};

async function loadAndRecord(browser, qs) {
  const page = await browser.newPage();
  const requested = new Set();
  const errs = [];
  page.on('request', (req) => { try { requested.add(req.url().replace(/^https?:\/\/[^/]+\//, '').split('?')[0]); } catch (e) {} });
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument((seed) => {
    try { localStorage.setItem('dragonfighters.bestiary', JSON.stringify(seed)); } catch (e) {}
  }, SEED);
  await page.goto(BASE + 'tavern.html' + (qs ? ('?' + qs) : ''), { waitUntil: 'domcontentloaded', timeout: 30000 });
  // 図鑑は**開かない**。idle 先読みが走る猶予だけ待つ。
  await sleep(2200);
  const btnGone = await page.evaluate(() => !document.getElementById('bestiaryShelf'));
  await page.close();
  return { requested, errs, btnGone };
}

(async () => {
  const puppeteer = loadPuppeteer();
  const exe = findBrowser();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ headless: true, executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  let pass = 0, fail = 0;
  const ok = (cond, label) => { cond ? pass++ : fail++; console.log(`  ${cond ? 'PASS' : 'FAIL'} ${label}`); };

  // (A) 既定 (bestiary ON): 図鑑を開かずとも 3 種の姿スプライトが先読みされる
  console.log('=== (A) 既定: 図鑑を開かずに姿スプライトが先読みされる ===');
  const a = await loadAndRecord(browser, '');
  for (const s of SPRITES) ok(a.requested.has(s), `先読みされた: ${s}`);
  ok(!a.btnGone, '図鑑導線 #bestiaryShelf が存在する');
  ok(a.errs.length === 0, 'pageerror なし' + (a.errs.length ? ' → ' + a.errs.join(' | ') : ''));

  // (B) 負のコントロール (?bestiary=0): 図鑑ごと無効 = 先読みは走らない
  console.log('=== (B) ?bestiary=0: 図鑑無効なら先読みも走らない ===');
  const b = await loadAndRecord(browser, 'bestiary=0');
  for (const s of SPRITES) ok(!b.requested.has(s), `先読みされない: ${s}`);
  ok(b.btnGone, '図鑑導線 #bestiaryShelf は remove 済み');

  console.log(`\nRESULT(bestiary preload): ${pass} PASS / ${fail} FAIL`);
  await browser.close();
  srv.close();
  process.exit(fail ? 1 : 0);
})();
