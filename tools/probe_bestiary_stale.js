/* probe_bestiary_stale.js — 魔物図鑑の「空四角」を stale por で再現し、自己修復 (index.html 読込時の
   por 再焼き) が効くか確かめる。
   シナリオ:
     A) 現行 por (対照・描ける想定)
     B) sheetW/sheetH 欠落 (古い記録 = d.sheetW が無かった頃)
     C) 旧パス (存在するが別物 / 旧 ?v)
     D) por そのものが欠落 (null) → 🐾 が出る想定
   手順: localStorage に stale 記録を仕込む → index.html を一度読む (自己修復が走る) → tavern.html で
         図鑑を開き、各行の背景 url・サイズ・実読込を読み出す。*/
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = 10972;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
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

// 4 つの stale シナリオ。name は index 側 ENEMY_TYPES の実在キーに合わせる。
const STALE = {
  gargoyle:      { name: 'ガーゴイル(現行)', flavor: 'x', seen: 3, slain: 2, lore: false,
                   por: { sprite: 'assets/gargoyle_anim.png?v=1', frameW: 96, frameH: 96, cols: 6, rowOffset: 0, sheetW: 576, sheetH: 480 } },
  skeleton:      { name: 'スケルトン(sheet欠落)', flavor: 'x', seen: 2, slain: 1, lore: false,
                   por: { sprite: 'assets/skeleton_anim.png?v=2', frameW: 96, frameH: 96, cols: 6, rowOffset: 0, sheetW: 0, sheetH: 0 } },
  animatedArmor: { name: '動く鎧(旧パス)', flavor: 'x', seen: 2, slain: 1, lore: false,
                   por: { sprite: 'assets/animatedArmor_anim.png', frameW: 96, frameH: 96, cols: 6, rowOffset: 0, sheetW: 576, sheetH: 480 } },
  sahuagin:      { name: 'サハギン(旧lizard流用)', flavor: 'x', seen: 1, slain: 0, lore: false,
                   por: { sprite: 'assets/lizardWarrior_anim.png', frameW: 256, frameH: 256, cols: 6, rowOffset: 0, sheetW: 1536, sheetH: 1024 } },
};

(async () => {
  const refreshFirst = process.argv.includes('--refresh');   // index.html を先に読んで自己修復を走らせる
  const puppeteer = loadPuppeteer();
  const exe = findBrowser();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ headless: true, executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const BASE = 'http://127.0.0.1:' + PORT + '/';
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument((stale) => {
    try { localStorage.setItem('dragonfighters.bestiary', JSON.stringify(stale)); } catch (e) {}
  }, STALE);

  if (refreshFirst) {
    // index.html を一度読んで self-heal (por 再焼き) を走らせる
    await page.goto(BASE + 'index.html?graph=0&autoplay=0', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await sleep(1200);
  }

  await page.goto(BASE + 'tavern.html?tavernmap=0', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(700);
  const r = await page.evaluate(async () => {
    const out = {};
    try { window.__bestiary.open(); } catch (e) { out.openErr = String(e); }
    await new Promise(r => setTimeout(r, 900));   // onload 焼き直しを待つ
    const rows = Array.from(document.querySelectorAll('#bestiaryBody .bzRow'));
    out.rows = [];
    for (const row of rows) {
      const name = (row.querySelector('.bzName') || {}).textContent || '';
      const p = row.querySelector('.bzPortrait');
      const pic = row.querySelector('.bzPic');
      let url = '', size = '', pos = '';
      if (p) { const cs = getComputedStyle(p); size = cs.backgroundSize; pos = cs.backgroundPosition;
        const mm = /url\(["']?([^"')]+)["']?\)/.exec(cs.backgroundImage); url = mm ? mm[1] : ''; }
      // 実読込チェック
      let load = { ok: false, w: 0, h: 0 };
      if (url) load = await new Promise(resolve => { const im = new Image();
        im.onload = () => resolve({ ok: im.naturalWidth > 0, w: im.naturalWidth, h: im.naturalHeight });
        im.onerror = () => resolve({ ok: false, w: 0, h: 0 }); im.src = url; });
      out.rows.push({ name, pic: pic ? pic.textContent.trim() : '(none)', url: url.replace(/^https?:\/\/[^/]+/, ''), size, pos, load });
    }
    // 生の localStorage por も読み出す (self-heal の確認用)
    try { out.stored = JSON.parse(localStorage.getItem('dragonfighters.bestiary') || '{}'); } catch (e) { out.stored = {}; }
    return out;
  });
  console.log('mode:', refreshFirst ? 'REFRESH(index先読み)' : 'RAW(stale生)');
  console.log('pageErrs:', errs.length ? errs : '(none)');
  // PASS 条件: 全行で (1) スプライトが読め、(2) 背景が 1 コマ幅へ潰れていない (= size が "56px 56px" でない)。
  //   潰れ = 空四角の正体。onload 焼き直しが効けば cols×56 幅 (6 列なら 336px) に広がる。
  let pass = 0, fail = 0;
  for (const row of r.rows) {
    const collapsed = /^56px\s+56px$/.test((row.size || '').trim());
    const ok = row.load.ok && !collapsed;
    console.log(`  ${ok ? 'PASS' : 'FAIL'} ${row.name} | pic="${row.pic}" | load=${row.load.ok}(${row.load.w}x${row.load.h}) | size=${row.size} pos=${row.pos}`);
    console.log(`      url=${row.url}`);
    ok ? pass++ : fail++;
  }
  console.log(`RESULT: ${pass} PASS / ${fail} FAIL`);
  console.log('stored por:');
  for (const k of Object.keys(r.stored || {})) console.log('   ', k, JSON.stringify((r.stored[k] || {}).por));
  const shot = path.join(os.tmpdir(), 'bestiary_stale_' + (refreshFirst ? 'refresh' : 'raw') + '.png');
  try { await page.screenshot({ path: shot }); console.log('shot:', shot); } catch (e) {}
  await browser.close();
  srv.close();
})();
