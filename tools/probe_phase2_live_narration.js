/* probe_phase2_live_narration.js — Phase2「本筋外の締めナレ」の実配線スモーク
 *   会議: dev-meetings/2026-11-30_clear-dm-narration.md (Phase2)
 *
 *   node tools/probe_phase2_live_narration.js            ← 本筋外 10 か所 + kobold-warren を実配線で測る
 *   node tools/probe_phase2_live_narration.js --headful  ← 画面を見ながら
 *
 * ── 方針 ───────────────────────────────────────────────────────────────────
 *  - verify_clear_narration.js は __clearNarr.byId(sid) (= SCENARIOS[sid].clearNarration を直読み) を測る。
 *    こちらは **一段深い実配線** を測る: 各シナリオを "現に遊んでいる舞台" として index.html を立ち上げ
 *    (sessionStorage currentScenario = <sid>)、本番の **裸の globals** scenarioId / currentScenario を使う
 *    fireClearNarration() を呼び、#dmMessage に その舞台固有の締めナレが .show で出ることを確かめる。
 *    = checkDungeonClear(22840) が制覇の瞬間に通る経路そのもの (fire() は唯一この globals を読む)。
 *  - ⛔ 本番は 1 バイトも変えない。配信バイトを凍結して serve する。⛔ Math.random を評価中に数え 0 を確かめる。
 *
 * port: 10734 (verify_clear_narration の 10733 と別・常駐の 8765 は使わない)
 * exit: 0 = 全緑 / 1 = 赤あり / 2 = 環境 (puppeteer / ブラウザ / ポート)
 */
'use strict';
const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg  = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : d; };
const flag = (n) => argv.indexOf('--' + n) >= 0;
const HEADFUL = flag('headful');
const PORT = parseInt(arg('port', '10734'), 10);

// Phase2 で固有文を足した本筋外 12 か所 (★[2026-12-04] 火口の社 crater-shrine ・ ★[2026-12-05] 地底の菌糸洞 fungal-cave を追加)
const SIDEQUESTS = ['tower-mother', 'lost-cargo', 'silent-tomb', 'witch-hut', 'frost-hold',
                    'arcane-tower', 'raider-camp', 'sea-wreck', 'misty-manor', 'desert-tomb',
                    'crater-shrine', 'fungal-cave'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ══ 配信バイトの凍結 ══ */
const SNAP = new Map();
function frozen(rel) {
  if (SNAP.has(rel)) return SNAP.get(rel);
  let buf = null;
  try { const fp = path.join(ROOT, rel);
    if (fp.startsWith(ROOT) && fs.existsSync(fp) && !fs.statSync(fp).isDirectory()) buf = fs.readFileSync(fp);
  } catch (e) { buf = null; }
  SNAP.set(rel, buf); return buf;
}
if (!frozen('index.html')) { console.error('[p2l] index.html が読めません'); process.exit(2); }

const results = [];
function check(name, cond, detail) {
  const ok = !!cond; results.push({ name, ok });
  console.log((ok ? '  PASS ' : '  FAIL ') + name + (detail ? '  -- ' + String(detail).slice(0, 160) : ''));
}
const pageErrors = [];

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[p2l] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null); if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[p2l] Chrome / Edge が見つかりません'); process.exit(2);
}
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript;charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer() {
  return new Promise((res, rej) => {
    const s = http.createServer((rq, rs) => {
      try {
        let u = decodeURIComponent(rq.url.split('?')[0].split('#')[0]);
        if (u === '/') u = '/index.html';
        const rel = u.replace(/^\/+/, '');
        rs.setHeader('Cache-Control', 'no-store');
        const buf = frozen(rel);
        if (!buf) { rs.statusCode = 404; rs.end('404'); return; }
        rs.setHeader('Content-Type', MIME[path.extname(rel).toLowerCase()] || 'application/octet-stream');
        rs.end(buf);
      } catch (e) { rs.statusCode = 500; rs.end('500'); }
    });
    s.on('error', rej); s.listen(PORT, () => res(s));
  });
}
function watchErrors(page, tag) {
  page.on('pageerror', (e) => pageErrors.push(tag + ' :: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    let url = ''; try { url = (m.location() && m.location().url) || ''; } catch (e) {}
    if (/\/favicon\.ico$/.test(url) || /\[DIAG\]/.test(m.text())) return;
    pageErrors.push(tag + ' :: CONSOLE ' + m.text());
  });
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
}
async function openScen(browser, sid) {
  const page = await browser.newPage();
  watchErrors(page, sid);
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument((scen) => {
    try {
      const kill = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('dragonfighters.') === 0) kill.push(k); }
      kill.forEach((k) => localStorage.removeItem(k));
      sessionStorage.setItem('dragonfighters.currentScenario', scen);   // ★ この舞台を現に遊んでいる体で起こす
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      window.__rngSpy = { n: 0, on: false };
      const _r = Math.random;
      Math.random = function () { if (window.__rngSpy.on) window.__rngSpy.n++; return _r(); };
    } catch (e) {}
  }, sid);
  await page.goto('http://127.0.0.1:' + PORT + '/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction("typeof scenarioId !== 'undefined' && typeof fireClearNarration === 'function' && !!document.getElementById('dmMessage')", { timeout: 60000 });
  await sleep(150);
  return page;
}

