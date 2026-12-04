#!/usr/bin/env node
/*
 * probe_footsteps.js — 歩くときの足音 (2026-12-04) の確認。
 *
 *   追加: フィールドマップ (world.html) = 草 / 港町 (town.html) = 石畳 / 酒場 (tavern.html) = 木の床 の足音。
 *         歩行コマが 0 と 3 に変わった瞬間に audio.js の GameAudio.playStep(surface) を呼ぶ。
 *         素材は Kenney Impact Sounds (CC0) の footstep_*。乱数は引かない。撤退 ?footstep=0。
 *
 * 測るもの (各ページ: 最初のクリックで音を有効化 → 足音の素材 4 本が読み込み済み → 歩かせる):
 *   (W1/T1/V1) 足音の素材 4 本が読み込まれる (town / world は SFX の台帳を自分で読まないので prepareSteps の確認)
 *   (W2/T2/V2) 歩くと足音が 2 回以上鳴る・面の素材が正しい (world=step_grass / town=step_stone / tavern=step_wood)
 *   (W3)       止まっているあいだは鳴らない (歩き終えて 1 秒で増えない)
 *   (F1)       ?footstep=0 の world: 歩いても 1 回も鳴らない
 *   (Z1)       pageerror 0
 * ⛔ 音量・聞こえ方は測らない (実機で確認する)。
 * 使い方: node tools/probe_footsteps.js [--headful] [--port 10953]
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
const PORT = parseInt(arg('port', '10953'), 10);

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
const STEP = () => GameAudio.__stepState();

/* 歩ける遠めのタイルを探して walkTo する (town / tavern)。歩き始めたら true */
const WALK_TILE = (apiName) => {
  const api = window[apiName]; const h = api.heroTile();
  const offs = [];
  for (let d = 6; d >= 3; d--) for (const [dc, dr] of [[d,0],[-d,0],[0,d],[0,-d],[d,d],[-d,-d],[d,-d],[-d,d]]) offs.push([dc, dr]);
  for (const [dc, dr] of offs) { if (api.walkTo(h.c + dc, h.r + dr)) return { from: h, to: { c: h.c + dc, r: h.r + dr } }; }
  return null;
};
/* world: 今いる拠点から隣でない拠点へ (見つからなければ何でも) */
const WALK_WORLD = () => {
  const here = __world.heroNode();
  for (const id of ['temple', 'phlan', 'mine', 'forest']) {
    if (id !== here && __world.goToNode(id) !== false) return { from: here, to: id };
  }
  return null;
};

(async () => {
  const puppeteer = loadPuppeteer();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  const base = 'http://localhost:' + PORT + '/';
  const browser = await puppeteer.launch({
    executablePath: findBrowser(), headless: !HEADFUL, userDataDir: makeProfile('df_steps_'),
    args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--mute-audio'],
  });
  const pageErrors = [];
  try {
    const open = async (file, ready) => {
      const page = await browser.newPage();
      page.on('pageerror', e => pageErrors.push(file + ': ' + String(e && e.message || e)));
      await page.goto(base + file, { waitUntil: 'load' });
      await page.waitForFunction('!!(window.GameAudio && GameAudio.__stepState) && ' + ready, { timeout: 30000 });
      await page.evaluate(() => GameAudio.unlock());   // 最初のクリックの代わり (クリック位置で歩き出させないため)
      return page;
    };
    const waitLoaded = async (page, surface) => {
      try { await page.waitForFunction((s) => GameAudio.__stepState().loaded[s] >= 4, { timeout: 15000 }, surface); } catch (e) {}
      return page.evaluate(STEP);
    };
    const walkAndMeasure = async (page, walker, apiArg, movingFn) => {
      const s0 = await page.evaluate(STEP);
      const w = await page.evaluate(walker, apiArg);
      await sleep(400);
      try { await page.waitForFunction(movingFn, { timeout: 15000, polling: 100 }); } catch (e) {}
      const s1 = await page.evaluate(STEP);
      await sleep(1000);
      const s2 = await page.evaluate(STEP);
      return { w, s0, s1, s2 };
    };

    // §world (草)
    {
      const page = await open('world.html?roadevent=0', '!!window.__world');
      const L = await waitLoaded(page, 'grass');
      check('(W1) world: 草の足音 4 本が読み込まれる (prepareSteps)', L.on && L.manifest && L.loaded.grass === 4, JSON.stringify(L));
      const m = await walkAndMeasure(page, WALK_WORLD, null, '!__world.isMoving()');
      check('(W2) world: 歩くと草の足音が 2 回以上鳴る', m.w && m.s1.played - m.s0.played >= 2 && m.s1.lastId === 'step_grass',
        JSON.stringify({ walk: m.w, played: m.s1.played - m.s0.played, last: m.s1.lastFile, rate: m.s1.lastRate }));
      check('(W3) world: 止まっているあいだは鳴らない', m.s2.played === m.s1.played, JSON.stringify({ after: m.s1.played, later: m.s2.played }));
      await page.close();
    }
    // §town (石畳)
    {
      const page = await open('town.html', '!!window.__town');
      const L = await waitLoaded(page, 'stone');
      check('(T1) town: 石畳の足音 4 本が読み込まれる (prepareSteps)', L.on && L.manifest && L.loaded.stone === 4, JSON.stringify(L));
      const m = await walkAndMeasure(page, WALK_TILE, '__town', '!__town.isMoving()');
      check('(T2) town: 歩くと石畳の足音が 2 回以上鳴る', m.w && m.s1.played - m.s0.played >= 2 && m.s1.lastId === 'step_stone',
        JSON.stringify({ walk: m.w, played: m.s1.played - m.s0.played, last: m.s1.lastFile, rate: m.s1.lastRate }));
      await page.close();
    }
    // §tavern (木の床)
    {
      const page = await open('tavern.html', '!!window.__TAVERN_TV');
      const L = await waitLoaded(page, 'wood');
      check('(V1) tavern: 木の床の足音 4 本が読み込まれる', L.on && L.manifest && L.loaded.wood === 4, JSON.stringify(L));
      const m = await walkAndMeasure(page, WALK_TILE, '__TAVERN_TV', '!__TAVERN_TV.isMoving()');
      check('(V2) tavern: 歩くと木の床の足音が 2 回以上鳴る', m.w && m.s1.played - m.s0.played >= 2 && m.s1.lastId === 'step_wood',
        JSON.stringify({ walk: m.w, played: m.s1.played - m.s0.played, last: m.s1.lastFile, rate: m.s1.lastRate }));
      await page.close();
    }
    // §撤退
    {
      const page = await open('world.html?roadevent=0&footstep=0', '!!window.__world');
      await sleep(1500);
      const m = await walkAndMeasure(page, WALK_WORLD, null, '!__world.isMoving()');
      check('(F1) ?footstep=0: 歩いても鳴らない', m.w && m.s1.on === false && m.s1.played === 0, JSON.stringify({ walk: m.w, st: m.s1 }));
      await page.close();
    }
    check('(Z1) pageerror 0', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
  } finally {
    await browser.close(); srv.close();
  }
  const bad = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - bad}/${results.length} PASS`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
