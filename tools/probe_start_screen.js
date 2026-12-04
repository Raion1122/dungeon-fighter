#!/usr/bin/env node
/*
 * probe_start_screen.js — 起動直後の画面をフィールドマップにする (2026-12-04) の確認。
 *
 *   不具合: 酒場・ダンジョンから始まることが多い (タブ復元・ブックマーク・URL 直打ちで
 *           tavern.html / index.html がいきなり開く。index.html = 公開 URL のトップ = ダンジョン)。
 *   直し方: 共通判定 js/start-guard.js を酒場 (tavern.html) と ダンジョン (index.html) の両方の <head> で読み、
 *           「ゲームの外から来た / 30 分以上ゲームを開いていなかった」ときだけ title.html へ送る (タイトルの行き先は world.html)。
 *           時刻は audio.js が localStorage dfLastSeenAt に書く。
 *           ゲーム内の移動・再読み込み・クエリ付き・検証ツールは送らない。撤退 ?startguard=0 / 検証 ?startguard=force。
 *
 * 測るもの (S* = 酒場 tavern.html / I* = ダンジョン index.html):
 *   (S1) 外から直に酒場を開く (referrer 無し・時刻無し) → タイトルへ送られる・?town=0 の写しは消える
 *   (S2) ゲーム内の移動 (world → 酒場) → 酒場のまま
 *   (S3) referrer はゲームでも 30 分以上空いている (タブ復元の形) → タイトルへ
 *   (S4) 酒場で再読み込み (時刻が古くても) → 酒場のまま
 *   (S5) ?startguard=0 → 外から・古くても酒場のまま
 *   (S6) クエリ無しの素の tavern.html でも検証ツール (navigator.webdriver) なら送らない (既存の検証を壊さない)
 *   (S7) タイトルが酒場を選んだ (referrer = title.html・?town=0 の撤退路) → 酒場のまま
 *   (S8) タイトルの行き先は world.html (title.html?title=0 → world.html)
 *   (I1) 外から直に index.html を開く (referrer 無し・時刻無し) → タイトルへ・?town=0 の写しは消える
 *   (I2) 酒場から index.html (referrer = tavern・時刻が新しい) → ダンジョンのまま (通常の出発)
 *   (I3) referrer はゲームでも 30 分以上空いている → タイトルへ
 *   (I4) ?startguard=0 → 外から・古くても ダンジョンのまま
 *   (I5) クエリ無しの素の index.html でも検証ツール (navigator.webdriver) なら送らない (既存の index 直開き検証を壊さない)
 *   (Z1) pageerror 0 (酒場・タイトルの S* 経路)
 *   (Z2) index.html を直に開いてタイトルへ送る経路 (I1/I3) で pageerror 0 (※ダンジョン本体の初期化は対象外)
 * 使い方: node tools/probe_start_screen.js [--headful] [--port 10954]
 * exit: 0 = 全緑 / 1 = 赤あり / 2 = puppeteer・Chrome 無し
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const makeProfile = require('./_pptr_profile');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const has = (n) => argv.indexOf('--' + n) >= 0;
function arg(name, def) { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; }
const HEADFUL = has('headful');
const PORT = parseInt(arg('port', '10954'), 10);

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[drv] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) {
    if (fs.existsSync(c)) return c;
  }
  console.error('[drv] ブラウザが見つかりません'); process.exit(2);
}
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        let u = decodeURIComponent(req.url.split('?')[0]);
        if (u === '/') u = '/index.html';
        const fp = path.join(ROOT, u);
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end('404'); return; }
        res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.statusCode = 500; res.end('500'); }
    });
    srv.on('error', reject);
    srv.listen(port, () => resolve(srv));
  });
}
const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? '  PASS' : '  FAIL') + ' ' + name + (detail ? '  — ' + detail : ''));
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const puppeteer = loadPuppeteer();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  const base = 'http://localhost:' + PORT + '/';
  const browser = await puppeteer.launch({
    executablePath: findBrowser(), headless: !HEADFUL, userDataDir: makeProfile('df_start_'),
    args: ['--no-sandbox', '--mute-audio'],
  });
  const pageErrors = [];
  const STALE = String(Date.now() - 2 * 3600 * 1000);
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => pageErrors.push(String(e && e.message || e)));
    /* 同じオリジンの空ページ (404) で localStorage / sessionStorage を仕込む。audio.js を読まないので時刻は上書きされない */
    const prime = async (seen, townOff) => {
      await page.goto(base + '__prime__', { waitUntil: 'load' });
      await page.evaluate((v, t) => {
        if (v === null) localStorage.removeItem('dfLastSeenAt'); else localStorage.setItem('dfLastSeenAt', v);
        if (t) sessionStorage.setItem('dragonfighters.townOff', '1');
      }, seen, !!townOff);
    };
    const landed = async () => { await sleep(2500); return page.evaluate(() => location.pathname.split('/').pop()); };

    await prime(null, true);
    await page.goto(base + 'tavern.html?startguard=force', { waitUntil: 'load' });
    const s1 = await landed();
    const s1t = await page.evaluate(() => sessionStorage.getItem('dragonfighters.townOff'));
    check('(S1) 外から直に酒場 → タイトルへ・?town=0 の写しは消える', s1 === 'title.html' && s1t === null, JSON.stringify({ at: s1, townOff: s1t }));

    await page.goto(base + 'world.html', { waitUntil: 'load' }); await sleep(1000);
    await page.evaluate(() => { location.href = 'tavern.html?startguard=force'; });
    const s2 = await landed();
    check('(S2) ゲーム内の移動 (world → 酒場) → 酒場のまま', s2 === 'tavern.html', s2);

    await page.evaluate((v) => { addEventListener('pagehide', () => localStorage.setItem('dfLastSeenAt', v)); }, STALE);
    await page.reload({ waitUntil: 'load' });
    const s4 = await landed();
    check('(S4) 再読み込み (時刻が古くても) → 酒場のまま', s4 === 'tavern.html', s4);

    await prime(STALE);
    await page.goto(base + 'tavern.html?startguard=force', { waitUntil: 'load', referer: base + 'world.html' });
    const s3 = await landed();
    check('(S3) referrer はゲームでも 30 分以上空いている → タイトルへ', s3 === 'title.html', s3);

    await prime(STALE);
    await page.goto(base + 'tavern.html?startguard=0', { waitUntil: 'load' });
    const s5 = await landed();
    check('(S5) ?startguard=0 → 外から・古くても酒場のまま', s5 === 'tavern.html', s5);

    await prime(STALE);
    await page.goto(base + 'tavern.html', { waitUntil: 'load' });
    const s6 = await landed();
    check('(S6) 検証ツールが素の tavern.html を開く → 酒場のまま', s6 === 'tavern.html', s6);

    await prime(STALE);
    await page.goto(base + 'tavern.html?startguard=force', { waitUntil: 'load', referer: base + 'title.html' });
    const s7 = await landed();
    check('(S7) タイトルが酒場を選んだ (?town=0 の撤退路) → 酒場のまま', s7 === 'tavern.html', s7);

    await prime(null);
    await page.goto(base + 'title.html?title=0', { waitUntil: 'load' });
    const s8 = await landed();
    check('(S8) タイトルの行き先は world.html', s8 === 'world.html', s8);

    check('(Z1) pageerror 0', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));

    /* ===== ダンジョン (index.html = 公開 URL のトップ) も同じ共通判定 (js/start-guard.js) が効く =====
       index.html は「留まる」と本体 (audio.js + ゲーム本体) が丸ごと動くので、別タブ (idxPage) で
       別の pageerror 入れ物 (idxErrors) を使う。本体の初期化は本プローブの対象外 (Z2 は redirect 経路だけ見る)。 */
    const idxPage = await browser.newPage();
    const idxErrors = [];
    idxPage.on('pageerror', e => idxErrors.push(String(e && e.message || e)));
    const primeIdx = async (seen, townOff) => {
      await idxPage.goto(base + '__prime__', { waitUntil: 'load' });
      await idxPage.evaluate((v, t) => {
        if (v === null) localStorage.removeItem('dfLastSeenAt'); else localStorage.setItem('dfLastSeenAt', v);
        if (t) sessionStorage.setItem('dragonfighters.townOff', '1');
      }, seen, !!townOff);
    };
    const landedIdx = async () => { await sleep(2500); return idxPage.evaluate(() => location.pathname.split('/').pop()); };
    const redirectErrors = [];

    /* (I1) 外から直に index.html → タイトルへ・?town=0 の写しは消える (redirect 経路なので本体は動かない) */
    idxErrors.length = 0;
    await primeIdx(null, true);
    await idxPage.goto(base + 'index.html?startguard=force', { waitUntil: 'load', timeout: 60000 });
    const i1 = await landedIdx();
    const i1t = await idxPage.evaluate(() => sessionStorage.getItem('dragonfighters.townOff'));
    redirectErrors.push(...idxErrors);
    check('(I1) 外から直に index.html → タイトルへ・?town=0 の写しは消える', i1 === 'title.html' && i1t === null, JSON.stringify({ at: i1, townOff: i1t }));

    /* (I2) 酒場から index.html (referrer = tavern・時刻が新しい) → ダンジョンのまま。本体が丸ごと動く (pageerror は Z2 では見ない) */
    await primeIdx(String(Date.now()));
    await idxPage.goto(base + 'index.html?startguard=force', { waitUntil: 'load', timeout: 60000, referer: base + 'tavern.html' });
    const i2 = await landedIdx();
    check('(I2) 酒場から index.html (referrer あり・時刻が新しい) → ダンジョンのまま', i2 === 'index.html', i2);

    /* (I3) referrer はゲームでも 30 分以上空いている → タイトルへ (redirect 経路) */
    idxErrors.length = 0;
    await primeIdx(STALE);
    await idxPage.goto(base + 'index.html?startguard=force', { waitUntil: 'load', timeout: 60000, referer: base + 'tavern.html' });
    const i3 = await landedIdx();
    redirectErrors.push(...idxErrors);
    check('(I3) referrer はゲームでも 30 分以上空いている → タイトルへ', i3 === 'title.html', i3);

    /* (I4) ?startguard=0 → 外から・古くても ダンジョンのまま */
    await primeIdx(STALE);
    await idxPage.goto(base + 'index.html?startguard=0', { waitUntil: 'load', timeout: 60000 });
    const i4 = await landedIdx();
    check('(I4) ?startguard=0 → 外から・古くても ダンジョンのまま', i4 === 'index.html', i4);

    /* (I5) クエリ無しの素の index.html + 検証ツール (navigator.webdriver) → ダンジョンのまま (既存の index 直開き検証を壊さない) */
    await primeIdx(STALE);
    await idxPage.goto(base + 'index.html', { waitUntil: 'load', timeout: 60000 });
    const i5 = await landedIdx();
    check('(I5) 検証ツールが素の index.html を開く → ダンジョンのまま', i5 === 'index.html', i5);

    await idxPage.close();
    check('(Z2) index 直開き→タイトル の経路 (I1/I3) で pageerror 0', redirectErrors.length === 0, redirectErrors.slice(0, 3).join(' | '));
  } finally {
    await browser.close(); srv.close();
  }
  const bad = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - bad}/${results.length} PASS`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
