/* verify_clear_narration.js — 候補A Phase1「クリア時の DM 締めナレーション」の受入ドライバ
 *   会議: dev-meetings/2026-11-30_clear-dm-narration.md (§第2段 Phase1 / §推奨する実装の進め方 ステップ4)
 *
 *   node tools/verify_clear_narration.js                 ← 素の受入 (全 assert)
 *   node tools/verify_clear_narration.js --negative      ← 負のコントロール 3 本 (配信スナップショットを変異させる)
 *   node tools/verify_clear_narration.js --headful       ← 画面を見ながら
 *
 * ── 方針 ───────────────────────────────────────────────────────────────────
 *  - 本番の index.html を実 Chrome (puppeteer-core) で開く。配信バイトは起動時に凍結して serve する。
 *  - 本番は検証用の口 window.__clearNarr (on / resolve / fire / byId) を既に公開しているので、
 *    締めナレの解決ロジックを**乱数を引かずに**直に叩いて測る。
 *  - ⛔ 本番に検証専用の行を足さない。⛔ 滞在時間 (ms) の数値そのものは測らない (演出の匙加減)。
 *
 * ── 測っているもの ──────────────────────────────────────────────────────────
 *  (0a) 配信 index.html に CLEAR_NARR_ON 定数が 1 箇所・checkDungeonClear が fireClearNarration() を 1 回呼ぶ・
 *       本筋 5 シナリオに clearNarration が在り dragon-lair には無い (静的に数える)
 *  (1a) byId(本筋5) がそれぞれ非空の固有文を返す / その文は配信 index のデータ表の clearNarration と一致
 *  (1b) byId("dragon-lair") は null (フル・エピローグが担うので締めナレは出さない)
 *  (1c) byId("road-ambush") は null (街道の襲撃はダンジョン制覇ではない)
 *  (1d) byId(未知の生成クエスト id) は汎用行 quest_complete の字幕を返す (固有文が無いときの受け)
 *  (2a) ⭐ 解決の間 Math.random は 1 度も呼ばれない (= #108 の宝箱の乱数列を動かさない / 罠 B)。
 *       byId を本筋5 + dragon + road + 生成 の全経路で叩いても呼び出し回数 0
 *  (3a) 既定 (スイッチ無し) で on === true / fire() を呼ぶと #dmMessage に goblin-mine の固有文が .show で出る
 *  (3b) fire() の間も Math.random 0 回 (showDMMessage は乱数を引かない)
 *  (4a) ?clearnarr=0 で on === false / fire() を呼んでも #dmMessage は .show にならない (撤退が効く)
 *
 * ── 負のコントロール (--negative) ──────────────────────────────────────────
 *  - ⛔ 本番ファイルは 1 バイトも書き換えない。配信スナップショットの文字列だけを変異させて serve し直す。
 *  - 担当の assert が赤くならなければ exit 1 (空振り)。
 *    dragonleak … dragon-lair の門を外す → (1b) が赤くなるべき
 *    randleak  … 汎用行の解決を narrate 相当 (Math.random で抽選) に差し替え → (2a) が赤くなるべき
 *    switchdead … fireClearNarration の ?clearnarr=0 の門を外す → (4a) が赤くなるべき
 *
 * exit: 0 = 全緑 / 1 = 赤あり (または --negative の空振り) / 2 = 環境 (puppeteer / ブラウザ / ポート) /
 *       3 = 変異アンカーの腐敗 (置換点がちょうど 1 箇所でない)
 * port: 10733 (このチケットの割当)。⛔ 8765 (常駐の試遊サーバ) は使わない・止めない。
 * ⛔ timeout コマンドで包まない (孤児の node がポートを掴む)。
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
const HEADFUL  = flag('headful');
const NEGATIVE = flag('negative');
const ONLY     = (arg('only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const PORT     = parseInt(arg('port', '10733'), 10);

const MAINLINE = ['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort', 'undead-temple'];
// ★ Phase2 (2026-11-30): 本筋外の行き先に固有の締めナレを追加。byId がそれぞれ非空の固有文を返すべき。
const SIDEQUESTS = ['tower-mother', 'lost-cargo', 'silent-tomb', 'witch-hut', 'frost-hold',
                    'arcane-tower', 'raider-camp', 'sea-wreck', 'misty-manor', 'desert-tomb',
                    'crater-shrine', 'fungal-cave', 'haigane-ch1',
                    'haigane-ch2'];   // ★[2027-01-02] 灰鐘 第2話「霧沼の見張り塔」(自分の clearNarration を持つ = 本筋外 14 件目)
                      // ★[2026-12-04] 火口の社 / ★[2026-12-05] 地底の菌糸洞 / ★[2026-12-13] 灰鐘 第1話「狼煙の村」(長編の入口・SCENARIOS["haigane-ch1"].clearNarration を持ち byId が固有文を返す = 本筋外 13 件目)
// kobold-warren は意図的に clearNarration を持たない (クリアの瞬間に「赤い卵」の固有バナーが上書きするため・
//   Phase1 の設計判断)。resolve は汎用行で受けるべき = 下の (1f) で汎用に落ちることを確かめる。
const GEN_ID   = 'generated-quest-xyz';   // 固有文を持たない id (汎用行で受けるべき)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const J = (x) => { try { return JSON.stringify(x); } catch (e) { return String(x); } };

/* ══ 配信バイトの凍結 ══ */
const SNAPSHOT = new Map();
function frozen(rel) {
  if (SNAPSHOT.has(rel)) return SNAPSHOT.get(rel);
  let buf = null;
  try {
    const fp = path.join(ROOT, rel);
    if (fp.startsWith(ROOT) && fs.existsSync(fp) && !fs.statSync(fp).isDirectory()) buf = fs.readFileSync(fp);
  } catch (e) { buf = null; }
  SNAPSHOT.set(rel, buf);
  return buf;
}
if (!frozen('index.html')) { console.error('[vcn] index.html が読めません'); process.exit(2); }
const PRISTINE_INDEX = frozen('index.html').toString('utf8');

