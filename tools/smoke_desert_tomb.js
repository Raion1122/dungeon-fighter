#!/usr/bin/env node
/*
 * smoke_desert_tomb.js — 新しい行き先「砂漠の忘れられた墳墓」(desert-tomb) の着地スモーク。
 * smoke_misty_manor.js を写したもの。forcequest で卓へ載せ → 出発 → index 着地で
 * RUN が 3 ノード組み上がり / ボス = tombWarden (C-1 新規) / A2 = history DC14 cleric,mage /
 * 罠 = sandfall,dart,tombCurse / 全表解決 (SCENARIO_TEX・ENEMY_TYPES の tombWarden/skeleton/zombie) /
 * D-1 の推奨表示 (★★★★ ・ Lv6) / pageerror 0 を確かめる。
 * 使い方: node tools/smoke_desert_tomb.js [--headful] [--port 10724]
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
const PORT = parseInt(arg('port', '10724'), 10);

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
  console.log((cond ? '  PASS' : '  FAIL') + ' ' + name + (detail ? '  — ' + detail : ''));
}

/* orc-fort クリア済みのセーブ (= desert-tomb が解放済み)。questBoard は置かない。 */
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfTombPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
      });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfTombPurged', '1');
  } catch (e) {}
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[drv] serving ' + ROOT + '  :' + PORT);

  const profile = makeProfile('df_tomb_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  const seed = { cleared: ['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort'], xp: 20000 };
  await page.evaluateOnNewDocument(SEED, seed);

  try {
    const TAVURL = '?autoplay=30&dev=1&forcequest=desert-tomb&recruittalk=0';
    await page.goto('http://localhost:' + PORT + '/tavern.html' + TAVURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);

    const gA = await page.evaluate(() => {
      const sign = document.querySelector('[data-scenario="desert-tomb"]');
      const sc = (typeof scenarios !== 'undefined') ? scenarios.find(s => s.id === 'desert-tomb') : null;
      return {
        hasSign: !!sign,
        signName: sign ? (sign.textContent || '').trim().slice(0, 32) : null,
        unlocked: sc ? (typeof isUnlocked === 'function' ? isUnlocked(sc) : null) : null,
        place: sc ? sc.place : null,
        side: sc ? sc.side : null,
        recLv: sc ? sc.recommendedLevel : null,
        enemiesBoss: sc ? (sc.enemies || []).filter(e => e.boss).length : -1,
      };
    });
    check('(A1) desert-tomb が解放済みセーブ (砦クリア) で isUnlocked', gA.unlocked === true, 'unlocked=' + gA.unlocked);
    check('(A2) 卓に「砂漠の忘れられた墳墓」の札が forcequest で出る', gA.hasSign === true, 'sign=' + JSON.stringify(gA.signName));
    check('(A3) side:true / place=砂漠の忘れられた墳墓 / ボス 1 体', gA.side === true && gA.place === '砂漠の忘れられた墳墓' && gA.enemiesBoss === 1, 'side=' + gA.side + ' place=' + gA.place + ' boss=' + gA.enemiesBoss);
    check('(D1) D-1 推奨表示 ★★★★ ・ Lv6 が札に出る', gA.recLv === 6 && /★★★★/.test(String(gA.signName)) && /Lv6/.test(String(gA.signName)), 'recLv=' + gA.recLv + ' sign=' + JSON.stringify(gA.signName));

    // 出発 → index へ
    const kick = await page.evaluate(() => {
      const out = { err: null };
      try {
        const sc = scenarios.find(s => s.id === 'desert-tomb');
        prepScenario = sc;
        regeneratePartyMembers();
        out.party = (selection.partyMembers || []).length;
        departToScenario();
        out.kicked = true;
      } catch (e) { out.err = String((e && e.message) || e); }
      return out;
    });
    check('(E0) 墳墓へ出発できた (departToScenario)', kick.kicked === true && !kick.err, 'err=' + kick.err + ' party=' + kick.party);

    let landed = null;
    try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function'", { timeout: 60000 }); landed = page.url(); }
    catch (e) { landed = 'TIMEOUT url=' + page.url(); }
    await sleep(1200);

    const gE = await page.evaluate(() => {
      const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
      const a2 = (typeof A2_EVENTS !== 'undefined') ? A2_EVENTS['desert-tomb'] : null;
      let bossKind = null, nodeCount = -1, entry = null, bossNodeId = null;
      try {
        entry = RUN ? RUN.graph.entry : null;
        bossNodeId = RUN ? RUN.bossNodeId : null;
        nodeCount = RUN ? Object.keys(RUN.byId).length : -1;
        const bn = RUN.byId[RUN.bossNodeId];
        const md = bn && bn.mapDef;
        const bs = md && (md.bossSlot || (md.rooms && md.rooms.map(r => r.bossSlot).find(Boolean)));
        bossKind = bs ? (bs.kind || bs[2] || null) : null;
      } catch (e) {}
      return {
        scen: g(() => scenarioId, null),
        title: g(() => (currentScenario ? currentScenario.title : null), null),
        entry: entry, bossNodeId: bossNodeId, nodeCount: nodeCount, bossKind: bossKind,
        a2: a2 ? { key: a2.key, check: a2.check, dc: a2.dc, classes: String(a2.classes) } : null,
        trapN0: g(() => (currentScenario && currentScenario.trapTypeByNode ? currentScenario.trapTypeByNode.n0 : null), null),
        trapN1: g(() => (currentScenario && currentScenario.trapTypeByNode ? currentScenario.trapTypeByNode.n1 : null), null),
        trapN2: g(() => (currentScenario && currentScenario.trapTypeByNode ? currentScenario.trapTypeByNode.n2 : null), null),
        tex: g(() => (typeof SCENARIO_TEX !== 'undefined' && SCENARIO_TEX['desert-tomb']) ? true : false, false),
        enemyTypesOk: g(() => (typeof ENEMY_TYPES !== 'undefined' && !!ENEMY_TYPES.tombWarden && !!ENEMY_TYPES.skeleton && !!ENEMY_TYPES.zombie), false),
        wardenDistinct: g(() => (typeof ENEMY_TYPES !== 'undefined' && !!ENEMY_TYPES.mummy && ENEMY_TYPES.mummy.name === '墓所の主(マミー)' && ENEMY_TYPES.tombWarden.name === '砂塗れの墓守' && ENEMY_TYPES.tombWarden.isBoss === true), false),
        ambient: g(() => (typeof SCENARIO_AMBIENT !== 'undefined' && !!SCENARIO_AMBIENT['desert-tomb']), false),
      };
    });
    check('(E1) index 着地 & scenarioId = desert-tomb', /\/index\.html/.test(String(landed)) && gE.scen === 'desert-tomb', 'landed=' + landed + ' scen=' + gE.scen);
    check('(E2) RUN.entry = n0 / 3 ノード', gE.entry === 'n0' && gE.nodeCount === 3, 'entry=' + gE.entry + ' nodes=' + gE.nodeCount);
    check('(E3) ボスノードのボスキーが tombWarden (C-1 新規)', gE.bossKind === 'tombWarden', 'bossKind=' + gE.bossKind + ' bossNode=' + gE.bossNodeId);
    check('(E4) A2 謎解き判定が history / DC14 / cleric,mage', gE.a2 && gE.a2.check === 'history' && gE.a2.dc === 14 && gE.a2.classes === 'cleric,mage', 'a2=' + JSON.stringify(gE.a2));
    check('(E5) 罠 n0 = sandfall / n1 = dart / n2 = tombCurse', gE.trapN0 === 'sandfall' && gE.trapN1 === 'dart' && gE.trapN2 === 'tombCurse', 'n0=' + gE.trapN0 + ' n1=' + gE.trapN1 + ' n2=' + gE.trapN2);
    check('(E6) SCENARIO_TEX / ENEMY_TYPES(tombWarden/skeleton/zombie) が解決', gE.tex === true && gE.enemyTypesOk === true, 'tex=' + gE.tex + ' types=' + gE.enemyTypesOk);
    check('(E7) タイトルが解決 (SCENARIOS)', typeof gE.title === 'string' && gE.title.indexOf('砂漠の忘れられた墳墓') === 0, 'title=' + gE.title);
    check('(C1) tombWarden は既存 mummy と別型 (重複キーで上書きしていない)', gE.wardenDistinct === true, 'distinct=' + gE.wardenDistinct);
    check('(C2) SCENARIO_AMBIENT["desert-tomb"] が登録済み (C-2 演出フック)', gE.ambient === true, 'ambient=' + gE.ambient);

    await sleep(2500);   // 数秒まわして交戦系の落ちを拾う
    check('(Z) pageerror 0', pageerr.length === 0, pageerr.length ? JSON.stringify(pageerr) : 'none');
  } catch (e) {
    check('(FATAL) 例外なく通し', false, String((e && e.message) || e));
  } finally {
    await browser.close(); srv.close();
  }

  const pass = results.filter(r => r.ok).length, total = results.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)));
  process.exit(pass === total ? 0 : 1);
})();
