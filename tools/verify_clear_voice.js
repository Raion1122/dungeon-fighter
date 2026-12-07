/* verify_clear_voice.js — Phase3「クリア締めナレの音声 (voiceId) 配線」の受入ドライバ
 *   会議: dev-meetings/2026-11-30_clear-dm-narration.md (§第2段 Phase3)
 *
 *   node tools/verify_clear_voice.js            ← 受入 (全 assert)
 *   node tools/verify_clear_voice.js --headful  ← 画面を見ながら
 *
 * ── 方針 ───────────────────────────────────────────────────────────────────
 *  - 本番 index.html を実 Chrome (puppeteer-core) で開く。配信バイトは起動時に凍結して serve する。
 *  - 本番は __clearNarr (voiceOn / voiceById / fire) を公開済み。voiceId 解決を乱数を引かずに直に測る。
 *  - 再生フックの成立は GameAudio.playVoice を**スパイ**して確かめる: fireClearNarration() が
 *    解決した voiceId で playVoice を 1 回呼ぶ (= mp3/manifest の有無に依らず「鳴らす口」が通っている)。
 *  - 台本ドリフト: voicevox-pipeline/data/script.json の nar_clear_<sid> 本文が index の clearNarration と一致。
 *  - ⛔ 本番ファイルは書き換えない。⛔ 音そのものは鳴らさない (フックの成立だけを測る)。
 *
 * ── 測っているもの ──────────────────────────────────────────────────────────
 *  (0a) CLEAR_VOICE_ON 定数が 1 箇所・?clearvoice の読取が 1 箇所
 *  (1a) voiceById(本筋5 + 本筋外10) が "nar_clear_<sid>" を返す (15/15)
 *  (1b) voiceById(kobold-warren) / voiceById(生成id) が汎用 "nar_quest_complete"
 *  (1c) voiceById(dragon-lair) / voiceById(road-ambush) が null (締めナレを出さない舞台は声も無い)
 *  (2a) voiceId 解決の間 Math.random 0 回 (#108 宝箱の乱数列を動かさない)
 *  (3a) 既定で voiceOn===true・fire() が GameAudio.playVoice を "nar_clear_goblin-mine" で 1 回呼ぶ (再生フック成立)
 *       かつ #dmMessage に固有文が .show (字幕は従来どおり)
 *  (4a) ?clearvoice=0 で voiceOn===false・fire() は playVoice を呼ばない (声だけ止まる)・字幕は .show のまま
 *  (5a) script.json の nar_clear_<sid> 本文が index.html の clearNarration と byte 一致 (15/15・写経でなく mirror)
 *
 * exit: 0 = 全緑 / 1 = 赤あり / 2 = 環境 (puppeteer / ブラウザ / ポート)
 * port: 10735 (clear_narration=10733 / phase2=10734 と別・常駐 8765 は使わない)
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
const PORT = parseInt(arg('port', '10735'), 10);

const MAINLINE  = ['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort', 'undead-temple'];
const SIDEQUESTS = ['tower-mother', 'lost-cargo', 'silent-tomb', 'witch-hut', 'frost-hold',
                    'arcane-tower', 'raider-camp', 'sea-wreck', 'misty-manor', 'desert-tomb',
                    'crater-shrine', 'fungal-cave'];   // ★[2026-12-04] 火口の社 / ★[2026-12-05] 地底の菌糸洞 (固有クリアナレ + 音声 nar_clear_<sid> 追加)
const SPECIFIC = MAINLINE.concat(SIDEQUESTS);   // 固有 voiceId を持つ 17
const GEN_ID = 'generated-quest-xyz';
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
if (!frozen('index.html')) { console.error('[vcv] index.html が読めません'); process.exit(2); }
const PRISTINE = frozen('index.html').toString('utf8');

const results = [];
function check(name, cond, detail) {
  const ok = !!cond; results.push({ name, ok });
  console.log((ok ? '  PASS ' : '  FAIL ') + name + (detail ? '  -- ' + String(detail).slice(0, 220) : ''));
}
const pageErrors = [];
function countOf(hay, needle) { let n = 0, i = 0; while ((i = hay.indexOf(needle, i)) >= 0) { n++; i += needle.length; } return n; }

/* ══ (5a) 台本ドリフト: script.json ↔ index.html clearNarration (ブラウザ不要) ══ */
function driftFacts() {
  const idx = PRISTINE;
  const start = idx.indexOf('const SCENARIOS = {');
  const pairs = {};   // sid -> clearNarration
  let cur = null;
  for (const ln of idx.slice(start).split('\n')) {
    const mk = ln.match(/^ {6}"([^"]+)":\s*\{/);
    if (mk) { cur = mk[1]; continue; }
    const mn = ln.match(/^\s*clearNarration:\s*"(.*)",\s*$/);
    if (mn && cur) pairs[cur] = mn[1];
  }
  let script = null;
  try { script = JSON.parse(frozen('voicevox-pipeline/data/script.json').toString('utf8')); } catch (e) { script = null; }
  const byId = {};
  if (script && Array.isArray(script.lines)) for (const l of script.lines) if (l.id && l.id.indexOf('nar_clear_') === 0) byId[l.id] = l.text;
  let match = 0, total = 0, miss = [];
  for (const sid of SPECIFIC) {
    total++;
    const want = pairs[sid];
    const got = byId['nar_clear_' + sid];
    if (want && got && want === got) match++; else miss.push(sid);
  }
  return { match, total, miss, scriptCount: Object.keys(byId).length };
}

