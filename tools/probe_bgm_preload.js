#!/usr/bin/env node
/*
 * probe_bgm_preload.js — よく使う曲の先読み (2026-12-04) の確認。
 *
 *   不具合: 酒場の曲がなかなか始まらない (mp3 の読み込みが最初のクリックの後に始まっていた)。
 *   直し方: audio.js がページが曲を頼んだ時点 (unlock 前) で <audio> に src を入れて読み込みを始める。
 *           対象 = 酒場 / 町 / フィールドマップ / タイトル。町・地図・タイトルでは酒場の曲を link rel=prefetch。
 *           撤退 ?bgmpreload=0。
 *
 * 測るもの:
 *   (P1) 酒場: クリック前から tavern_room を読み込み始めている (srcId=tavern_room・まだ鳴らさない・読み込み済みが進む)
 *   (P2) 酒場: クリックで tavern_room が鳴る (先読みした src のまま = 入れ直していない)
 *   (P3) 町: クリック前に town を読み込み・酒場の曲を prefetch (link[data-df-bgm-prefetch=tavern_room])
 *   (P4) フィールドマップ: クリック前に world を読み込み・酒場の曲を prefetch
 *   (P5) ?bgmpreload=0 の酒場: クリック前は何も読み込まない (従来の姿)
 *   (P6) ダンジョン (index.html): ダンジョンの曲は先読みしない (対象外)
 *   (Z1) pageerror 0
 * 使い方: node tools/probe_bgm_preload.js [--headful] [--port 10952]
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
const PORT = parseInt(arg('port', '10952'), 10);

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
const PRE = () => {
  const s = GameAudio.__bgmPreloadState();
  s.links = Array.from(document.querySelectorAll('link[data-df-bgm-prefetch]')).map(l => l.getAttribute('data-df-bgm-prefetch'));
  return s;
};

(async () => {
  const puppeteer = loadPuppeteer();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  const base = 'http://localhost:' + PORT + '/';
  const browser = await puppeteer.launch({
    executablePath: findBrowser(), headless: !HEADFUL, userDataDir: makeProfile('df_bgmpre_'),
    args: ['--no-sandbox', '--mute-audio'],
  });
  const pageErrors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => pageErrors.push(String(e && e.message || e)));
    const open = async (file) => {
      await page.goto(base + file, { waitUntil: 'load' });
      await page.waitForFunction('!!(window.GameAudio && GameAudio.__bgmPreloadState)', { timeout: 30000 });
      await sleep(2000);
      return page.evaluate(PRE);
    };

    const t = await open('tavern.html');
    check('(P1) 酒場: クリック前から tavern_room を読み込み始めている・まだ鳴らさない',
      t.on === true && t.srcId === 'tavern_room' && t.playing === null && (t.readyState >= 1 || t.bufferedSec > 0), JSON.stringify(t));
    const srcBefore = await page.evaluate(() => GameAudio.__bgmFileState().srcId);
    await page.mouse.click(5, 5); await sleep(400);
    const t2 = await page.evaluate(() => GameAudio.__bgmFileState());
    check('(P2) 酒場: クリックで tavern_room が鳴る (先読みした src のまま)',
      t2.id === 'tavern_room' && t2.paused === false && srcBefore === 'tavern_room' && t2.srcId === 'tavern_room', JSON.stringify(t2));

    const tw = await open('town.html');
    check('(P3) 町: クリック前に town を読み込み・酒場の曲を prefetch',
      tw.srcId === 'town' && tw.playing === null && tw.prefetched.indexOf('tavern_room') >= 0 && tw.links.indexOf('tavern_room') >= 0, JSON.stringify(tw));

    const w = await open('world.html');
    check('(P4) フィールドマップ: クリック前に world を読み込み・酒場の曲を prefetch',
      w.srcId === 'world' && w.playing === null && w.links.indexOf('tavern_room') >= 0, JSON.stringify(w));

    const off = await open('tavern.html?bgmpreload=0');
    check('(P5) ?bgmpreload=0 の酒場: クリック前は何も読み込まない', off.on === false && off.srcId === null && off.readyState === null, JSON.stringify(off));

    const d = await open('index.html');
    const dReq = await page.evaluate(() => GameAudio.__lastBgmRequest());
    check('(P6) ダンジョン: ダンジョンの曲は先読みしない (対象外)', d.srcId === null && d.links.length === 0, JSON.stringify({ d, requested: dReq }));

    check('(Z1) pageerror 0', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
  } finally {
    await browser.close(); srv.close();
  }
  const bad = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - bad}/${results.length} PASS`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
