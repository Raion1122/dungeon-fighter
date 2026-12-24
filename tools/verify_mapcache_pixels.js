#!/usr/bin/env node
/*
 * verify_mapcache_pixels.js — 案A（?mapcache・地図の動かない層の下描き）で見た目が変わらないかを画素で比べる
 * ════════════════════════════════════════════════════════════════════════════════
 *   2026-12-24 追加。描くだけの直しなので、同じ状態を「下描きあり（既定）」と「今の描き方（?mapcache=0 と同じ枝）」で
 *   描いて mapCanvas の画素を 1 つずつ比べる。
 *
 * ■ 比べ方
 *   同じページ・同じ状態のまま、1 回の evaluate の中で
 *     MAPCACHE_ON = true  → renderMap() → getImageData
 *     MAPCACHE_ON = false → renderMap() → getImageData（= ?mapcache=0 の枝そのもの）
 *   を続けて行う。松明のゆらぎ（Date.now）は比べる間だけ同じ時刻に止める。
 *   場面: (s) ノードに入った直後 / (i) カメラが整数の位置 / (f) 小数の位置（歩くときのカメラ）を順に動かす /
 *         (t) 壁のマスを床に変えた直後（下描きの描き直し）/ (p) 部屋の絵を「未着」に戻した直後 / (r) 画面の大きさを変えた後 /
 *         (w) heroAI で実際に歩かせながら（ノードの移り変わりを含む）
 *   そのほか (q) 本物の ?mapcache=0 のページと既定のページで、同じカメラの位置の画素が一致するか。
 *
 * ■ 結果: 場面ごとに「違う画素の数」と「1 画素の色の差の最大（0〜255）」を出す。
 *   使い方: node tools/verify_mapcache_pixels.js [--scen goblin-mine,lizard-swamp,...] [--walk 20]
 * exit 0=合格 / 1=不合格あり / 2=環境不足
 */
'use strict';
const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg  = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1] !== undefined) ? argv[i + 1] : d; };
const PORT = parseInt(arg('port', '9139'), 10);
const URL  = 'http://localhost:' + PORT;
const SCENS = arg('scen', 'goblin-mine,bandits-forest,lizard-swamp,undead-temple,misty-manor,fungal-cave,frost-hold,haigane-ch1,caravan-road').split(',').filter(Boolean);
const WALK = parseInt(arg('walk', '12'), 10);
/* ■ 合格の目盛り (2026-12-24 坂田さんの承認「床の模様の最大 0.5 点のずれを認める」)
 *   画面の点の格子に合わせて貼るので、床・壁の模様は最大 0.5 点ずれる。そこで点ごとの一致ではなく、
 *     (a) 違う点はどれも、今の描き方の絵の 1 点以内 (上下左右斜め) のどこかと同じ色 (差 NB_TOL 以下) であること
 *         = 「ずれ」で説明できない点 (色が変わる・物が消える・1 点を超えるずれ) が無いこと。許すのは画面の NB_PCT % まで
 *     (b) 本物の ?mapcache=0 のページは、今の描き方と 0 点差であること
 *   を合格とする。--strict で前の「点ごとに全部一致」に戻す。 */
