/* probe_pmdepart_overflow.js — 項目7b「出発するボタンのはみ出し」の再現調査。
   幅 1020px を固定し、高さを掃引して、パーティ・マッチング演出 (#pmDepart) の
   ボタンがビューポート/容器からはみ出すか測る。窓条件は --width / --heights で上書き可。
   はみ出し判定: rect.top<0 || rect.bottom>vh || rect.left<0 || rect.right>vw、または
                中心の elementFromPoint がボタン自身でない (= 何かに隠れて押せない)。*/
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = 10974;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const WIDTH = parseInt(arg('width', '1020'), 10);
const HEIGHTS = (arg('heights', '500,540,560,580,600,620,640,660,680,700,740,780,820,844,860,900,940')).split(',').map(s => parseInt(s, 10));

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

function seed() {
  try { [localStorage, sessionStorage].forEach(function (store) {
    Object.keys(store).forEach(function (k) { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) store.removeItem(k); });
  }); } catch (e) {}
  try {
    localStorage.setItem('dragonfighters.xp', '10000');
    localStorage.setItem('dragonfighters.partyComposition', JSON.stringify(['warrior']));
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.prepOnboardingSeen', '1');
  } catch (e) {}
}

async function openTavern(browser, w, h, qs) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const url = BASE + 'tavern.html?prepskip=0&recruittalk=0' + (qs ? ('&' + qs) : '');
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(seed);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof openPrep === 'function' && typeof scenarios !== 'undefined' && window.__pmTest", { timeout: 25000 });
  return { page, errs };
}

// マッチング演出を強制で開き #pmDepart が見えるまで待つ (4 人編成)
async function forceCinema(page, wants) {
  await page.evaluate((want) => {
    const mk = (ck, isHero, name) => ({ classKey: ck, isHero: !!isHero, name: name, zone: (typeof PARTY_ZONES !== 'undefined' ? PARTY_ZONES[ck] : undefined), variant: 0, level: 10 });
    selection.partyComposition = ['warrior'];
    selection.partyMembers = [mk('warrior', true, '')].concat(want.map((ck, i) => mk(ck, false, '仲間' + (i + 1))));
    const sc = scenarios.find((s) => s.id === 'goblin-mine');
    Promise.resolve(window.__pmTest.play(sc)).catch(() => {});
  }, wants);
  for (let i = 0; i < 240; i++) {
    const vis = await page.evaluate(() => { const d = document.getElementById('pmDepart'); return !!(d && !d.hidden && d.getClientRects().length); });
    if (vis) return true;
    await sleep(50);
  }
  return false;
}

function measure(id) {
  const el = document.getElementById(id);
  if (!el) return { exists: false };
  const r = el.getBoundingClientRect();
  if (!(r.width > 0 && r.height > 0)) return { exists: true, visible: false };
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const hit = document.elementFromPoint(cx, cy);
  const vw = window.innerWidth, vh = window.innerHeight;
  const over = { top: r.top < -0.5, bottom: r.bottom > vh + 0.5, left: r.left < -0.5, right: r.right > vw + 0.5 };
  return {
    exists: true, visible: true,
    rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) },
    vw, vh,
    hitSelf: !!(hit && (hit.id === id || (hit.closest && hit.closest('#' + id)))),
    over, overflow: over.top || over.bottom || over.left || over.right,
  };
}

(async () => {
  const puppeteer = loadPuppeteer();
  const exe = findBrowser();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ headless: true, executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  let fails = 0, tested = 0;
  console.log('=== 幅 ' + WIDTH + 'px × 高さ掃引: #pmDepart (マッチング演出) ===');
  for (const h of HEIGHTS) {
    const { page, errs } = await openTavern(browser, WIDTH, h, '');
    const ready = await forceCinema(page, ['rogue', 'cleric', 'mage']);
    if (!ready) { console.log(`  h=${h}  演出に到達できず`); await page.close(); continue; }
    // 引き出し閉 → 測る
    const closed = await page.evaluate(measure, 'pmDepart');
    // 引き出し開 (カード2を叩く) → 測る
    await page.evaluate(() => { const c = document.querySelector('#pmColumns .pmColumn:nth-child(2)'); if (c) c.click(); });
    await sleep(350);
    const opened = await page.evaluate(measure, 'pmDepart');
    for (const [label, m] of [['閉', closed], ['開', opened]]) {
      tested++;
      const bad = m.visible && (m.overflow || !m.hitSelf);
      if (bad) fails++;
      const tag = !m.visible ? 'INVIS' : bad ? 'HAMIDASHI' : 'ok';
      console.log(`  h=${h} [${label}] ${tag}  rect=${JSON.stringify(m.rect)} vh=${m.vh} hitSelf=${m.hitSelf} over=${JSON.stringify(m.over)}`);
      if (bad) { const shot = path.join(os.tmpdir(), `pmdepart_${WIDTH}x${h}_${label}.png`); try { await page.screenshot({ path: shot }); console.log('      shot: ' + shot); } catch (e) {} }
    }
    if (errs.length) console.log('      pageErrs: ' + errs.slice(0, 2).join(' | '));
    await page.close();
  }
  console.log(`\nRESULT(#pmDepart): ${fails} はみ出し / ${tested} 条件`);
  await browser.close();
  srv.close();
})();
