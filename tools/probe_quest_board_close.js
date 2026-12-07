/* probe_quest_board_close.js — テストプレイ修正の実機確認 (項目1 + 項目3)。
   ① 依頼掲示板:「依頼を引く」→ 盤面が開く → ✕閉じる で畳める / もう一度開いて Esc でも畳める。
   ② 店 (dev モード): gated の元素剣 (フレームタング等) と巻物が 1G でなく rarity 準拠の正価で並ぶ。 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const I = 'tavern.html';
const PORT = 10972;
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
let pass = 0, fail = 0;
function check(name, ok, detail) { (ok ? pass++ : fail++); console.log((ok ? '  OK  ' : '  NG  ') + name + (detail ? '  -- ' + detail : '')); }

(async () => {
  const puppeteer = loadPuppeteer();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ headless: true, executablePath: findBrowser(), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const BASE = 'http://127.0.0.1:' + PORT + '/';
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await page.setViewport({ width: 1280, height: 900 });
  // ?dev=1 を焼いて gated / 開発棚が店に出る状態にする。?tavernmap=0 で 1 枚絵にして掲示板を素直に触る。
  // ★[2026-12-07 取り直し] 掲示板 (#questBoard /「依頼を引く」btnDrawQuest) は 0077992 (開発会議 2026-11-30 掲示板撤去) で
  //   既定では setupQuestBoard() が DOM ごと remove する (受注は卓の札 + ワールドマップへ一本化)。本 probe は項目1 =
  //   その掲示板の開閉を確かめるものなので、本体に用意された撤退スイッチ ?questboard=1 (dev/切り戻し用・tavern.html:3396) で
  //   旧掲示板を復活させた腕で開く。これが無いと btnDrawQuest が null で即落ちていた (= 役目が消えたのではなく腕の付け替え)。
  await page.goto(BASE + I + '?dev=1&tavernmap=0&questboard=1', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(700);

  // ── 項目1: 掲示板の開閉 ──
  const q = await page.evaluate(async () => {
    const vis = (id) => { const el = document.getElementById(id); return !!el && el.style.display !== 'none' && getComputedStyle(el).display !== 'none'; };
    const out = {};
    document.getElementById('btnDrawQuest').click();
    await new Promise(r => setTimeout(r, 120));
    out.afterDraw = { body: vis('questBoardBody'), actions: vis('questBoardActions'), hasClose: !!document.getElementById('btnQuestClose') };
    document.getElementById('btnQuestClose').click();
    await new Promise(r => setTimeout(r, 120));
    out.afterClose = { body: vis('questBoardBody'), actions: vis('questBoardActions') };
    // 再度開いて Esc
    document.getElementById('btnDrawQuest').click();
    await new Promise(r => setTimeout(r, 120));
    out.afterReopen = { actions: vis('questBoardActions') };
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await new Promise(r => setTimeout(r, 120));
    out.afterEsc = { actions: vis('questBoardActions') };
    return out;
  });
  check('(1) 掲示板に✕閉じるボタンがある', q.afterDraw.hasClose, JSON.stringify(q.afterDraw));
  check('(1) 「依頼を引く」で盤面が開く', q.afterDraw.body && q.afterDraw.actions);
  check('(1) ✕閉じるで盤面が畳まれる', !q.afterClose.body && !q.afterClose.actions, JSON.stringify(q.afterClose));
  check('(1) Esc でも盤面が畳まれる', q.afterReopen.actions && !q.afterEsc.actions, JSON.stringify({ reopen: q.afterReopen, esc: q.afterEsc }));

  // ── 項目3: 店の gated / 巻物の価格 ──
  const s = await page.evaluate(() => {
    const out = { rows: [] };
    try { __equipTV.openShop(); } catch (e) { out.err = String(e); }
    const names = ['フレームタング', 'フロストブランド', 'サンブレード'];
    document.querySelectorAll('.shopItem').forEach(row => {
      const nm = (row.querySelector('.shopName') || {}).textContent || '';
      const btn = (row.querySelector('button.shopBtn') || {}).textContent || '';
      if (names.indexOf(nm) >= 0) out.rows.push({ name: nm, btn: btn.trim() });
    });
    // 巻物 (開発棚の uncommon/rare) の価格表示も拾う
    out.scrolls = [];
    document.querySelectorAll('.shopItem').forEach(row => {
      const nm = (row.querySelector('.shopName') || {}).textContent || '';
      const btn = (row.querySelector('button.shopBtn') || {}).textContent || '';
      if (/巻物・インビジビリティ|巻物・アーケインアイ/.test(nm)) out.scrolls.push({ name: nm, btn: btn.trim() });
    });
    return out;
  });
  const swordNo1G = s.rows.length > 0 && s.rows.every(r => !/\b1G\b/.test(r.btn) && /\d{2,}G/.test(r.btn));
  check('(3) 元素剣が店に並び、1G でなく 2 桁以上の正価', swordNo1G, JSON.stringify(s.rows));
  const scrollNo1G = s.scrolls.length === 0 || s.scrolls.every(r => !/\b1G\b/.test(r.btn));
  check('(3) 開発棚の巻物も 1G でない', scrollNo1G, JSON.stringify(s.scrolls));

  console.log('\npageErrs:', errs.length ? errs : '(none)');
  check('(Z) pageerror ゼロ', errs.length === 0);
  console.log('\n==== ' + pass + ' PASS / ' + fail + ' FAIL ====');
  await browser.close();
  srv.close();
  process.exit(fail ? 1 : 0);
})();
