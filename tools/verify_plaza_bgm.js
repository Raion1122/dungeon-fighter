#!/usr/bin/env node
/*
 * verify_plaza_bgm.js — ①闇市ダークアンビエント (2026-11-26 開発会議) の受入
 *
 * 測るもの (実 Chrome + OfflineAudioContext・経路 B = 実際に鳴っている層):
 *   ⚠ 2026-11-29 (cee74c8) で #88 が廃した mp3 BGM 層を復旧した。酒場 (tavern.html) 自身の BGM は
 *     合成 'tavern' ではなく **mp3 'tavern_room' (assets/bgm/酒場.mp3)** を鳴らす。闇市 (plaza) だけは
 *     mp3 が無く合成のまま (依頼者指定)。だから「今鳴っている曲」は mp3 層 (__bgmFileState().id) と
 *     合成層 (__bgmTrack().name) の **どちらか**を見る = playing() ヘルパで両層を畳んで測る。
 *   §0 方針P  (0a) __bgmTrackIds() に 'plaza' が在る (12 曲) / (0b) __renderBgmOffline('plaza',12) が resolve・無音でない
 *             (-40dBFS 超) / (0c) plaza の lead が他の全曲と不一致 (流用取り違え検出) /
 *             (0d) 闇市は合成 = __bgmFileIds() に 'plaza' が無く、闇市を開いても /assets/bgm/ を新たに要求しない
 *             (⚠ 酒場自身の mp3 'tavern_room' = 酒場.mp3 は正当に要求する。旧「全要求 0 件」は #88 当時の姿)
 *   §1 切替   tavern.html で pointerdown → (1a) 酒場 mp3 (tavern_room) / __plazaTV.openPlazaScreen() → (1b) plaza (合成) /
 *             __plazaTV.closePlaza() → (1c) 酒場 mp3 (tavern_room) へ戻る (経路 B = playing())
 *   §2 撤退   ?plazabgm=0 で開いても (2a) 闇市でも酒場 mp3 (tavern_room) のまま (mp3 の酒場曲へ戻す)
 *   §9        (9a) pageerror 0
 *
 * ⚠ headless で経路 B を取るため autoplay 解除 + mute (index の既存ドライバと同じ)。
 *   ⚠ unlock() は pointerdown でしか true にならない (K3)。openPlazaScreen を pointerdown の後に呼ぶ。
 *   exit: 0 = 全緑 / 1 = 赤あり / 2 = puppeteer/Chrome 無し
 *
 * 使い方: node tools/verify_plaza_bgm.js   [--headful] [--port 10607] [--browser <chrome>]
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : d; };
const flag = (n) => argv.includes('--' + n);
const HEADFUL = flag('headful');
const PORT = parseInt(arg('port', '10607'), 10);

function loadPuppeteer() {
  const tried = [];
  try { return require('puppeteer-core'); } catch (e) { tried.push('puppeteer-core'); }
  const scratch = path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core');
  try { return require(scratch); } catch (e) { tried.push(scratch); }
  console.error('[drv] puppeteer-core が見つかりません。試行: ' + tried.join(' / '));
  process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']) {
    if (fs.existsSync(c)) return c;
  }
  console.error('[drv] Chrome が見つかりません。--browser <path> で指定してください。');
  process.exit(2);
}
const MIME = {
  '.html': 'text/html;charset=utf-8', '.js': 'text/javascript;charset=utf-8',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml'
};
function startServer(port) {
  return new Promise((resolve, reject) => {
    const ctx = { port, bgmReqs: [], srv: null };
    ctx.srv = http.createServer((req, res) => {
      try {
        const u = decodeURIComponent(req.url.split('?')[0]);
        if (u.indexOf('/assets/bgm/') >= 0) ctx.bgmReqs.push(u);
        let rel = u.replace(/^\/+/, '');
        if (rel === '') rel = 'index.html';
        const fp = path.join(ROOT, rel);
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end('404'); return; }
        res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.statusCode = 500; res.end('500'); }
    });
    ctx.srv.on('error', reject);
    ctx.srv.listen(port, () => resolve(ctx));
  });
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, ok, detail) {
  results.push({ ok, name });
  console.log('  ' + (ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + detail : ''));
}

async function openTavern(browser, sv, query) {
  const errs = [];
  const page = await browser.newPage();
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:' + sv.port + '/tavern.html' + (query || ''), { waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction('!!window.GameAudio', { timeout: 30000 });
  return { page, errs };
}

(async () => {
  const t0 = Date.now();
  const puppeteer = loadPuppeteer();
  const profile = require('./_pptr_profile')('df_plazabgm_');
  const browserPath = findBrowser();
  console.log('=== verify_plaza_bgm.js ===');
  console.log('[drv] serving ' + ROOT + '  port:' + PORT);
  let sv = null, browser = null;
  try {
    sv = await startServer(PORT);
    browser = await puppeteer.launch({
      executablePath: browserPath, headless: !HEADFUL,
      args: ['--user-data-dir=' + profile, '--no-sandbox', '--disable-dev-shm-usage',
        '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
    });

    // ── §0 / §1: 素の tavern.html ──
    sv.bgmReqs.length = 0;
    const { page, errs } = await openTavern(browser, sv, '');
    const tracks = await page.evaluate(async () => {
      const ga = window.GameAudio;
      const ids = ga.__bgmTrackIds();
      const fileIds = ga.__bgmFileIds();           // ★ mp3 層の在庫 (plaza が居ないこと = 闇市は合成)
      const leads = {}; for (const id of ids) leads[id] = ga.__bgmTrackLead(id);
      let render = { ok: false };
      try {
        const d = await ga.__renderBgmOffline('plaza', 12);
        const s0 = Math.floor(d.length * 0.1); let ss = 0;
        for (let i = s0; i < d.length; i++) ss += d[i] * d[i];
        const rms = Math.sqrt(ss / Math.max(1, d.length - s0));
        render = { ok: true, len: d.length, rmsDb: rms > 0 ? +(20 * Math.log10(rms)).toFixed(2) : -999 };
      } catch (e) { render = { ok: false, err: String(e) }; }
      return { ids, fileIds, leads, render };
    });
    /* ★ playing() = 実際に鳴っている層を畳む。mp3 が鳴っていれば 'mp3:<id>'、合成なら 'synth:<name>'、
     *   どちらも無ければ null。酒場は mp3 'tavern_room'、闇市は合成 'plaza' なので両層を見ないと測れない。 */
    // ── §1-a: pointerdown → 酒場 mp3 (tavern_room) ──
    const downState = await page.evaluate(async () => {
      const w = (ms) => new Promise(r => setTimeout(r, ms));
      const ga = window.GameAudio;
      const playing = () => { const f = ga.__bgmFileState(); if (f && f.id) return 'mp3:' + f.id; const t = ga.__bgmTrack() || {}; return t.name ? 'synth:' + t.name : null; };
      document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      await w(900);
      return { afterDown: playing() };
    });
    // ★ 闇市を開く直前に mp3 要求ログへ印をつける = 開いて以降に /assets/bgm/ を足さない (闇市は合成) ことを測る
    const reqMark = sv.bgmReqs.length;
    // ── §1-b: openPlazaScreen → plaza (合成)、closePlaza → 酒場 mp3 ──
    const seq = await page.evaluate(async () => {
      const w = (ms) => new Promise(r => setTimeout(r, ms));
      const ga = window.GameAudio;
      const playing = () => { const f = ga.__bgmFileState(); if (f && f.id) return 'mp3:' + f.id; const t = ga.__bgmTrack() || {}; return t.name ? 'synth:' + t.name : null; };
      window.__plazaTV.openPlazaScreen(); await w(900); const afterOpen = playing();
      const plazaOpen = window.__plazaTV.plazaOpen();
      window.__plazaTV.closePlaza(); await w(900); const afterClose = playing();
      return { afterOpen, afterClose, plazaOpen };
    });
    const plazaOpenReqs = sv.bgmReqs.slice(reqMark);   // 闇市を開いて以降の /assets/bgm/ 要求 (合成なら 0 件)
    await page.close();

    // ── §2: 撤退 ?plazabgm=0 ──
    const r2 = await openTavern(browser, sv, '?plazabgm=0');
    const seq2 = await r2.page.evaluate(async () => {
      const w = (ms) => new Promise(r => setTimeout(r, ms));
      const ga = window.GameAudio;
      const playing = () => { const f = ga.__bgmFileState(); if (f && f.id) return 'mp3:' + f.id; const t = ga.__bgmTrack() || {}; return t.name ? 'synth:' + t.name : null; };
      document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      await w(900);
      window.__plazaTV.openPlazaScreen(); await w(900); const afterOpen = playing();
      return { afterOpen };
    });
    await r2.page.close();

    const J = (v) => JSON.stringify(v);
    console.log('\n── §0 方針P (合成エンジンの非メタル拡張 = plaza)');
    check('(0a) __bgmTrackIds() に plaza が在る (12 曲)', tracks.ids.indexOf('plaza') >= 0 && tracks.ids.length === 12, J(tracks.ids));
    check('(0b) __renderBgmOffline("plaza",12) が resolve・無音でない (RMS > -40 dBFS)',
      tracks.render.ok && tracks.render.len > 0 && tracks.render.rmsDb > -40, J(tracks.render));
    {
      const L = tracks.leads, p = L.plaza;
      let dup = [];
      for (const id of Object.keys(L)) if (id !== 'plaza' && J(L[id]) === J(p)) dup.push(id);
      check('(0c) plaza の lead が他の全曲と不一致 (流用の取り違え検出)', Array.isArray(p) && p.length > 0 && dup.length === 0, '一致=' + J(dup));
    }
    check('(0d) 闇市は合成 = __bgmFileIds() に plaza が無く、闇市を開いても /assets/bgm/ を新たに要求しない (酒場自身の mp3 は正当)',
      tracks.fileIds.indexOf('plaza') < 0 && plazaOpenReqs.length === 0,
      'mp3 在庫=' + J(tracks.fileIds) + ' / 闇市を開いて以降の mp3 要求=' + J(plazaOpenReqs) + ' / 全 mp3 要求=' + J(sv.bgmReqs));
    console.log('\n── §1 闇市の開閉で切り替わる (経路 B = playing() で両層を畳む)');
    check('(1a) pointerdown 直後は酒場 mp3 (tavern_room)', downState.afterDown === 'mp3:tavern_room', 'playing=' + downState.afterDown);
    check('(1b) 闇市を開くと plaza (合成ダークアンビエント) へ切替', seq.afterOpen === 'synth:plaza' && seq.plazaOpen === true, 'playing=' + seq.afterOpen + ' open=' + seq.plazaOpen);
    check('(1c) 闇市を閉じると酒場 mp3 (tavern_room) へ戻る', seq.afterClose === 'mp3:tavern_room', 'playing=' + seq.afterClose);
    console.log('\n── §2 撤退 ?plazabgm=0');
    check('(2a) ?plazabgm=0 では闇市でも酒場 mp3 (tavern_room) のまま', seq2.afterOpen === 'mp3:tavern_room', 'playing=' + seq2.afterOpen);
    console.log('\n── §9 ページエラー');
    check('(9a) pageerror 0 件', errs.length === 0 && r2.errs.length === 0, [...errs, ...r2.errs].slice(0, 6).join(' | '));
    console.log('\n       [記録] plaza RMS = ' + (tracks.render.rmsDb) + ' dBFS');
  } catch (e) {
    check('(fatal) ドライバが例外なく完走する', false, e.message + '\n' + (e.stack || ''));
  } finally {
    if (browser) await browser.close();
    if (sv) sv.srv.close();
  }
  const failed = results.filter(r => !r.ok);
  console.log('\n──────────────────────────────────────────────');
  console.log('  ' + (results.length - failed.length) + '/' + results.length + ' PASSED   FAILED ' + failed.length
    + '   (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  process.exit(failed.length ? 1 : 0);
})();