const NB_TOL = parseInt(arg('nbtol', '8'), 10);
const NB_PCT = parseFloat(arg('nbpct', '0.1'));
const STRICT = argv.includes('--strict');
const okRow = (r) => STRICT ? r.diffPx === 0 : (r.nbOverPct <= NB_PCT);
const OUT  = arg('out', 'C:/Users/PC_User/AppData/Local/df-duet/logs/20261224-mapcache/pixels.json');

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  console.error('[mc] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[mc] ブラウザが見つかりません'); process.exit(2);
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
        res.setHeader('Cache-Control', 'no-store');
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
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ページの中: 比べる道具を入れる
function installCompare(NB_TOL) {
  const W = window;
  W.__mcCmp = function (label) {
    const realNow = Date.now;
    const T = realNow();
    Date.now = () => T;
    try {
      const w = mapCanvas.width, h = mapCanvas.height;
      MAPCACHE_ON = true;
      renderMap();
      const a = ctx.getImageData(0, 0, w, h).data;
      MAPCACHE_ON = false;
      renderMap();
      const b = ctx.getImageData(0, 0, w, h).data;
      MAPCACHE_ON = true;
      let n = 0, mx = 0, firstAt = null, nbMax = 0, nbOver = 0;
      const dAt = (i, j) => Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2]), Math.abs(a[i + 3] - b[j + 3]));
      for (let i = 0; i < a.length; i += 4) {
        const d = dAt(i, i);
        if (!d) continue;
        n++; if (d > mx) mx = d; if (!firstAt) firstAt = [(i / 4) % w, Math.floor(i / 4 / w)];
        // 1 点以内のずれで説明できるか: 今の描き方の絵の上下左右斜め 1 点のどれかと同じ色 (差 NB_TOL 以下) なら「ずれ」
        const x = (i / 4) % w, y = Math.floor(i / 4 / w);
        let best = d;
        for (let dy = -1; dy <= 1 && best > NB_TOL; dy++) for (let dx = -1; dx <= 1 && best > NB_TOL; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          best = Math.min(best, dAt(i, (yy * w + xx) * 4));
        }
        if (best > nbMax) nbMax = best;
        if (best > NB_TOL) nbOver++;
      }
      // 描けていない (真っ黒一色) を合格にしないため、色の種類の数も控える
      const seen = new Set();
      for (let i = 0; i < a.length; i += 4 * 97) seen.add((a[i] << 16) | (a[i + 1] << 8) | a[i + 2]);
      renderMap();   // 画面は既定の描き方に戻しておく
      return { label, camX, camY, w, h, diffPx: n, maxDiff: mx, nbMax, nbOver, nbOverPct: 100 * nbOver / (w * h), firstAt, colors: seen.size, stat: W.__mapCacheStat() };
    } finally { Date.now = realNow; }
  };
}