/* ══ 変異 (負のコントロール)。anchor / patch は 1 行で、原本にちょうど 1 箇所 ══ */
const MUTATIONS = {
  dragonleak: { expect: ['(1b)'], why: 'dragon-lair の門を外す (締めナレが汎用で出てしまう)',
    anchor: '      if (sid === "dragon-lair") return null;   // 最終回はフル・エピローグ EPILOGUE_PARAGRAPHS が担う (別格を温存)',
    patch:  '      /* ★変異dragonleak: dragon-lair の門を外す */' },
  randleak: { expect: ['(2a)'], why: '汎用行の解決を Math.random 抽選へ (宝箱の乱数列を動かす)',
    anchor: '        const g = NARRATION_LINES.find(l => l.triggerId === "quest_complete");',
    patch:  '        const _gs = NARRATION_LINES.filter(l => l.triggerId === "quest_complete"); const g = _gs[Math.floor(Math.random() * _gs.length)];  /* ★変異randleak */' },
  switchdead: { expect: ['(4a)'], why: 'fireClearNarration の ?clearnarr=0 の門を外す',
    anchor: '      if (!CLEAR_NARR_ON) return;                        // 撤退 ?clearnarr=0',
    patch:  '      if (false) return;                        /* ★変異switchdead */' },
};
const MUT_ORDER = Object.keys(MUTATIONS);
function countOf(hay, needle) { let n = 0, i = 0; while ((i = hay.indexOf(needle, i)) >= 0) { n++; i += needle.length; } return n; }
/* 起動時の検算: どの変異もアンカーがちょうど 1 箇所 (負のコントロールが空振りしないため) */
for (const k of MUT_ORDER) {
  const n = countOf(PRISTINE_INDEX, MUTATIONS[k].anchor);
  if (n !== 1) { console.error('[vcn] ⛔ 変異 ' + k + ' のアンカーが ' + n + ' 箇所 (1 でない)'); process.exit(3); }
}
function servedIndex(mutKey) {
  if (!mutKey) return PRISTINE_INDEX;
  const m = MUTATIONS[mutKey];
  return PRISTINE_INDEX.replace(m.anchor, () => m.patch);
}

