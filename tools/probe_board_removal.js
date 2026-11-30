/* probe_board_removal.js — 開発会議 2026-11-30「酒場の掲示板の撤去」の実機確認。
 *   既定で #questBoard (「✨ 依頼を引く」ランダム自動生成パネル) が DOM から消え、
 *   卓の札 (#81 盤面) からの受注は通常どおりで、QuestGen 生成エンジン (闇市ポドルプラザ) は
 *   生きていること、そして ?questboard=1 で旧掲示板が復活することを確かめる。
 *   node tools/probe_board_removal.js
 * exit 0=全 PASS / 1=FAIL あり / 2=環境不足 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const I = 'tavern.html';
const PORT = 10981;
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

/* goblin-mine クリア済みの最小セーブ (= 森など複数が解放済み → 卓に実シナリオが並ぶ) */
async function seed(page, BASE) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(() => {
    try {
      Object.keys(localStorage).filter(k => k.indexOf('dragonfighters.') === 0).forEach(k => localStorage.removeItem(k));
      localStorage.setItem('dragonfighters.cleared', JSON.stringify(['goblin-mine']));
      localStorage.setItem('dragonfighters.xp', '2500');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
    } catch (e) {}
  });
}

(async () => {
  const puppeteer = loadPuppeteer();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ headless: true, executablePath: findBrowser(), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const BASE = 'http://127.0.0.1:' + PORT + '/';
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await page.setViewport({ width: 1280, height: 900 });

  // ── Phase A: 既定 (掲示板撤去) ──
  await seed(page, BASE);
  await page.goto(BASE + I, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(900);
  const a = await page.evaluate(() => {
    const TV = window.__TAVERN_TV || {};
    const signs = Array.from(document.querySelectorAll('[id^="questTable_"]'));
    let plazaOk = false, plazaDetail = '';
    try {
      // genPlazaQuest は生クエスト (place/target/family) を返す = QuestGen が生きている証拠。
      // __generated 合成は buildPlazaSynthetic が別途作るので、ここでは生クエストの要素で判定する。
      const q = window.__plazaTV && window.__plazaTV.genPlazaQuest ? window.__plazaTV.genPlazaQuest(3) : null;
      plazaOk = !!(q && q.target && q.place && q.family);
      plazaDetail = q ? (q.place + ' / ' + q.target) : 'null';
    } catch (e) { plazaDetail = 'ERR:' + e.message; }
    let questBoardLS = null;
    try { questBoardLS = localStorage.getItem('dragonfighters.questBoard'); } catch (e) {}
    return {
      boardPanelPresent: !!document.getElementById('questBoard'),
      drawBtnPresent: !!document.getElementById('btnDrawQuest'),
      hasDrawText: document.body.innerText.indexOf('依頼を引く') >= 0,
      boardObj: TV.board ? TV.board() : null,       // 卓の盤面 (B)
      signCount: signs.length,
      signIds: signs.map(s => s.id),
      plazaOk, plazaDetail,
      questBoardLS,
    };
  });
  check('(A1) 既定で #questBoard パネルが DOM に無い', !a.boardPanelPresent, 'present=' + a.boardPanelPresent);
  check('(A2) 既定で「✨ 依頼を引く」ボタンが無い', !a.drawBtnPresent && !a.hasDrawText, 'btn=' + a.drawBtnPresent + ' text=' + a.hasDrawText);
  check('(A3) 卓の盤面 (B) が生きている (board() 非 null)', !!a.boardObj && !!a.boardObj.seats, JSON.stringify(a.boardObj && a.boardObj.seats));
  check('(A4) 卓の札 (受注口) が DOM に並ぶ', a.signCount > 0, 'signs=' + a.signCount + ' ' + JSON.stringify(a.signIds));
  check('(A5) QuestGen 生成エンジンが生きている (闇市 genPlazaQuest)', a.plazaOk, a.plazaDetail);
  check('(A6) 卓の盤面 localStorage (dragonfighters.questBoard) は従来どおり保存される', typeof a.questBoardLS === 'string' && a.questBoardLS.indexOf('seats') >= 0, 'LS=' + String(a.questBoardLS).slice(0, 60));

  // 卓の札を実クリックして受注ダイアログ (#dialog) が開くことを確認。
  // ⚠ 歩けるマップでは札クリックで主人公が卓まで**歩いてから** openDialog する (goToTable)。
  //    MS_PER_TILE=340/マス なので到着を最大 ~8 秒ポーリングで待つ。
  const clicked = await page.evaluate(async () => {
    const sign = document.querySelector('#questTable_goblin-mine') || document.querySelector('[id^="questTable_"]');
    if (!sign) return { ok: false, why: '札が無い' };
    const id = sign.id;
    const dlgOpen = () => { const d = document.getElementById('dialog'); return !!d && getComputedStyle(d).display !== 'none'; };
    sign.click();
    for (let i = 0; i < 40 && !dlgOpen(); i++) await new Promise(r => setTimeout(r, 200));
    const place = (document.getElementById('dialogPlace') || {}).textContent || '';
    return { ok: dlgOpen(), id, place };
  });
  check('(A7) 卓の札クリックで受注ダイアログ (#dialog) が開く', clicked.ok, JSON.stringify(clicked));

  // ── Phase B: ?questboard=1 (旧掲示板を復活) ──
  await page.goto(BASE + I + '?questboard=1', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(900);
  const b = await page.evaluate(async () => {
    const vis = (id) => { const el = document.getElementById(id); return !!el && el.style.display !== 'none' && getComputedStyle(el).display !== 'none'; };
    const present = !!document.getElementById('questBoard');
    const drawBtn = document.getElementById('btnDrawQuest');
    let drew = false;
    if (drawBtn) { drawBtn.click(); await new Promise(r => setTimeout(r, 200)); drew = vis('questBoardBody'); }
    return { present, drawBtnPresent: !!drawBtn, drew };
  });
  check('(B1) ?questboard=1 で #questBoard パネルが復活する', b.present, 'present=' + b.present);
  check('(B2) ?questboard=1 で「依頼を引く」が機能する (盤面が開く)', b.drawBtnPresent && b.drew, JSON.stringify(b));

  console.log('\npageErrs:', errs.length ? errs : '(none)');
  check('(Z) pageerror ゼロ', errs.length === 0, errs.join(' | '));
  console.log('\n==== ' + pass + ' PASS / ' + fail + ' FAIL ====');
  await browser.close();
  srv.close();
  process.exit(fail ? 1 : 0);
})();