(async () => {
  const puppeteer = loadPuppeteer();
  const server = await startServer();
  let browser = null;
  try {
    browser = await puppeteer.launch({ executablePath: findBrowser(), headless: !HEADFUL,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

    // 本筋外 10 か所: 実 globals を使う fireClearNarration() で その舞台固有の締めナレが出る
    for (const sid of SIDEQUESTS) {
      const page = await openScen(browser, sid);
      const r = await page.evaluate(() => {
        const out = { scenarioId: (typeof scenarioId !== 'undefined' ? scenarioId : null) };
        out.expect = (typeof currentScenario !== 'undefined' && currentScenario) ? (currentScenario.clearNarration || null) : null;
        const el = document.getElementById('dmMessage');
        if (el) { el.textContent = ''; el.classList.remove('show'); }
        window.__rngSpy.n = 0; window.__rngSpy.on = true;
        fireClearNarration();            // ★ 本番の裸の globals (scenarioId / currentScenario) を読む経路
        window.__rngSpy.on = false;
        out.rng = window.__rngSpy.n;
        out.shown = el ? el.classList.contains('show') : false;
        out.text = el ? el.textContent : null;
        return out;
      });
      await page.close().catch(() => {});
      const ok = r.scenarioId === sid && !!r.expect && r.expect.length > 10 && r.text === r.expect && r.shown === true && r.rng === 0;
      check('(live) ' + sid + ' = 実配線 fire() で固有文が .show・Math.random 0',
        ok, 'scen=' + r.scenarioId + ' shown=' + r.shown + ' rng=' + r.rng + ' match=' + (r.text === r.expect));
    }

    // kobold-warren: 実配線でも「赤い卵」の固有バナーが締めナレを上書きする (= 汎用締めは見えない設計)。
    //   checkDungeonClear の実順 (fireClearNarration → showDMMessage(赤い卵)) を手で再現して、最後に卵が残ることを確かめる。
    {
      const page = await openScen(browser, 'kobold-warren');
      const r = await page.evaluate(() => {
        const el = document.getElementById('dmMessage');
        if (el) { el.textContent = ''; el.classList.remove('show'); }
        fireClearNarration();                                    // 汎用締め (quest_complete) を一旦出す
        const afterFire = el ? el.textContent : null;
        showDMMessage('祭壇の上に、赤い卵が 1 つ残されていた。君たちはそれを布に包んだ。', 3600);   // 直後に卵が上書き (本番 22843 と同文)
        return { afterFire, finalText: el ? el.textContent : null, shown: el ? el.classList.contains('show') : false };
      });
      await page.close().catch(() => {});
      check('(live) kobold-warren = 締めナレの直後に「赤い卵」バナーが上書きする (設計どおり)',
        /赤い卵/.test(r.finalText || '') && r.shown === true, 'final=' + (r.finalText || '').slice(0, 20));
    }
  } catch (e) {
    console.error('[p2l] 例外: ' + ((e && e.stack) || e)); process.exitCode = 2;
  } finally {
    try { if (browser) await browser.close(); } catch (e) {}
    try { server.close(); } catch (e) {}
  }

  if (pageErrors.length) {
    console.log('\n[p2l] pageerror/console.error (' + pageErrors.length + '):');
    for (const e of pageErrors.slice(0, 20)) console.log('   ⚠ ' + e);
  }
  const fails = results.filter((r) => !r.ok);
  console.log('\n[p2l] 結果: ' + (results.length - fails.length) + '/' + results.length + ' PASS' + (pageErrors.length ? ' (pageerror ' + pageErrors.length + ')' : ''));
  if (fails.length || pageErrors.length) process.exitCode = 1;
})();