/* ══ puppeteer / ブラウザ / サーバ ══ */
function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[vcv] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null); if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[vcv] Chrome / Edge が見つかりません'); process.exit(2);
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
async function openIndex(browser, qs, tag) {
  const page = await browser.newPage();
  watchErrors(page, 'index' + (qs || '') + ' [' + tag + ']');
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    try {
      const kill = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('dragonfighters.') === 0) kill.push(k); }
      kill.forEach((k) => localStorage.removeItem(k));
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      window.__rngSpy = { n: 0, on: false };
      const _r = Math.random;
      Math.random = function () { if (window.__rngSpy.on) window.__rngSpy.n++; return _r(); };
      // GameAudio.playVoice のスパイ (再生フックの成立を測る)。audio.js 読込後に差し替わるよう遅延で掛ける。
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
  });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html' + (qs || ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction("!!window.__clearNarr && typeof window.__clearNarr.voiceById === 'function' && typeof showDMMessage === 'function' && !!window.GameAudio", { timeout: 60000 });
  await sleep(250);
  return page;
}

(async () => {
  const puppeteer = loadPuppeteer();
  const server = await startServer();
  let browser = null;
  try {
    // 静的 (0a)
    check('(0a) CLEAR_VOICE_ON 定数が 1 箇所', countOf(PRISTINE, 'const CLEAR_VOICE_ON =') === 1, 'count=' + countOf(PRISTINE, 'const CLEAR_VOICE_ON ='));
    check('(0a) ?clearvoice の読取が 1 箇所', countOf(PRISTINE, 'get("clearvoice")') === 1, 'count=' + countOf(PRISTINE, 'get("clearvoice")'));

    // (5a) 台本ドリフト (ブラウザ不要)
    const df = driftFacts();
    check('(5a) script.json の nar_clear_<sid> が index の clearNarration と一致 (15/15)',
      df.match === SPECIFIC.length && df.scriptCount === SPECIFIC.length,
      'match=' + df.match + '/' + df.total + ' scriptCount=' + df.scriptCount + (df.miss.length ? ' miss=' + df.miss.join(',') : ''));

    browser = await puppeteer.launch({ executablePath: findBrowser(), headless: !HEADFUL,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

    // --- 既定ページ ---
    const page = await openIndex(browser, '', 'base');
    const data = await page.evaluate((args) => {
      const CN = window.__clearNarr;
      const out = { voiceOn: CN.voiceOn, vid: {} };
      for (const sid of args.all) out.vid[sid] = CN.voiceById(sid);
      // (2a) 解決の間 Math.random 0 回
      window.__rngSpy.n = 0; window.__rngSpy.on = true;
      for (const sid of args.all) CN.voiceById(sid);
      window.__rngSpy.on = false;
      out.rng = window.__rngSpy.n;
      // (3a) fire() が playVoice を 解決 id で 1 回・字幕 .show
      const el = document.getElementById('dmMessage');
      if (el) { el.textContent = ''; el.classList.remove('show'); }
      window.__voiceSpy.calls = [];
      CN.fire();
      out.voiceCalls = window.__voiceSpy.calls.slice();
      out.shown = el ? el.classList.contains('show') : false;
      out.text = el ? el.textContent : null;
      try { out.goblinNarr = (SCENARIOS['goblin-mine'] || {}).clearNarration || null; } catch (e) { out.goblinNarr = null; }
      return out;
    }, { all: SPECIFIC.concat(['kobold-warren', GEN_ID, 'dragon-lair', 'road-ambush']) });
    await page.close().catch(() => {});

    let specOk = 0;
    for (const sid of SPECIFIC) if (data.vid[sid] === 'nar_clear_' + sid) specOk++;
    check('(1a) voiceById(固有17) が nar_clear_<sid> (17/17)', specOk === SPECIFIC.length, specOk + '/' + SPECIFIC.length);
    check('(1b) voiceById(kobold-warren / 生成id) が汎用 nar_quest_complete',
      data.vid['kobold-warren'] === 'nar_quest_complete' && data.vid[GEN_ID] === 'nar_quest_complete',
      'kobold=' + data.vid['kobold-warren'] + ' gen=' + data.vid[GEN_ID]);
    check('(1c) voiceById(dragon-lair / road-ambush) === null',
      data.vid['dragon-lair'] === null && data.vid['road-ambush'] === null,
      'dragon=' + data.vid['dragon-lair'] + ' road=' + data.vid['road-ambush']);
    check('(2a) voiceId 解決の間 Math.random 0 回', data.rng === 0, 'n=' + data.rng);
    check('(3a) 既定 voiceOn===true・fire() が playVoice を nar_clear_goblin-mine で 1 回・字幕 .show',
      data.voiceOn === true && data.voiceCalls.length === 1 && data.voiceCalls[0] === 'nar_clear_goblin-mine'
      && data.shown === true && data.text === data.goblinNarr,
      'voiceOn=' + data.voiceOn + ' calls=' + JSON.stringify(data.voiceCalls) + ' shown=' + data.shown + ' textMatch=' + (data.text === data.goblinNarr));

    // --- ?clearvoice=0 ---
    const page0 = await openIndex(browser, '?clearvoice=0', 'voiceoff');
    const off = await page0.evaluate(() => {
      const CN = window.__clearNarr;
      const el = document.getElementById('dmMessage');
      if (el) { el.textContent = ''; el.classList.remove('show'); }
      window.__voiceSpy.calls = [];
      CN.fire();
      return { voiceOn: CN.voiceOn, calls: window.__voiceSpy.calls.slice(), shown: el ? el.classList.contains('show') : false, text: el ? el.textContent : null };
    });
    await page0.close().catch(() => {});
    check('(4a) ?clearvoice=0 で voiceOn===false・fire() は playVoice を呼ばない・字幕は .show のまま',
      off.voiceOn === false && off.calls.length === 0 && off.shown === true && !!off.text,
      'voiceOn=' + off.voiceOn + ' calls=' + JSON.stringify(off.calls) + ' shown=' + off.shown);

  } catch (e) {
    console.error('[vcv] 例外: ' + ((e && e.stack) || e)); process.exitCode = 2;
  } finally {
    try { if (browser) await browser.close(); } catch (e) {}
    try { server.close(); } catch (e) {}
  }

  if (pageErrors.length) {
    console.log('\n[vcv] pageerror/console.error (' + pageErrors.length + '):');
    for (const e of pageErrors.slice(0, 20)) console.log('   ⚠ ' + e);
  }
  const fails = results.filter((r) => !r.ok);
  console.log('\n[vcv] 結果: ' + (results.length - fails.length) + '/' + results.length + ' PASS' + (pageErrors.length ? ' (pageerror ' + pageErrors.length + ')' : ''));
  if (fails.length || pageErrors.length) process.exitCode = 1;
})();