async function openScen(browser, scen, qs, vp) {
  const page = await browser.newPage();
  await page.setViewport(vp || { width: 430, height: 900, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.evaluateOnNewDocument((scen) => {
    try {
      [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
      sessionStorage.setItem('dragonfighters.currentScenario', scen);
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '45000');
    } catch (e) {}
  }, scen);
  await page.goto(URL + '/index.html?diag=1&intel=0' + (qs ? '&' + qs : ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction("typeof buildNode === 'function' && typeof renderWorld === 'function' && window.__graphRun && document.getElementById('combatLog')", { timeout: 60000 });
  await page.evaluate(() => { try { if (!gameStarted) startGame(); } catch (e) {} });
  // 素材がそろうまで待つ (床・壁・部屋の絵・情景・フェードの終わり)
  await page.waitForFunction(() => {
    try {
      if (!tilesetLoaded) return false;
      if (!floorPattern && !floorTex1Failed) return false;
      for (const p of roomPaintings) if (!p.loaded && !p.failed) return false;
      if (boardFadeActive()) return false;
      return true;
    } catch (e) { return false; }
  }, { timeout: 30000 }).catch(() => {});
  await sleep(800);
  await page.evaluate(installCompare, NB_TOL);
  page.__errs = errs;
  return page;
}
const nudge = (page) => page.evaluate(() => {
  try {
    const d = document.getElementById('choiceDialog');
    const open = !!(d && d.classList.contains('show'));
    if (open) { const b = d.querySelector('.choiceButtons button'); if (b) b.click(); }
    else if ((typeof narrationAwaitingBegin !== 'undefined' && narrationAwaitingBegin) || skillCheckActive || dialogPaused || narrationHold || !gameStarted)
      document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    return !!gameStarted;
  } catch (e) { return false; }
});

(async () => {
  const puppeteer = loadPuppeteer();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true, args: ['--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const rows = [];
  let bad = 0;
  const rec = (scen, r) => {
    r.scen = scen; rows.push(r);
    const ok = okRow(r);
    if (!ok) bad++;
    console.log((ok ? '  ok ' : '  ✗  ') + scen + ' ' + r.label + ' cam=(' + (+r.camX).toFixed(2) + ',' + (+r.camY).toFixed(2) + ') ' + r.w + 'x' + r.h
      + ' 違う画素 ' + r.diffPx + '・差の最大 ' + r.maxDiff + '・ずれで説明できない点 ' + r.nbOver + ' (' + r.nbOverPct.toFixed(3) + '%・最大 ' + r.nbMax + ')' + (r.firstAt ? ' 最初 ' + r.firstAt.join(',') : '') + '・色数 ' + r.colors
      + '・下描き ' + (r.stat ? r.stat.builds + '回/貼る ' + r.stat.hits : '?'));
  };
  try {
    for (const scen of SCENS) {
      console.log('[mc] ' + scen);
      let page;
      try { page = await openScen(browser, scen, ''); }
      catch (e) { console.log('  開けない: ' + e.message); bad++; continue; }
      try {
        for (let i = 0; i < 20; i++) { if (await nudge(page)) break; await sleep(200); }
        rec(scen, await page.evaluate(() => __mcCmp('(s) 入った直後')));
        // (i) 整数 / (f) 小数のカメラを動かす (歩くときの寄りに近い刻み)
        const sweep = await page.evaluate(() => {
          const out = [];
          const cx0 = camX, cy0 = camY;
          for (let k = 0; k < 24; k++) { camX = Math.round(cx0) + k * 16; camY = Math.round(cy0) + (k % 5) * 8; out.push(__mcCmp('(i) 整数 ' + k)); }
          for (let k = 0; k < 60; k++) { camX = cx0 + k * 6.37; camY = cy0 + Math.sin(k / 7) * 41.3; out.push(__mcCmp('(f) 小数 ' + k)); }
          camX = cx0; camY = cy0;
          return out;
        });
        // まとめて 1 行に (全部は記録へ)
        const agg = (lab) => { const rs = sweep.filter(r => r.label.indexOf(lab) === 0); rs.forEach(r => { r.scen = scen; rows.push(r); }); const n = rs.reduce((s, r) => s + r.diffPx, 0), mx = Math.max(...rs.map(r => r.maxDiff)); const worst = rs.slice().sort((a, b) => b.nbOverPct - a.nbOverPct)[0]; const fail = rs.some(r => !okRow(r)); if (fail) bad++; console.log((fail ? '  ✗  ' : '  ok ') + scen + ' ' + lab + ' ×' + rs.length + ' 違う画素の計 ' + n + '・差の最大 ' + mx + '・ずれで説明できない点 一番多い ' + worst.label + ' ' + worst.nbOver + ' (' + worst.nbOverPct.toFixed(3) + '%・最大 ' + worst.nbMax + ') cam=(' + worst.camX.toFixed(2) + ',' + worst.camY.toFixed(2) + ')' + '・下描き ' + rs[rs.length - 1].stat.builds + '回/貼る ' + rs[rs.length - 1].stat.hits); };
        agg('(i)'); agg('(f)');
        // (t) 壁を床へ (画面の中の壁を 1 マス) → 下描きが描き直されるか
        rec(scen, await page.evaluate(() => {
          const tx0 = Math.max(0, Math.floor(camX / TILE_SIZE)), ty0 = Math.max(0, Math.floor(camY / TILE_SIZE));
          let hit = null;
          for (let ty = ty0; ty < Math.min(MAP_H, ty0 + 9) && !hit; ty++) for (let tx = tx0; tx < Math.min(MAP_W, tx0 + 5) && !hit; tx++) if (mapData[ty][tx] === 2 && ty + 1 < MAP_H && mapData[ty + 1][tx] !== 2) hit = [tx, ty];
          const before = __mcCmp('(t0) 変える前');
          if (!hit) return Object.assign(before, { label: '(t) 壁が画面に無い (前だけ)' });
          mapData[hit[1]][hit[0]] = 0;
          const r = __mcCmp('(t) 壁→床 ' + hit.join(','));
          mapData[hit[1]][hit[0]] = 2;
          const r2 = __mcCmp('(t2) 戻した後');
          r.label += ' / 戻した後 違う画素 ' + r2.diffPx;
          r.diffPx += r2.diffPx; r.maxDiff = Math.max(r.maxDiff, r2.maxDiff); r.nbOver += r2.nbOver; r.nbOverPct = Math.max(r.nbOverPct, r2.nbOverPct); r.nbMax = Math.max(r.nbMax, r2.nbMax);
          return r;
        }));
        // (p) 部屋の絵を未着に戻す
        rec(scen, await page.evaluate(() => {
          const p = roomPaintings.find(q => q.loaded);
          if (!p) return Object.assign(__mcCmp('(p) 部屋の絵なし'), {});
          p.loaded = false;
          const r = __mcCmp('(p) 絵を未着へ');
          p.loaded = true;
          const r2 = __mcCmp('(p2) 戻した後');
          r.label += ' / 戻した後 違う画素 ' + r2.diffPx;
          r.diffPx += r2.diffPx; r.maxDiff = Math.max(r.maxDiff, r2.maxDiff); r.nbOver += r2.nbOver; r.nbOverPct = Math.max(r.nbOverPct, r2.nbOverPct); r.nbMax = Math.max(r.nbMax, r2.nbMax);
          return r;
        }));
        // (r) 画面の大きさを変える
        await page.setViewport({ width: 900, height: 640, deviceScaleFactor: 1 });
        await sleep(600);
        rec(scen, await page.evaluate(() => __mcCmp('(r) 大きさを変えた後')));
        await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 1 });
        await sleep(600);
        rec(scen, await page.evaluate(() => __mcCmp('(r2) 元の大きさへ')));
        // (w) 実際に歩かせながら
        if (WALK > 0 && scen === SCENS[0] || WALK > 0 && argv.includes('--walkall')) {
          let n = 0, sum = 0, mx = 0, nodes = new Set(), wFail = 0, wWorst = 0;
          const t0 = Date.now();
          while (Date.now() - t0 < WALK * 1000) {
            await nudge(page);
            const r = await page.evaluate(() => { const x = __mcCmp('(w)'); x.node = (typeof currentNodeId !== 'undefined') ? currentNodeId : null; return x; });
            r.scen = scen; rows.push(r); n++; sum += r.diffPx; mx = Math.max(mx, r.maxDiff); nodes.add(r.node); if (!okRow(r)) wFail++; wWorst = Math.max(wWorst, r.nbOverPct);
            await sleep(150);
          }
          if (wFail) bad++;
          const st = await page.evaluate(() => __mapCacheStat());
          console.log((wFail ? '  ✗  ' : '  ok ') + scen + ' (w) 歩きながら ×' + n + '（ノード ' + [...nodes].join('/') + '）違う画素の計 ' + sum + '・差の最大 ' + mx + '・ずれで説明できない点 最大 ' + wWorst.toFixed(3) + '%・不合格 ' + wFail + ' 回' + '・下描き ' + st.builds + '回/貼る ' + st.hits);
        }
        if (page.__errs.length) console.log('  pageerror: ' + page.__errs.slice(0, 3).join(' | '));
        const err = await page.evaluate(() => window.__mapCacheErr || 0);
        if (err) { bad++; console.log('  ✗  下描きの例外 ' + err + ' 回'); }
      } finally { await page.close(); }
    }
    // (q) 本物の ?mapcache=0 のページと比べる (同じカメラ・同じ時刻)
    const scen = SCENS[0];
    const grab = async (qs) => {
      const p = await openScen(browser, scen, qs);
      try {
        return await p.evaluate(() => {
          const realNow = Date.now; Date.now = () => 1.7e12;
          try {
            camX = 100.37; camY = 812.6; renderMap();
            const a = ctx.getImageData(0, 0, mapCanvas.width, mapCanvas.height).data;
            return { mode: mapCacheMode(), stat: __mapCacheStat(), px: Array.from(a) };
          } finally { Date.now = realNow; }
        });
      } finally { await p.close(); }
    };
    const on = await grab(''), off = await grab('mapcache=0');
    let n = 0, mx = 0;
    for (let i = 0; i < on.px.length; i++) { const d = Math.abs(on.px[i] - off.px[i]); if (d) { n++; mx = Math.max(mx, d); } }
    const q = { scen, label: '(q) 既定のページ vs ?mapcache=0 のページ (同じカメラ)', diffPx: n, maxDiff: mx, modes: [on.mode, off.mode], builds: [on.stat.builds, off.stat.builds] };
    rows.push(q);
    if (n || on.mode !== 'on' || off.mode !== 'off' || off.stat.builds !== 0) bad++;
    console.log((n ? '  ✗  ' : '  ok ') + q.label + ' 違う値 ' + n + '・差の最大 ' + mx + '・モード ' + on.mode + '/' + off.mode + '・下描き ' + on.stat.builds + '/' + off.stat.builds + '回');
  } finally { try { await browser.close(); } catch (e) {} srv.close(); }
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(rows.map(r => { const o = Object.assign({}, r); delete o.px; return o; }), null, 1)); console.log('[mc] 記録: ' + OUT); } catch (e) {}
  console.log(bad ? '[mc] 違いあり (' + bad + ')' : '[mc] 全部一致');
  process.exit(bad ? 1 : 0);
})();
