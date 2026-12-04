/* probe_crater_clear_live.js — 火口の社 (crater-shrine) の「制覇 → リザルト」実配線での締めナレ
 *   2026-12-04 ブリッジ検証: 公開ページで固有の締め文が出ず汎用文だけが見えた件の切り分け/受入。
 *
 *   node tools/probe_crater_clear_live.js            ← 受入 (全 assert)
 *   node tools/probe_crater_clear_live.js --headful  ← 画面を見ながら
 *
 * ── 方針 ───────────────────────────────────────────────────────────────────
 *  - verify_clear_narration / verify_clear_voice / probe_phase2_live は fireClearNarration() を
 *    **単体で**測る。ここは一段深く、本番の制覇順
 *        checkDungeonClear → fireClearNarration()  …… 500ms 後 …… showResult(true)
 *    を実配線で再現する (showResult は dev シーム window.__plaza.awardResult(true) で駆動)。
 *  - 不具合の芯 = showResult が勝利時に narrate("quest_complete") を無条件で呼び、
 *    fireClearNarration が出した **固有文を汎用文で上書き**し、**固有音声を汎用音声で止めて差し替える**。
 *    さらに #resultOverlay (z200・inset:0・82% 不透明) が #dmMessage (z80) を覆う。
 *  - ⛔ 本番は 1 バイトも変えない。配信バイトを凍結して serve する。
 *
 * ── 測っているもの (= 修正後の期待) ────────────────────────────────────────────
 *  (A1) crater: fireClearNarration() で #dmMessage に固有文が .show + voiceSpy に nar_clear_crater-shrine
 *  (A2) crater: その後 showResult(true) を通しても #dmMessage は **固有文のまま** (汎用で上書きされない)
 *  (A3) crater: showResult 後に汎用音声 nar_quest_complete が **鳴らない** (固有音声が止められ差し替えられない)
 *  (A4) crater: 締め banner が .over-result を持つ (= リザルト幕 z200 の上へ出て読める)
 *  (A5) crater: showResult 後に #resultOverlay が .show (勝利モーダルは従来どおり出る)
 *  (B1) dragon-lair (締めナレを出さない舞台): showResult(true) は従来どおり汎用 quest_complete を narrate
 *       (= 除外舞台の振る舞いは保存) ・固有 banner は出ない
 *
 * exit: 0 = 全緑 / 1 = 赤あり / 2 = 環境 (puppeteer / ブラウザ / ポート)
 * port: 10736 (clear_narration=10733 / phase2=10734 / clear_voice=10735 と別・常駐 8765 は使わない)
 * ⛔ timeout コマンドで包まない。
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
const PORT = parseInt(arg('port', '10736'), 10);

const GENERIC = '見事だ。君たちはボスを討ち、ダンジョンは静寂を取り戻した。これが、君たちの選んだ道だ。';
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
if (!frozen('index.html')) { console.error('[pcl] index.html が読めません'); process.exit(2); }

const results = [];
function check(name, cond, detail) {
  const ok = !!cond; results.push({ name, ok });
  console.log((ok ? '  PASS ' : '  FAIL ') + name + (detail ? '  -- ' + String(detail).slice(0, 220) : ''));
}
const pageErrors = [];

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[pcl] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null); if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[pcl] Chrome / Edge が見つかりません'); process.exit(2);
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
      sessionStorage.setItem('dragonfighters.currentScenario', scen);
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      // GameAudio.playVoice のスパイ (どの声が鳴ったかの順序を記録)。audio.js 読込後に差し替わるよう遅延で掛ける。
      window.__voiceSpy = { calls: [] };
      const hook = () => {
        if (window.GameAudio && typeof window.GameAudio.playVoice === 'function' && !window.GameAudio.__spied) {
          const orig = window.GameAudio.playVoice;
          window.GameAudio.playVoice = function (id) { window.__voiceSpy.calls.push(id); return orig.apply(this, arguments); };
          window.GameAudio.__spied = true;
        }
      };
      const t = setInterval(hook, 30); setTimeout(() => clearInterval(t), 5000); hook();
    } catch (e) {}
  }, sid);
  await page.goto('http://127.0.0.1:' + PORT + '/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction("typeof scenarioId !== 'undefined' && typeof fireClearNarration === 'function' && !!document.getElementById('dmMessage') && !!(window.__plaza && window.__plaza.awardResult)", { timeout: 60000 });
  await sleep(250);
  return page;
}

(async () => {
  const puppeteer = loadPuppeteer();
  const server = await startServer();
  let browser = null;
  try {
    browser = await puppeteer.launch({ executablePath: findBrowser(), headless: !HEADFUL,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

    /* ══ crater-shrine: 制覇順 fireClearNarration() → showResult(true) を実配線で ══ */
    {
      const page = await openScen(browser, 'crater-shrine');
      const r = await page.evaluate(() => {
        const el = document.getElementById('dmMessage');
        const out = { expect: (typeof currentScenario !== 'undefined' && currentScenario) ? (currentScenario.clearNarration || null) : null };
        if (el) { el.textContent = ''; el.classList.remove('show'); el.classList.remove('over-result'); }
        window.__voiceSpy.calls = [];
        // ① 制覇の瞬間 (checkDungeonClear 内) と同じ呼び
        fireClearNarration();
        out.afterFireText = el ? el.textContent : null;
        out.afterFireShown = el ? el.classList.contains('show') : false;
        out.afterFireOverResult = el ? el.classList.contains('over-result') : false;
        out.afterFireVoices = window.__voiceSpy.calls.slice();
        // ② 500ms 後に来る勝利モーダル (showResult) を dev シームで駆動
        const err = window.__plaza.awardResult(true);
        out.awardErr = (typeof err === 'string') ? err : null;
        out.afterResultText = el ? el.textContent : null;
        out.afterResultShown = el ? el.classList.contains('show') : false;
        out.afterResultOverResult = el ? el.classList.contains('over-result') : false;
        out.afterResultVoices = window.__voiceSpy.calls.slice();
        const ov = document.getElementById('resultOverlay');
        out.overlayShown = ov ? ov.classList.contains('show') : false;
        return out;
      });
      await page.close().catch(() => {});

      console.log('  [crater] fire→ text="' + String(r.afterFireText).slice(0, 22) + '…" voices=' + JSON.stringify(r.afterFireVoices));
      console.log('  [crater] result→ text="' + String(r.afterResultText).slice(0, 22) + '…" voices=' + JSON.stringify(r.afterResultVoices) + ' overlay=' + r.overlayShown + (r.awardErr ? ' awardErr=' + r.awardErr : ''));

      const specific = !!r.expect && r.expect.length > 10;
      check('(A1) crater: fire() で固有文が .show + 固有音声 nar_clear_crater-shrine',
        specific && r.afterFireText === r.expect && r.afterFireShown && r.afterFireVoices.indexOf('nar_clear_crater-shrine') >= 0,
        'text=' + (r.afterFireText === r.expect) + ' shown=' + r.afterFireShown + ' voices=' + JSON.stringify(r.afterFireVoices));
      check('(A2) crater: showResult(true) を通しても #dmMessage は固有文のまま (汎用で上書きされない)',
        r.afterResultText === r.expect && r.afterResultText !== GENERIC,
        'resultText="' + String(r.afterResultText).slice(0, 30) + '"');
      check('(A3) crater: showResult 後に汎用音声 nar_quest_complete が鳴らない (固有音声が差し替えられない)',
        r.afterResultVoices.indexOf('nar_quest_complete') < 0,
        'voices=' + JSON.stringify(r.afterResultVoices));
      check('(A4) crater: 締め banner が .over-result (リザルト幕 z200 の上に出て読める)',
        r.afterResultOverResult === true, 'overResult=' + r.afterResultOverResult);
      check('(A5) crater: showResult 後に #resultOverlay が .show (勝利モーダルは従来どおり出る)',
        r.overlayShown === true, 'overlay=' + r.overlayShown);
    }

    /* ══ dragon-lair: 締めナレを出さない舞台は従来どおり汎用で受ける (除外の保存) ══ */
    {
      const page = await openScen(browser, 'dragon-lair');
      const r = await page.evaluate(() => {
        const el = document.getElementById('dmMessage');
        if (el) { el.textContent = ''; el.classList.remove('show'); el.classList.remove('over-result'); }
        window.__voiceSpy.calls = [];
        fireClearNarration();                       // dragon-lair は null = 何も出ない (EPILOGUE が担う)
        const afterFire = el ? el.textContent : null;
        const err = window.__plaza.awardResult(true);
        return {
          awardErr: (typeof err === 'string') ? err : null,
          afterFire,
          resultText: el ? el.textContent : null,
          overResult: el ? el.classList.contains('over-result') : false,
          voices: window.__voiceSpy.calls.slice(),
        };
      });
      await page.close().catch(() => {});
      console.log('  [dragon] result→ text="' + String(r.resultText).slice(0, 22) + '…" voices=' + JSON.stringify(r.voices) + (r.awardErr ? ' awardErr=' + r.awardErr : ''));
      /* ⚠ 2026-12-04 言い直し: この腕の仲間は Lv1 のまま竜の巣の経験値を受け取るので、showResult の後で
       *   「【レベル N の成長】」の表示が #dmMessage の文字を上書きする (締めナレとは無関係の既存の動き)。
       *   汎用で受けたことは声 (nar_quest_complete) で測り、文字は汎用文かレベルアップ表示のどちらかを許す。 */
      check('(B1) dragon-lair: showResult(true) は従来どおり汎用 quest_complete を narrate (除外舞台の保存)・固有 banner 無し',
        (r.resultText === GENERIC || /^【レベル \d+ の成長】/.test(String(r.resultText))) && r.afterFire === ''
          && r.overResult === false && r.voices.indexOf('nar_quest_complete') >= 0,
        'resultText="' + String(r.resultText).slice(0, 24) + '" overResult=' + r.overResult + ' voices=' + JSON.stringify(r.voices));
    }

  } catch (e) {
    console.error('[pcl] 例外: ' + ((e && e.stack) || e)); process.exitCode = 2;
  } finally {
    try { if (browser) await browser.close(); } catch (e) {}
    try { server.close(); } catch (e) {}
  }

  if (pageErrors.length) {
    console.log('\n[pcl] pageerror/console.error (' + pageErrors.length + '):');
    for (const e of pageErrors.slice(0, 20)) console.log('   ⚠ ' + e);
  }
  const fails = results.filter((r) => !r.ok);
  console.log('\n[pcl] 結果: ' + (results.length - fails.length) + '/' + results.length + ' PASS' + (pageErrors.length ? ' (pageerror ' + pageErrors.length + ')' : ''));
  if (fails.length || pageErrors.length) process.exitCode = 1;
})();
