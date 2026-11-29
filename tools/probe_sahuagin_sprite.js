#!/usr/bin/env node
/*
 * probe_sahuagin_sprite.js — サハギン / サハギンの長の新スプライト (codex1 描き下ろし) が
 *   戦闘画面の敵スプライトと 魔物図鑑のサムネイルの両方で出ることを実機 (headless Chrome) で観測する。
 *
 *   戦闘画面: index.html を開いて ENEMY_TYPES.sahuagin / sahuaginChieftain の def を読み、
 *     createEnemyDom / updateEnemyAnim と**同一の CSS** で敵スプライト要素を組んで screenshot。
 *     walk 行 (row2) と attack 行 (row3) を両方描く。sprite が ?v=2・画像の実寸 576x480 を確認。
 *   魔物図鑑: tavern.html に localStorage の図鑑記録を仕込み、renderBestiaryPanel を呼んで
 *     本物の bestiaryPortraitHtml が描いた row0/frame0 のサムネイルを screenshot。
 *
 * 使い方: node tools/probe_sahuagin_sprite.js [--headful] [--port 10771]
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
const PORT = parseInt(arg('port', '10771'), 10);
const OUTDIR = path.join(ROOT, 'build_sah');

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
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? '  PASS' : '  NOTE') + ' ' + name + (detail ? '  — ' + detail : ''));
}

// ブラウザ内: def から戦闘と同じ CSS で敵スプライト要素を組み、walk/attack を並べて container へ。
function BATTLE_RENDER() {
  function readDef(key) {
    try { return (typeof ENEMY_TYPES !== 'undefined') ? ENEMY_TYPES[key] : null; } catch (e) { return null; }
  }
  const defs = { sahuagin: readDef('sahuagin'), sahuaginChieftain: readDef('sahuaginChieftain') };
  const host = document.createElement('div');
  host.id = '__sahProbe';
  host.style.cssText = 'position:fixed;left:0;top:0;z-index:999999;background:#2a3340;'
    + 'padding:18px;display:flex;align-items:flex-end;gap:24px;';
  const out = {};
  function cell(def, row, frameIdx) {
    const scale = def.displaySize / def.frameW;
    const dsw = Math.round(def.frameW * scale), dsh = Math.round(def.frameH * scale);
    const el = document.createElement('div');
    el.style.cssText = 'image-rendering:pixelated;'
      + 'width:' + dsw + 'px;height:' + dsh + 'px;'
      + "background-image:url('" + def.sprite + "');"
      + 'background-repeat:no-repeat;'
      + 'background-size:' + Math.round(def.sheetW * scale) + 'px ' + Math.round(def.sheetH * scale) + 'px;'
      + 'background-position:' + (-frameIdx * dsw) + 'px ' + (-row * dsh) + 'px;';
    return el;
  }
  ['sahuagin', 'sahuaginChieftain'].forEach(function (k) {
    const d = defs[k];
    if (!d) { out[k] = null; return; }
    const grp = document.createElement('div');
    grp.style.cssText = 'display:flex;align-items:flex-end;gap:10px;';
    grp.appendChild(cell(d, 2, 0));   // walk (chase) 行 1 コマ目
    grp.appendChild(cell(d, 3, 2));   // attack 行 3 コマ目 (銛突き)
    host.appendChild(grp);
    out[k] = { sprite: d.sprite, displaySize: d.displaySize, sheetW: d.sheetW, sheetH: d.sheetH };
  });
  document.body.appendChild(host);
  return out;
}

async function imageMeta(page, url) {
  return await page.evaluate((u) => new Promise((res) => {
    const im = new Image();
    im.onload = () => res({ ok: true, w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => res({ ok: false, w: 0, h: 0 });
    im.src = u;
  }), url);
}

function SEED_BESTIARY() {
  var por = function (sprite) {
    return { sprite: sprite, frameW: 96, frameH: 96, cols: 6, rowOffset: 0, sheetW: 576, sheetH: 480 };
  };
  var rec = {
    sahuagin: { name: 'サハギン', flavor: '沈んだ船に巣喰い、三叉の銛で獲物を貫く海の魚人',
      por: por('assets/sahuagin_anim.png?v=2'), seen: 3, slain: 2, lore: false },
    sahuaginChieftain: { name: 'サハギンの長', flavor: '海蝕洞の祭壇を守る、鱗に覆われた魚人の長',
      por: por('assets/sahuaginChieftain_anim.png?v=2'), seen: 1, slain: 1, lore: true,
      cr: '', traits: '', skill: '歴史' },
  };
  try { localStorage.setItem('dragonfighters.bestiary', JSON.stringify(rec)); } catch (e) {}
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[drv] serving ' + ROOT + '  :' + PORT);
  if (!fs.existsSync(OUTDIR)) fs.mkdirSync(OUTDIR, { recursive: true });

  const profile = makeProfile('df_sahspr_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 12) pageerr.push(e.message); });
  await page.setViewport({ width: 1100, height: 760 });

  try {
    // ── 戦闘画面 ──────────────────────────────────────────────
    console.log('[戦闘画面] index.html の敵 def を読んで戦闘と同じ CSS で描画');
    await page.goto('http://localhost:' + PORT + '/index.html?dev=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES.sahuagin && ENEMY_TYPES.sahuaginChieftain", { timeout: 30000 });
    const defs = await page.evaluate(BATTLE_RENDER);
    check('サハギンの def が読めた', defs.sahuagin && defs.sahuaginChieftain,
      defs.sahuagin ? ('sprite=' + defs.sahuagin.sprite + ' / chief sprite=' + (defs.sahuaginChieftain || {}).sprite) : 'def 無し');
    check('サハギンの sprite が ?v=2 (キャッシュ更新)',
      defs.sahuagin && /sahuagin_anim\.png\?v=2/.test(defs.sahuagin.sprite)
      && defs.sahuaginChieftain && /sahuaginChieftain_anim\.png\?v=2/.test(defs.sahuaginChieftain.sprite),
      defs.sahuagin ? (defs.sahuagin.sprite + ' | ' + defs.sahuaginChieftain.sprite) : '');
    const m1 = await imageMeta(page, 'http://localhost:' + PORT + '/assets/sahuagin_anim.png?v=2');
    const m2 = await imageMeta(page, 'http://localhost:' + PORT + '/assets/sahuaginChieftain_anim.png?v=2');
    check('サハギンの画像が 576x480 で読める', m1.ok && m1.w === 576 && m1.h === 480, JSON.stringify(m1));
    check('サハギンの長の画像が 576x480 で読める', m2.ok && m2.w === 576 && m2.h === 480, JSON.stringify(m2));
    await sleep(400);
    const hostBox = await page.evaluate(() => {
      const el = document.getElementById('__sahProbe');
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    });
    await page.screenshot({ path: path.join(OUTDIR, 'battle_sahuagin.png'),
      clip: { x: hostBox.x, y: hostBox.y, width: Math.min(hostBox.w, 1100), height: Math.min(hostBox.h, 760) } });
    console.log('  -> build_sah/battle_sahuagin.png (左: サハギン walk+attack / 右: 長 walk+attack)');

    // ── 魔物図鑑 ──────────────────────────────────────────────
    console.log('[魔物図鑑] tavern.html に図鑑記録を仕込んで本物のパネルを描く');
    await page.evaluate(SEED_BESTIARY);
    await page.goto('http://localhost:' + PORT + '/tavern.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("window.DFBestiary && typeof renderBestiaryPanel === 'function'", { timeout: 30000 });
    const shown = await page.evaluate(() => {
      try {
        renderBestiaryPanel();
        const ov = document.getElementById('bestiaryOverlay');
        if (ov) ov.classList.add('show');
        const body = document.getElementById('bestiaryBody');
        const imgs = body ? body.querySelectorAll("[style*='background-image']").length : 0;
        const txt = body ? body.textContent : '';
        return { imgs: imgs, hasSah: /サハギン/.test(txt) };
      } catch (e) { return { err: String(e) }; }
    });
    check('図鑑パネルにサハギンのサムネイルが出た', shown && shown.imgs >= 2 && shown.hasSah, JSON.stringify(shown));
    await sleep(400);
    const ovBox = await page.evaluate(() => {
      const el = document.getElementById('bestiaryInner') || document.getElementById('bestiaryOverlay');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    });
    if (ovBox && ovBox.w > 0) {
      await page.screenshot({ path: path.join(OUTDIR, 'bestiary_sahuagin.png'),
        clip: { x: Math.max(0, ovBox.x), y: Math.max(0, ovBox.y),
                width: Math.min(ovBox.w, 1100), height: Math.min(ovBox.h, 760) } });
    } else {
      await page.screenshot({ path: path.join(OUTDIR, 'bestiary_sahuagin.png') });
    }
    console.log('  -> build_sah/bestiary_sahuagin.png');

    check('ページエラー 0 件', pageerr.length === 0, pageerr.join(' | '));
  } catch (e) {
    console.error('[drv] 失敗: ' + (e && e.stack || e));
    check('ドライバ完走', false, String(e));
  } finally {
    await browser.close();
    srv.close();
  }

  const pass = results.filter(r => r.ok).length;
  console.log('\n==== ' + pass + '/' + results.length + ' PASS ====');
  process.exit(results.every(r => r.ok) ? 0 : 1);
})();