/* ══ 静的検査 (0a): 配信 index のソースを数える ══ */
function staticFacts(src) {
  const clearNarrCount = countOf(src, 'clearNarration:');   // SCENARIOS 内 (本筋 5 を期待)
  const constCount = countOf(src, 'const CLEAR_NARR_ON =');
  const fireCall = countOf(src, 'fireClearNarration();');   // checkDungeonClear からの呼び出し
  const dIdx = src.indexOf('"dragon-lair": {');
  let dragonHasNarr = false;
  if (dIdx >= 0) dragonHasNarr = src.slice(dIdx, dIdx + 1600).indexOf('clearNarration:') >= 0;
  return { clearNarrCount, constCount, fireCall, dragonHasNarr, dragonFound: dIdx >= 0 };
}

/* ══ 判定 ══ */
const results = [];
function check(name, cond, detail) {
  const ok = !!cond;
  const d = detail === undefined ? '' : (typeof detail === 'string' ? detail : JSON.stringify(detail));
  results.push({ name, ok, detail: d });
  console.log((ok ? '  PASS ' : '  FAIL ') + name + (d ? '  -- ' + String(d).slice(0, 400) : ''));
}
const pageErrors = [];

/* ══ puppeteer / ブラウザ / サーバ ══ */
function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[vcn] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[vcn] Chrome / Edge が見つかりません (--browser <path>)'); process.exit(2);
}
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript;charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
let INDEX_BODY = PRISTINE_INDEX;   // 走行ごとに差し替え (素 / 変異)
function startServer() {
  return new Promise((res, rej) => {
    const s = http.createServer((rq, rs) => {
      try {
        let u = decodeURIComponent(rq.url.split('?')[0].split('#')[0]);
        if (u === '/') u = '/index.html';
        const rel = u.replace(/^\/+/, '');
        rs.setHeader('Cache-Control', 'no-store');
        if (rel === 'index.html') {
          rs.setHeader('Content-Type', MIME['.html']);
          rs.end(Buffer.from(INDEX_BODY, 'utf8')); return;
        }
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
    if (/\/favicon\.ico$/.test(url)) return;
    if (/\[DIAG\]/.test(m.text())) return;
    pageErrors.push(tag + ' :: CONSOLE ' + m.text() + ' ' + url);
  });
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
}
async function openIndex(browser, qs, tag) {
  const page = await browser.newPage();
  watchErrors(page, 'index' + (qs || '') + ' [' + tag + ']');
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    try {
      if (sessionStorage.getItem('__vcnSeeded')) return;
      sessionStorage.setItem('__vcnSeeded', '1');
      const kill = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('dragonfighters.') === 0) kill.push(k); }
      kill.forEach((k) => localStorage.removeItem(k));
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      // Math.random の計数 (本番の口に入る前に仕込む)。on の間だけ数える。
      window.__rngSpy = { n: 0, on: false };
      const _r = Math.random;
      Math.random = function () { if (window.__rngSpy.on) window.__rngSpy.n++; return _r(); };
    } catch (e) {}
  });
  await page.goto('http://127.0.0.1:' + PORT + '/index.html' + (qs || ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction("!!window.__clearNarr && typeof window.__clearNarr.byId === 'function' && typeof showDMMessage === 'function'", { timeout: 60000 });
  await sleep(200);
  return page;
}

/* ══ 1 回の走行 (素 or 変異) で全 assert を測る ══ */
async function runUnits(browser, label) {
  // --- 既定ページ (スイッチ無し) ---
  const page = await openIndex(browser, '', label);
  const data = await page.evaluate((args) => {
    const CN = window.__clearNarr;
    const out = { on: CN.on, byId: {}, scenNarr: {} };
    for (const sid of args.all) out.byId[sid] = CN.byId(sid);
    try { for (const sid of args.mainline.concat(args.side)) out.scenNarr[sid] = (SCENARIOS[sid] || {}).clearNarration || null; } catch (e) { out.scenNarr.__err = String(e); }
    try { const g = window.__narr.lines.find(l => l.triggerId === 'quest_complete'); out.generic = g && g.subtitle; } catch (e) { out.generic = null; }
    // (2a) 解決の間 Math.random 0 回
    window.__rngSpy.n = 0; window.__rngSpy.on = true;
    for (const sid of args.all) CN.byId(sid);
    window.__rngSpy.on = false;
    out.rngDuringResolve = window.__rngSpy.n;
    // (3a)(3b) fire() で goblin-mine の固有文が .show で出る / その間 Math.random 0 回
    const el = document.getElementById('dmMessage');
    if (el) { el.textContent = ''; el.classList.remove('show'); }
    window.__rngSpy.n = 0; window.__rngSpy.on = true;
    CN.fire();
    window.__rngSpy.on = false;
    out.rngDuringFire = window.__rngSpy.n;
    out.fireText = el ? el.textContent : null;
    out.fireShown = el ? el.classList.contains('show') : false;
    return out;
  }, { all: MAINLINE.concat(SIDEQUESTS, ['kobold-warren', 'dragon-lair', 'road-ambush', GEN_ID]), mainline: MAINLINE, side: SIDEQUESTS });
  await page.close().catch(() => {});

  // --- 撤退ページ (?clearnarr=0) ---
  const page0 = await openIndex(browser, '?clearnarr=0', label + ':off');
  const off = await page0.evaluate(() => {
    const CN = window.__clearNarr;
    const el = document.getElementById('dmMessage');
    if (el) { el.textContent = ''; el.classList.remove('show'); }
    CN.fire();
    return { on: CN.on, fireShown: el ? el.classList.contains('show') : false, fireText: el ? el.textContent : null };
  });
  await page0.close().catch(() => {});

  return { data, off };
}

/* ══ 判定の組み立て ══ */
function judge(src, run) {
  const { data, off } = run;
  const sf = staticFacts(src);

  check('(0a) CLEAR_NARR_ON 定数が 1 箇所', sf.constCount === 1, 'count=' + sf.constCount);
  check('(0a) checkDungeonClear が fireClearNarration() を 1 回呼ぶ', sf.fireCall === 1, 'count=' + sf.fireCall);
  check('(0a) SCENARIOS の clearNarration が 19 件 (本筋5 + 本筋外14)', sf.clearNarrCount === (MAINLINE.length + SIDEQUESTS.length), 'count=' + sf.clearNarrCount);
  check('(0a) dragon-lair の定義に clearNarration が無い', sf.dragonFound && !sf.dragonHasNarr, 'found=' + sf.dragonFound + ' hasNarr=' + sf.dragonHasNarr);

  for (const sid of MAINLINE) {
    const t = data.byId[sid]; const scen = data.scenNarr[sid];
    check('(1a) byId(' + sid + ') が固有文 (データ表と一致)', !!t && t.length > 10 && t === scen, 'len=' + (t ? t.length : 0) + ' match=' + (t === scen));
  }
  check('(1b) byId(dragon-lair) === null', data.byId['dragon-lair'] === null, J(data.byId['dragon-lair']));
  check('(1c) byId(road-ambush) === null', data.byId['road-ambush'] === null, J(data.byId['road-ambush']));
  check('(1d) byId(生成id) が汎用 quest_complete の字幕', !!data.generic && data.byId[GEN_ID] === data.generic, 'generic=' + J((data.generic || '').slice(0, 24)));

  // ★ Phase2: 本筋外 10 か所がそれぞれ固有文 (データ表と一致・汎用とは別物)
  for (const sid of SIDEQUESTS) {
    const t = data.byId[sid]; const scen = data.scenNarr[sid];
    check('(1e) byId(' + sid + ') が固有文 (データ表と一致・汎用でない)',
      !!t && t.length > 10 && t === scen && t !== data.generic,
      'len=' + (t ? t.length : 0) + ' match=' + (t === scen) + ' notGeneric=' + (t !== data.generic));
  }
  // kobold-warren は固有文を持たず汎用で受ける (クリア時に「赤い卵」バナーが上書きする設計)
  check('(1f) byId(kobold-warren) が汎用 quest_complete (固有文は持たない)',
    !!data.generic && data.byId['kobold-warren'] === data.generic && !data.scenNarr['kobold-warren'],
    'resolved=' + J((data.byId['kobold-warren'] || '').slice(0, 16)));

  check('(2a) 解決の間 Math.random 0 回 (宝箱の乱数列を動かさない)', data.rngDuringResolve === 0, 'n=' + data.rngDuringResolve);

  check('(3a) 既定で on===true・fire() で goblin 固有文が .show', data.on === true && data.fireShown === true && data.fireText === data.scenNarr['goblin-mine'],
    'on=' + data.on + ' shown=' + data.fireShown + ' textMatch=' + (data.fireText === data.scenNarr['goblin-mine']));
  check('(3b) fire() の間 Math.random 0 回', data.rngDuringFire === 0, 'n=' + data.rngDuringFire);

  check('(4a) ?clearnarr=0 で on===false・fire() しても .show にならない', off.on === false && off.fireShown === false,
    'on=' + off.on + ' shown=' + off.fireShown);
}

/* ══ main ══ */
(async () => {
  const puppeteer = loadPuppeteer();
  const server = await startServer();
  let browser = null;
  try {
    browser = await puppeteer.launch({ executablePath: findBrowser(), headless: !HEADFUL,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

    if (!NEGATIVE) {
      console.log('[vcn] === 素の受入 (port ' + PORT + ') ===');
      INDEX_BODY = PRISTINE_INDEX;
      const run = await runUnits(browser, 'base');
      judge(PRISTINE_INDEX, run);
    } else {
      console.log('[vcn] === 負のコントロール ' + MUT_ORDER.length + ' 本 (port ' + PORT + ') ===');
      const muts = ONLY.length ? ONLY : MUT_ORDER;
      for (const k of muts) {
        if (!MUTATIONS[k]) { console.error('[vcn] 未知の --only: ' + k); process.exit(3); }
        const m = MUTATIONS[k];
        console.log('\n[vcn] --- 変異 ' + k + ' : ' + m.why + ' (担当 ' + m.expect.join(',') + ') ---');
        results.length = 0;
        INDEX_BODY = servedIndex(k);
        const run = await runUnits(browser, 'mut:' + k);
        judge(servedIndex(k), run);
        const reds = results.filter((r) => !r.ok).map((r) => r.name.match(/^\([0-9a-z]+\)/i)[0]);
        const hit = m.expect.every((e) => reds.includes(e));
        const extra = reds.filter((r) => !m.expect.includes(r));
        console.log('[vcn] 変異 ' + k + ' : 担当 ' + (hit ? 'OK (赤くなった)' : '⛔ 空振り') + ' / 巻き込み ' + (extra.length ? extra.join(',') : 'なし'));
        if (!hit) { console.error('[vcn] ⛔ 変異 ' + k + ' の担当 ' + m.expect.join(',') + ' が赤くならなかった'); process.exitCode = 1; }
      }
    }
  } catch (e) {
    console.error('[vcn] 例外: ' + ((e && e.stack) || e)); process.exitCode = 2;
  } finally {
    try { if (browser) await browser.close(); } catch (e) {}
    try { server.close(); } catch (e) {}
  }

  if (pageErrors.length) {
    console.log('\n[vcn] pageerror/console.error (' + pageErrors.length + '):');
    for (const e of pageErrors.slice(0, 20)) console.log('   ⚠ ' + e);
  }
  if (!NEGATIVE) {
    const fails = results.filter((r) => !r.ok);
    console.log('\n[vcn] 結果: ' + (results.length - fails.length) + '/' + results.length + ' PASS' + (pageErrors.length ? ' (pageerror ' + pageErrors.length + ')' : ''));
    if (fails.length || pageErrors.length) process.exitCode = 1;
  }
})();
