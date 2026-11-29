#!/usr/bin/env node
/*
 * probe_mp3_bgm_restore.js — #88 で廃止した mp3 BGM 層の復旧 (2026-11-29 依頼者決裁) の確認。
 *
 * 測るもの:
 *   §A 音層     (A1) __bgmFileIds() に 11 曲すべて在る / (A2) playBgm(mp3 id) で __bgmFileState().id がその id に
 *               / (A3) mp3→synth→mp3 の切替で相互排他 (synth へ移ると fileState.id=null・__bgmTrack().name=synth)
 *               / (A4) 衝突 id "title" は mp3 が勝つ (mp3 優先の仕様) / (A5) 闇市 plaza は synth のまま (mp3 無し)
 *   §B ファイル (B1) 11 曲の src がすべて HTTP 200 (404 だと無音になるため)
 *   §Z          (Z1) pageerror 0
 * 使い方: node tools/probe_mp3_bgm_restore.js [--headful] [--port 10747]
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
const PORT = parseInt(arg('port', '10747'), 10);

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
        res.setHeader('Cache-Control', 'no-store');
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

const EXPECT_IDS = ['dungeon_normal','dungeon_climax','boss_battle','pharaxus_stage','title','town','tavern_room','world','mine_entrance','mine_depths','mine_boss'];

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[drv] serving ' + ROOT + '  :' + PORT);

  const profile = makeProfile('df_mp3_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL, userDataDir: profile,
    args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--mute-audio'],
  });
  const pageErrors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => pageErrors.push(String(e && e.message || e)));
    await page.goto('http://localhost:' + PORT + '/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction('!!(window.GameAudio && GameAudio.__bgmFileIds)', { timeout: 15000 });
    const res = await page.evaluate(async () => {
      const A = window.GameAudio;
      try { A.unlock(); } catch (e) {}
      await new Promise(r => setTimeout(r, 120));
      const ids = A.__bgmFileIds();
      A.playBgm('dungeon_normal');
      const afterMp3 = A.__bgmFileState();
      A.playBgm('explore');
      await new Promise(r => setTimeout(r, 60));
      const afterSynth = { file: A.__bgmFileState(), track: A.__bgmTrack() };
      A.playBgm('title');
      const afterTitle = A.__bgmFileState();
      A.playBgm('tavern_room');
      const afterTavern = A.__bgmFileState();
      A.playBgm('plaza');
      await new Promise(r => setTimeout(r, 60));
      const afterPlaza = { file: A.__bgmFileState(), track: A.__bgmTrack() };
      return { ids, files: A.__bgmFiles(), afterMp3, afterSynth, afterTitle, afterTavern, afterPlaza };
    });

    const missing = EXPECT_IDS.filter(id => res.ids.indexOf(id) < 0);
    check('(A1) __bgmFileIds() に 11 曲すべて在る', missing.length === 0 && res.ids.length === 11, 'n=' + res.ids.length + (missing.length ? ' missing=' + missing.join(',') : ''));
    check('(A2) playBgm("dungeon_normal") で mp3 が選ばれる', res.afterMp3.id === 'dungeon_normal', 'fileState.id=' + res.afterMp3.id);
    check('(A3) synth へ移ると mp3 停止 + 合成曲が鳴る', res.afterSynth.file.id === null && res.afterSynth.track.name === 'explore',
          'fileId=' + res.afterSynth.file.id + ' track=' + res.afterSynth.track.name);
    check('(A4) 衝突 id "title" は mp3 が勝つ (優先)', res.afterTitle.id === 'title', 'fileState.id=' + res.afterTitle.id);
    check('(A4b) playBgm("tavern_room") で酒場 mp3', res.afterTavern.id === 'tavern_room', 'fileState.id=' + res.afterTavern.id);
    check('(A5) 闇市 plaza は synth のまま (mp3 無し)', res.afterPlaza.file.id === null && res.afterPlaza.track.name === 'plaza',
          'fileId=' + res.afterPlaza.file.id + ' track=' + res.afterPlaza.track.name);

    const bad = [];
    for (const f of res.files) {
      const r = await page.evaluate(async (src) => {
        try { const resp = await fetch(src, { method: 'GET' }); return resp.status; } catch (e) { return -1; }
      }, f.src);
      if (r !== 200) bad.push(f.id + '=' + r);
    }
    check('(B1) 11 曲の src が HTTP 200 (404 なし)', bad.length === 0, bad.length ? 'bad=' + bad.join(',') : 'all 200');

    check('(Z1) pageerror 0', pageErrors.length === 0, pageErrors.length ? pageErrors.slice(0, 3).join(' | ') : 'none');
  } catch (e) {
    check('driver 実行', false, String(e && e.message || e));
  } finally {
    await browser.close();
    srv.close();
  }
  const failed = results.filter(r => !r.ok).length;
  console.log('\n  ' + results.length + '/' + (results.length) + '  PASSED ' + (results.length - failed) + '   FAILED ' + failed);
  process.exit(failed ? 1 : 0);
})();
