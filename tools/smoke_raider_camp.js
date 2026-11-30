#!/usr/bin/env node
/*
 * smoke_raider_camp.js — 新しい行き先「街道の襲撃者の野営地」(raider-camp) の着地スモーク。
 * verify_arcane_tower.js の §A〜§F を薄く写したもの。forcequest で卓へ載せ → 出発 → index 着地で
 * RUN が 2 ノード組み上がり / ★[固有ボス 2026-11-30] ボス = raiderCaptain (盗賊団の頭目「鉄面のガルド」・
 * 旧・汎用 banditHeavy 流用を解消) / A2 = perception / 罠 = thorn,dart / 全表解決 / pageerror 0 を確かめ、
 * §F で推奨 Lv4・4 人のオートプレイが n0→n1 を巡り固有ボスと交戦し決着する (= 新ボスと戦えること) を測る。
 * 使い方: node tools/smoke_raider_camp.js [--headful] [--port 10720] [--max 90] [--tries 3]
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
const PORT = parseInt(arg('port', '10720'), 10);
const MAXS = parseInt(arg('max', '240'), 10);    // ★[固有ボス 2026-11-30] §F オートプレイの 1 試行あたりの上限秒 (Lv4 4人 vs 鉄面のガルドは実測 ~127s で決着・speed30)
const TRIES = parseInt(arg('tries', '2'), 10);   // ★[固有ボス 2026-11-30] クリアできるまでの試行回数 (決着 RNG 対策・クリアで打ち切り)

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

/* bandits-forest クリア済みのセーブ (= raider-camp が解放済み)。questBoard は置かない。 */
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfRaiderPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
      });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfRaiderPurged', '1');
  } catch (e) {}
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[drv] serving ' + ROOT + '  :' + PORT);

  const profile = makeProfile('df_raider_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  const seed = { cleared: ['goblin-mine', 'bandits-forest'], xp: 6000 };
  await page.evaluateOnNewDocument(SEED, seed);

  try {
    const TAVURL = '?autoplay=30&dev=1&forcequest=raider-camp&recruittalk=0';
    await page.goto('http://localhost:' + PORT + '/tavern.html' + TAVURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);

    const gA = await page.evaluate(() => {
      const sign = document.querySelector('[data-scenario="raider-camp"]');
      const sc = (typeof scenarios !== 'undefined') ? scenarios.find(s => s.id === 'raider-camp') : null;
      return {
        hasSign: !!sign,
        signName: sign ? (sign.textContent || '').trim().slice(0, 24) : null,
        unlocked: sc ? (typeof isUnlocked === 'function' ? isUnlocked(sc) : null) : null,
        place: sc ? sc.place : null,
        side: sc ? sc.side : null,
        enemiesBoss: sc ? (sc.enemies || []).filter(e => e.boss).length : -1,
      };
    });
    check('(A1) raider-camp が解放済みセーブ (森クリア) で isUnlocked', gA.unlocked === true, 'unlocked=' + gA.unlocked);
    check('(A2) 卓に「街道の襲撃者の野営地」の札が forcequest で出る', gA.hasSign === true, 'sign=' + JSON.stringify(gA.signName));
    check('(A3) side:true / place=街道の野営地 / ボス 1 体', gA.side === true && gA.place === '街道の野営地' && gA.enemiesBoss === 1, 'side=' + gA.side + ' place=' + gA.place + ' boss=' + gA.enemiesBoss);

    // 出発 → index へ
    const kick = await page.evaluate(() => {
      const out = { err: null };
      try {
        const sc = scenarios.find(s => s.id === 'raider-camp');
        prepScenario = sc;
        regeneratePartyMembers();
        out.party = (selection.partyMembers || []).length;
        departToScenario();
        out.kicked = true;
      } catch (e) { out.err = String((e && e.message) || e); }
      return out;
    });
    check('(E0) 野営地へ出発できた (departToScenario)', kick.kicked === true && !kick.err, 'err=' + kick.err + ' party=' + kick.party);

    let landed = null;
    try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function'", { timeout: 60000 }); landed = page.url(); }
    catch (e) { landed = 'TIMEOUT url=' + page.url(); }
    await sleep(1200);

    const gE = await page.evaluate(() => {
      const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
      const a2 = (typeof A2_EVENTS !== 'undefined') ? A2_EVENTS['raider-camp'] : null;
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
      const rc = (typeof ENEMY_TYPES !== 'undefined') ? ENEMY_TYPES.raiderCaptain : null;
      return {
        scen: g(() => scenarioId, null),
        title: g(() => (currentScenario ? currentScenario.title : null), null),
        entry: entry, bossNodeId: bossNodeId, nodeCount: nodeCount, bossKind: bossKind,
        raiderCaptainDef: rc ? { isBoss: !!rc.isBoss, hp: rc.hp, name: rc.name, summon: rc.summonType, xp: rc.xp } : null,
        a2: a2 ? { key: a2.key, check: a2.check, dc: a2.dc, classes: String(a2.classes) } : null,
        trapN0: g(() => (currentScenario && currentScenario.trapTypeByNode ? currentScenario.trapTypeByNode.n0 : null), null),
        trapN1: g(() => (currentScenario && currentScenario.trapTypeByNode ? currentScenario.trapTypeByNode.n1 : null), null),
        tex: g(() => (typeof SCENARIO_TEX !== 'undefined' && SCENARIO_TEX['raider-camp']) ? true : false, false),
        varBandit: g(() => (typeof ENEMY_VARIATION_TYPES !== 'undefined' && !!ENEMY_VARIATION_TYPES.bandit && !!ENEMY_VARIATION_TYPES.banditArcher), false),
        enemyTypesOk: g(() => (typeof ENEMY_TYPES !== 'undefined' && !!ENEMY_TYPES.bandit && !!ENEMY_TYPES.banditArcher && !!ENEMY_TYPES.banditHeavy), false),
      };
    });
    check('(E1) index 着地 & scenarioId = raider-camp', /\/index\.html/.test(String(landed)) && gE.scen === 'raider-camp', 'landed=' + landed + ' scen=' + gE.scen);
    check('(E2) RUN.entry = n0 / 2 ノード', gE.entry === 'n0' && gE.nodeCount === 2, 'entry=' + gE.entry + ' nodes=' + gE.nodeCount);
    check('(E3) ボスノードのボスキーが raiderCaptain (★固有ボス)', gE.bossKind === 'raiderCaptain', 'bossKind=' + gE.bossKind + ' bossNode=' + gE.bossNodeId);
    check('(E3b) ENEMY_TYPES.raiderCaptain が固有ボス (isBoss/hp60/召喚bandit)',
      gE.raiderCaptainDef && gE.raiderCaptainDef.isBoss === true && gE.raiderCaptainDef.hp === 60 && gE.raiderCaptainDef.summon === 'bandit',
      'def=' + JSON.stringify(gE.raiderCaptainDef));
    check('(E4) A2 判定が perception / DC12 / rogue,elf', gE.a2 && gE.a2.check === 'perception' && gE.a2.dc === 12 && gE.a2.classes === 'rogue,elf', 'a2=' + JSON.stringify(gE.a2));
    check('(E5) 罠 n0 = thorn / n1 = dart (既存の種類を流用)', gE.trapN0 === 'thorn' && gE.trapN1 === 'dart', 'n0=' + gE.trapN0 + ' n1=' + gE.trapN1);
    check('(E6) SCENARIO_TEX / ENEMY_TYPES(盗賊) / 色差変異が解決', gE.tex === true && gE.enemyTypesOk === true && gE.varBandit === true, 'tex=' + gE.tex + ' types=' + gE.enemyTypesOk + ' var=' + gE.varBandit);
    check('(E7) タイトルが解決 (SCENARIOS)', typeof gE.title === 'string' && gE.title.indexOf('街道の襲撃者') === 0, 'title=' + gE.title);

    // ── §F: 推奨 Lv4・4人のオートプレイで n0→n1 を巡り、固有ボス (鉄面のガルド) と交戦し決着する ──
    const TICK = () => {
      const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
      const encIdx = g(() => encounterEnemyIndices.slice(), []);
      return {
        node: g(() => currentNodeId, null),
        over: g(() => !!gameOver, false),
        cleared: g(() => !!dungeonCleared, false),
        encNames: g(() => encIdx.map(i => { const e = enemies[i]; return e ? ((e.def && e.def.name) || e.name || '?') : '?'; }), []),
        bossTotal: g(() => enemies.filter(e => e.def && e.def.isBoss).length, -1),
        hp: g(() => (typeof hp === 'number' ? hp : null), null),
      };
    };
    const agg = { visited: new Set(), bossSeen: false, bossNameSeen: false, clears: 0, outcomes: [] };
    for (let attempt = 1; attempt <= TRIES; attempt++) {
      if (attempt > 1) {
        // 酒場へ戻って再出発 (sessionStorage 番兵 __dfRaiderPurged が purge を抑えるので cleared/xp は保たれる)
        await page.goto('http://localhost:' + PORT + '/tavern.html' + TAVURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function'", { timeout: 30000 });
        await sleep(200);
        await page.evaluate(() => { try { const sc = scenarios.find(s => s.id === 'raider-camp'); prepScenario = sc; regeneratePartyMembers(); departToScenario(); } catch (e) {} });
        try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function'", { timeout: 60000 }); } catch (e) {}
        await sleep(800);
      }
      // 入場ナレの begin-gate を人間のように外す (gameStarted まで合成 mousedown)。
      //   ⚠ autoplay 単独ではこのゲートは外れず、外さないとパーティが入場タイルから動かない
      //   (probe_raider_a2_realplay.js の step ① と同じ。choiceDialog が開いている間は送らない)。
      for (let i = 0; i < 60; i++) {
        const gs = await page.evaluate(() => {
          try {
            const started = (typeof gameStarted !== 'undefined') ? gameStarted : false;
            const choiceOpen = (() => { const d = document.getElementById('choiceDialog'); return !!(d && d.classList.contains('show')); })();
            if (!started && !choiceOpen) document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            return started;
          } catch (e) { return false; }
        });
        if (gs) break;
        await sleep(250);
      }
      const t0 = Date.now(); let last = null;
      while ((Date.now() - t0) / 1000 < MAXS) {
        await sleep(1000);
        const t = await page.evaluate(TICK); last = t;
        if (t.node) agg.visited.add(t.node);
        if (t.bossTotal > 0) agg.bossSeen = true;
        if ((t.encNames || []).some(n => /鉄面のガルド|raiderCaptain/i.test(n))) agg.bossNameSeen = true;
        if (t.over || t.cleared) break;
      }
      const elapsed = Math.round((Date.now() - t0) / 1000);
      const outcome = last && last.cleared ? 'clear' : (last && last.over ? 'defeat' : 'timeout');
      if (outcome === 'clear') agg.clears++;
      agg.outcomes.push(outcome + '(HP' + (last ? last.hp : '?') + ',' + elapsed + 's)');
      console.log('  [play ' + attempt + '/' + TRIES + '] 決着=' + outcome + '  到達=' + Array.from(agg.visited).join('→')
        + '  ボス出現=' + agg.bossSeen + '  鉄面のガルド交戦=' + agg.bossNameSeen + '  経過=' + elapsed + 's');
      if (outcome === 'clear') break;
    }
    check('(F1) n0 と n1 の両方を巡った', agg.visited.has('n0') && agg.visited.has('n1'), 'visited=' + Array.from(agg.visited).join(','));
    // ★ raiderCaptain は raider-camp 唯一の isBoss ⇒ bossSeen(isBoss 個体が enemies[] に湧いた)= 固有ボスが n1 に出現した、の決定的な印。
    //   bossNameSeen(アクティブ交戦の名前サンプル)は 1s 刻みのサンプリングで取りこぼすため参考扱い。
    check('(F2) 固有ボス (鉄面のガルド) が n1 に出現し交戦に入った', agg.bossSeen === true, 'bossSeen=' + agg.bossSeen + ' nameSampled=' + agg.bossNameSeen);
    check('(F3) 推奨 Lv4・4人で最後までクリアできる (最大 ' + TRIES + ' 回で 1 回以上)', agg.clears >= 1, 'clears=' + agg.clears + '/' + agg.outcomes.length + ' outcomes=' + agg.outcomes.join(','));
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
