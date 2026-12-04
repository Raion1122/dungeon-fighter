#!/usr/bin/env node
/*
 * probe_bgm_leave_stop.js — 画面を離れるときの BGM 停止 (2026-12-04) の確認。
 *
 *   不具合: 酒場からフィールドマップへ移っても酒場の曲が聞こえ続ける。
 *   直し方: audio.js が beforeunload / pagehide でそのページの BGM を止め、
 *           戻る/進むでページが丸ごと復元されたとき (pageshow.persisted) は鳴らし直す。撤退 ?bgmleave=0。
 *
 * 測るもの:
 *   (A1) 酒場で unlock 後に tavern_room が鳴っている (前提)
 *   (A2) beforeunload を送ると mp3 が止まる (__bgmFileState().id = null・paused = true)・最後に頼んだ曲は残る
 *   (A3) pageshow(persisted) を送ると同じ曲が鳴り直す
 *   (A4) ?bgmleave=0 では beforeunload で止まらない (撤退の腕)
 *   (A5) 実遷移: 酒場 → world.html → 戻る。world では酒場の曲を頼んでいない / 戻った酒場では酒場の曲が鳴る
 *   (Z1) pageerror 0
 * 使い方: node tools/probe_bgm_leave_stop.js [--headful] [--port 10951]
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
const PORT = parseInt(arg('port', '10951'), 10);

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
const STATE = () => ({ path: location.pathname, file: GameAudio.__bgmFileState(), last: GameAudio.__lastBgmRequest() });

(async () => {
  const puppeteer = loadPuppeteer();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  const base = 'http://localhost:' + PORT + '/';
  const browser = await puppeteer.launch({
    executablePath: findBrowser(), headless: !HEADFUL, userDataDir: makeProfile('df_bgmleave_'),
    args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--mute-audio'],
  });
  const pageErrors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => pageErrors.push(String(e && e.message || e)));
    const openTavern = async (q) => {
      await page.goto(base + 'tavern.html' + (q || ''), { waitUntil: 'load' });
      await page.waitForFunction('!!(window.GameAudio && GameAudio.__lastBgmRequest)', { timeout: 20000 });
      await page.mouse.click(5, 5); await sleep(1500);
    };

    // §A1〜A3 酒場で鳴らす → 離れる合図 → 復元の合図
    await openTavern('');
    const a1 = await page.evaluate(STATE);
    check('(A1) 酒場で unlock 後に tavern_room が鳴っている', a1.file.id === 'tavern_room' && a1.file.paused === false, JSON.stringify(a1.file));
    const a2 = await page.evaluate(() => { window.dispatchEvent(new Event('beforeunload')); return { file: GameAudio.__bgmFileState(), last: GameAudio.__lastBgmRequest() }; });
    check('(A2) beforeunload で mp3 が止まる・最後に頼んだ曲は残る', a2.file.id === null && a2.file.paused === true && a2.last === 'tavern_room', JSON.stringify(a2));
    const a3 = await page.evaluate(async () => {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      await new Promise(r => setTimeout(r, 300));
      return GameAudio.__bgmFileState();
    });
    check('(A3) pageshow(persisted) で同じ曲が鳴り直す', a3.id === 'tavern_room' && a3.paused === false, JSON.stringify(a3));

    // §A4 撤退の腕
    await openTavern('?bgmleave=0');
    const a4 = await page.evaluate(() => { window.dispatchEvent(new Event('beforeunload')); return { on: GameAudio.__leaveStopOn(), file: GameAudio.__bgmFileState() }; });
    check('(A4) ?bgmleave=0 では beforeunload で止まらない', a4.on === false && a4.file.id === 'tavern_room' && a4.file.paused === false, JSON.stringify(a4));

    // §A5 実遷移: 酒場 → world → 戻る
    await openTavern('');
    await page.evaluate(() => { location.href = 'world.html'; });
    await page.waitForFunction("location.pathname.endsWith('world.html') && !!(window.GameAudio && GameAudio.__lastBgmRequest)", { timeout: 20000 });
    await sleep(800);
    const w = await page.evaluate(STATE);
    check('(A5a) world では酒場の曲を頼んでいない (頼むのは world)', w.last === 'world' && w.file.id !== 'tavern_room', JSON.stringify(w));
    await page.goBack({ waitUntil: 'load' });
    await page.waitForFunction("location.pathname.endsWith('tavern.html') && !!(window.GameAudio && GameAudio.__lastBgmRequest)", { timeout: 20000 });
    await page.mouse.click(5, 5); await sleep(1200);
    const back = await page.evaluate(STATE);
    check('(A5b) 戻った酒場では酒場の曲 (tavern_room) が鳴る', back.file.id === 'tavern_room' && back.file.paused === false, JSON.stringify(back));

    check('(Z1) pageerror 0', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
  } finally {
    await browser.close(); srv.close();
  }
  const bad = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - bad}/${results.length} PASS`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
