#!/usr/bin/env node
/*
 * probe_d1_recommend.js — D-1「推奨Lv/推奨人数の明示」(開発会議 2026-11-29 §D-1) の実機確認。
 *   node tools/probe_d1_recommend.js [--headful] [--port N] [--browser <path>]
 *
 * 3 つの表示面を本番の tavern.html で実測する:
 *   (1) 卓の札 (walkable map の .questTableSign desc)  … "★… ・ LvN" を含む
 *   (2) 依頼ダイアログ (#metaAdvise)                    … "推奨 LvN ・ N人"
 *   (3) 出発準備 / マッチング画面 (#pmRecommend)        … "推奨 LvN ・ N人"
 * あわせて pageerror が 0 件であることを確認する (表示追加で JS を壊していないこと)。
 * ⛔ 本番ファイルは 1 バイトも触らない (配信するだけ)。
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : d; };
const flag = (n) => argv.indexOf('--' + n) >= 0;
const HEADFUL = flag('headful');
const PORT = parseInt(arg('port', '9542'), 10);

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[probe] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[probe] Chrome / Edge が見つかりません (--browser <path>)'); process.exit(2);
}
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer() {
  return new Promise((res, rej) => {
    const s = http.createServer((rq, rs) => {
      try {
        let u = decodeURIComponent(rq.url.split('?')[0]);
        if (u === '/') u = '/index.html';
        const fp = path.join(ROOT, u);
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { rs.statusCode = 404; rs.end('404'); return; }
        rs.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        fs.createReadStream(fp).pipe(rs);
      } catch (e) { rs.statusCode = 500; rs.end('500'); }
    });
    s.on('error', rej); s.listen(PORT, () => res(s));
  });
}
function seed() {
  try {
    [localStorage, sessionStorage].forEach(function (store) {
      Object.keys(store).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) store.removeItem(k);
      });
    });
  } catch (e) {}
  try {
    localStorage.setItem('dragonfighters.xp', '10000');
    localStorage.setItem('dragonfighters.partyComposition', JSON.stringify(['warrior']));
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.prepOnboardingSeen', '1');
  } catch (e) {}
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pageErrors = [];
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) passed++; else failed++;
  console.log((cond ? '  OK  ' : '  NG  ') + name + (detail !== undefined ? '  -- ' + detail : ''));
}

(async () => {
  const puppeteer = loadPuppeteer();
  const srv = await startServer();
  console.log('[probe] serving ' + ROOT + '  :' + PORT);
  const browser = await puppeteer.launch({
    executablePath: findBrowser(), headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1280,900'],
    defaultViewport: { width: 1280, height: 900 },
  });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => pageErrors.push(e.message));
    const base = 'http://localhost:' + PORT + '/tavern.html';
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.evaluate(seed);
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof openDialog === 'function' && typeof scenarios !== 'undefined'", { timeout: 25000 });
    await sleep(1200);   // walkable map の buildSigns が札を描くのを待つ

    // (1) 卓の札 (walkable map の questTableSign)。goblin-mine は最初から解放済み = "★… ・ LvN"。
    const sign = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll('.questTableSign'));
      const texts = nodes.map(n => (n.textContent || '').replace(/\s+/g, ' ').trim());
      return { count: nodes.length, texts };
    });
    const signHit = sign.texts.find(t => /Lv\d/.test(t) && /★/.test(t)) || '';
    check('(1) 卓の札に ★ と Lv の併記が出ている', !!signHit,
      '札 ' + sign.count + ' 枚: ' + JSON.stringify(sign.texts));

    // (2) 依頼ダイアログ #metaAdvise (openDialog を直接呼んで読む)。
    const dlg = await page.evaluate(() => {
      const sc = scenarios.find(s => s.id === 'goblin-mine');
      openDialog(sc, true);
      const adv = document.getElementById('metaAdvise');
      const diff = document.getElementById('metaDiff');
      return { advise: adv ? adv.textContent : null, diff: diff ? diff.textContent : null,
               rec: sc.recommendedLevel };
    });
    check('(2) 依頼ダイアログに「推奨 LvN ・ N人」が出ている',
      !!dlg.advise && /推奨 Lv\d+ ・ \d+人/.test(dlg.advise), JSON.stringify(dlg));
    check('(2b) 難易度の★表示は残っている (D-1 は星を消さない)',
      !!dlg.diff && /★/.test(dlg.diff), '難易度=' + JSON.stringify(dlg.diff));
    // 証拠スクショ (dialog)。コミットに混ざらないよう OS の temp へ保存する。
    try {
      const shot1 = path.join(os.tmpdir(), 'd1_dialog.png');
      const el = await page.$('#dialogBox');
      if (el) { await el.screenshot({ path: shot1 }); console.log('[probe] shot: ' + shot1); }
    } catch (e) { console.log('[probe] dialog shot 失敗: ' + e.message); }
    // 閉じる
    await page.evaluate(() => { if (typeof closeDialog === 'function') closeDialog(); });

    // (3) 出発準備 / マッチング画面 #pmRecommend。openPrep → cinema まで進める。
    await page.evaluate((id) => {
      const sc = scenarios.find(s => s.id === id);
      if (!(selection.partyComposition && selection.partyComposition.length)) selection.partyComposition = ['warrior'];
      Promise.resolve(openPrep(sc)).catch(() => {});
    }, 'goblin-mine');
    let cinema = false, lastClick = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      const st = await page.evaluate(() => {
        const q = (id) => document.getElementById(id);
        const ov = q('partyMatchOverlay');
        const prol = q('prologueOverlay');
        const visible = (el) => !!(el && el.offsetParent !== null) ||
          !!(el && getComputedStyle(el).display !== 'none' && el.getClientRects().length);
        return {
          cinema: !!(ov && ov.style.display === 'flex' && !ov.classList.contains('fading')),
          prol: visible(prol),
        };
      });
      if (st.cinema) { cinema = true; break; }
      if (st.prol && Date.now() - lastClick > 400) {
        await page.evaluate(() => { const o = document.getElementById('prologueOverlay'); if (o) o.click(); });
        lastClick = Date.now();
      }
      await sleep(60);
    }
    await sleep(400);
    const pm = await page.evaluate(() => {
      const r = document.getElementById('pmRecommend');
      const vis = r ? (getComputedStyle(r).display !== 'none') : false;
      return { reached: true, text: r ? r.textContent : null, vis };
    });
    check('(3) 出発準備(マッチング画面)に #pmRecommend が出ている',
      cinema && !!pm.text && /推奨 Lv\d+ ・ \d+人/.test(pm.text) && pm.vis,
      'cinema=' + cinema + ' text=' + JSON.stringify(pm.text) + ' vis=' + pm.vis);
    try {
      const shot2 = path.join(os.tmpdir(), 'd1_match.png');
      const el = await page.$('#pmBrief');
      if (el) { await el.screenshot({ path: shot2 }); console.log('[probe] shot: ' + shot2); }
    } catch (e) { console.log('[probe] match shot 失敗: ' + e.message); }

    check('(4) ページ内 JS エラーが 0 件 (表示追加で壊していない)',
      pageErrors.length === 0, pageErrors.length + ' 件: ' + JSON.stringify(pageErrors.slice(0, 4)));

    console.log('\nRESULT  PASSED=' + passed + '  FAILED=' + failed);
    process.exitCode = failed === 0 ? 0 : 1;
  } catch (e) {
    console.error('[probe] 例外: ' + (e && e.stack || e));
    process.exitCode = 3;
  } finally {
    await browser.close();
    srv.close();
  }
})();
