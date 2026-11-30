#!/usr/bin/env node
/*
 * probe_temple_a2_realplay.js — 地下神殿 (undead-temple) ほか A2 入口イベントの発火を
 *   「本物の実機プレイ」で観測する診断 probe。probe_raider_a2_realplay.js の一般化版。
 *
 * 目的 (2026-12-01 調査):
 *   地下神殿の運動 DC13 入口イベントが 2 回の全クリアで一度も出なかった。砦/竜の巣は出る。
 *   入場タイルで「どの敵が交戦距離に居るか」「A2 の選択ダイアログが戦闘より先に開くか」を
 *   3 シナリオで並べて観測し、差の原因 (入場群に bow 射程の敵が居るか) を切り分ける。
 *
 * 使い方: node tools/probe_temple_a2_realplay.js [--headful] [--port 10761] [--scen undead-temple|orc-fort|dragon-lair]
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
const PORT = parseInt(arg('port', '10761'), 10);
const SCEN = arg('scen', 'undead-temple');

// シナリオごとの A2 の鍵・期待する選択ダイアログの prompt 断片・判定名
const A2META = {
  'undead-temple': { key: 'a2_temple_gap',   promptNeedle: '祭壇へ続く石畳', title: '運動判定' },
  'orc-fort':      { key: 'a2_fort_lore',    promptNeedle: '崩れた城門の内壁', title: '歴史判定' },
  'dragon-lair':   { key: 'a2_dragon_cache', promptNeedle: '骨の谷の岩陰',   title: '知覚判定' },
};
// forcequest で卓に出すために必要な「前段クリア」(questLevelOf のゲートを満たす安全側の広い clear)
const SEED_CLEARED = ['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort', 'undead-temple'];

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  try { return require('/tmp/df_pptr/node_modules/puppeteer-core'); } catch (e) {}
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
  console.log((cond ? '  PASS' : '  FAIL') + ' ' + name + (detail ? '  — ' + detail : ''));
}

function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfTempleA2Purged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
      });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    // ★?world=0 相当。本筋 6 シナリオは WORLD_MAP.SITES にあるため departToScenario が
    //   world.html を挟む (#109)。これを立てると viaWorld=false になり index.html へ直行する
    //   = 実機の「地方全景の駒が入場タイルに立つ」挙動と入場の幾何は同一 (world は道中演出のみ)。
    sessionStorage.setItem('dragonfighters.worldOff', '1');
    sessionStorage.setItem('__dfTempleA2Purged', '1');
  } catch (e) {}
}

(async () => {
  const meta = A2META[SCEN];
  if (!meta) { console.error('[drv] 未知の scen: ' + SCEN); process.exit(2); }
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[drv] serving ' + ROOT + '  :' + PORT + '   scen=' + SCEN + '  key=' + meta.key);

  const profile = makeProfile('df_templea2_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 12) pageerr.push(e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, { cleared: SEED_CLEARED, xp: 20000 });

  try {
    const TAVURL = '?dev=1&forcequest=' + SCEN + '&recruittalk=0';
    await page.goto('http://localhost:' + PORT + '/tavern.html' + TAVURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);

    const kick = await page.evaluate((scen) => {
      try {
        const sc = scenarios.find(s => s.id === scen);
        prepScenario = sc; regeneratePartyMembers();
        departToScenario();           // ★引数なし = autoplay を立てない (本物の実機プレイ)
        return { kicked: true, party: (selection.partyMembers || []).length };
      } catch (e) { return { err: String((e && e.message) || e) }; }
    }, SCEN);
    check('(0) ' + SCEN + ' へ autoplay 無しで出発', kick.kicked === true, 'err=' + (kick.err || 'none') + ' party=' + kick.party);

    let landed = null;
    try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof runA2Event === 'function' && typeof allies !== 'undefined' && window.SkillCheck && typeof A2_EVENTS !== 'undefined'", { timeout: 60000 }); landed = page.url(); }
    catch (e) { landed = 'TIMEOUT url=' + page.url(); }
    check('(1) index 着地 (autoplay 無し)', /\/index\.html/.test(String(landed)) && !/autoplay/.test(String(landed)), 'landed=' + landed);

    // ── 入場ナレを人間のように進める (gameStarted まで合成 mousedown) ──
    let startedAt = -1;
    for (let i = 0; i < 80 && startedAt < 0; i++) {
      const st = await page.evaluate(() => {
        try {
          const gs = (typeof gameStarted !== 'undefined') ? gameStarted : false;
          const choiceOpen = (() => { const d = document.getElementById('choiceDialog'); return !!(d && d.classList.contains('show')); })();
          if (!gs && !choiceOpen) document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
          return { gs, choiceOpen };
        } catch (e) { return { err: String((e && e.message) || e) }; }
      });
      if (st && st.gs) startedAt = i;
      await sleep(250);
    }
    check('(2) 入場ナレを進めて gameStarted に到達', startedAt >= 0, 'startedAt(tick)=' + startedAt);

    // ── 診断: gameStarted 直後、入場タイルで「どの敵が交戦距離 / 視界 / 視線に居るか」を dump ──
    const engDiag = await page.evaluate(() => {
      const g = (f, dv) => { try { const v = f(); return v === undefined ? dv : v; } catch (e) { return dv; } };
      const pCX = g(() => playerX + 48, null), pCY = g(() => playerY + 58, null);
      const eng = g(() => (typeof detectEngaged === 'function') ? detectEngaged() : null, null);
      const rows = [];
      try {
        for (let i = 0; i < enemies.length; i++) {
          const e = enemies[i]; if (!e || !e.alive) continue;
          if (e.inactive || (e.def && e.def.isObjective)) continue;
          const ex = e.x + e.def.displaySize / 2, ey = e.y + e.def.displaySize / 2;
          const d = Math.round(Math.hypot(pCX - ex, pCY - ey));
          const rk = e.def.range || 'melee';
          const ep = (typeof getRange === 'function') ? getRange(rk).engagePx : null;
          const vis = g(() => (typeof isEnemyVisibleToParty === 'function') ? isEnemyVisibleToParty(e) : null, null);
          const los = g(() => (typeof hasLineOfSight === 'function') ? hasLineOfSight(pCX, pCY, ex, ey) : null, null);
          rows.push({ i, type: e.type, range: rk, engagePx: ep, distPx: d,
                      inRange: d < ep, vis: vis, los: los, tx: Math.round(ex / 96), ty: Math.round(ey / 96) });
        }
      } catch (e2) {}
      return {
        encActive: g(() => encounterActive, null), encRunning: g(() => encounterRunning, null),
        node: g(() => currentNodeId, null), entry: g(() => (RUN && RUN.graph ? RUN.graph.entry : null), null),
        ptile: { tx: g(() => Math.round((playerX + 48) / 96), null), ty: g(() => Math.round((playerY + 58) / 96), null) },
        engaged: eng, enemies: rows,
      };
    });
    console.log('  [node] current=' + engDiag.node + ' entry=' + engDiag.entry + ' playerTile=' + JSON.stringify(engDiag.ptile));
    console.log('  [engage] encActive=' + engDiag.encActive + ' encRunning=' + engDiag.encRunning
      + ' detectEngaged=' + JSON.stringify(engDiag.engaged));
    engDiag.enemies.sort((a, b) => a.distPx - b.distPx).forEach(r => console.log('    enemy#' + r.i + ' ' + r.type
      + ' @(' + r.tx + ',' + r.ty + ') range=' + r.range + ' engagePx=' + r.engagePx + ' distPx=' + r.distPx
      + ' vis=' + r.vis + ' los=' + r.los + (r.inRange && r.vis && r.los ? '  ← 交戦条件そろう' : (r.inRange ? '  (射程内だが vis/los で未latch)' : ''))));

    // ── A2 の接近発火 (選択ダイアログ) を待つ。または戦闘が latch したら記録 ──
    let a2DialogMsg = null, latchedFirst = false;
    const trace = [];
    for (let i = 0; i < 60; i++) {
      const d = await page.evaluate((needle, key) => {
        const g = (f, dv) => { try { const v = f(); return v === undefined ? dv : v; } catch (e) { return dv; } };
        const dlg = document.getElementById('choiceDialog');
        const open = !!(dlg && dlg.classList.contains('show'));
        const msg = open ? (dlg.querySelector('.choiceMessage') || {}).textContent : null;
        return {
          open, msg,
          node: g(() => currentNodeId, null),
          tile: g(() => ({ tx: Math.round((playerX + 48) / 96), ty: Math.round((playerY + 58) / 96) }), null),
          a2fired: g(() => (typeof nodeEventFired === 'function') ? nodeEventFired(key) : null, null),
          enc: g(() => encounterActive || encounterRunning, null),
        };
      }, meta.promptNeedle, meta.key);
      trace.push(i + ':' + JSON.stringify({ t: d.tile, a2: d.a2fired, enc: d.enc, open: d.open }));
      if (d.open && d.msg && d.msg.indexOf(meta.promptNeedle) >= 0) { a2DialogMsg = d.msg; break; }
      if (d.enc && !a2DialogMsg) { latchedFirst = true; }  // 戦闘が A2 より先に始まった
      await sleep(400);
    }
    console.log('  [trace] ' + trace.slice(0, 24).join('  '));
    check('(3) A2 の選択ダイアログが戦闘より先に開いた',
      !!a2DialogMsg, 'msg=' + JSON.stringify(a2DialogMsg) + ' latchedFirst=' + latchedFirst);
    check('(4) pageerror 0', pageerr.length === 0, pageerr.length ? JSON.stringify(pageerr) : 'none');
  } catch (e) {
    check('(FATAL) 例外なく通し', false, String((e && e.message) || e));
  } finally {
    await browser.close(); srv.close();
  }

  const pass = results.filter(r => r.ok).length, total = results.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)));
  process.exit(pass === total ? 0 : 1);
})();
