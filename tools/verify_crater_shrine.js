#!/usr/bin/env node
/*
 * verify_crater_shrine.js — 新しい行き先「火口の社／溶岩の鍛冶」(crater-shrine) の受入ドライバ。
 *   会議 dev-meetings/2026-12-04_next-scenario-fire-ice.md 本命 (火山・縮小版・2 ノード・サラマンダー)。
 *
 * 配信は内蔵 http。本番ファイルは起動時に 1 回読んで凍結する (⛔ 本番は 1 バイトも触らない)。
 * 変異 (--negative) はメモリ上で index.html の配信バイトを差し替えて、各 check が牙を持つことを確かめる。
 *
 * 節:
 *   §0 装置   … forcequest で卓へ → 出発 → index 着地で RUN が 2 ノード組み上がり / 敵 > 0 / pageerror 0
 *   §1 登録   … tavern の scenarios[crater-shrine] ↔ SCENARIOS の id 一致 / side:true / locked:true /
 *               recommendedLevel 7 / WORLD_MAP に SITES を出していない (本筋外・札なし)
 *   §2 地図   … make_grid_map.py --check で n0/n1 の焼き上がり (drift/位相/score) / 罠の数と種類
 *   §3 ボス   … salamander が単頭ボス + breathDice (溶岩の吐瀉=データ駆動) / multiHead でない /
 *               fearDC/glareDC を持たない / シート幾何 (576x480/96/6) / bodyRatio 未設定 / LORE (arcana/CR5)
 *   §4 語りと撤退 … 開幕 4 行 / クリア締め固有文 / ?crater=0 で卓から外れる
 *   §5 A2     … athletics / DC15 / warrior,dwarf / damageOnFumble:true
 *
 * 使い方:
 *   node tools/verify_crater_shrine.js                 素
 *   node tools/verify_crater_shrine.js --negative      変異 (予告どおり赤を出すこと)
 *   node tools/verify_crater_shrine.js --mutate <name> 1 本だけ変異
 * port 10706 (次の新規ドライバ base・_TEMPLATE_new_location §8)。
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');
const makeProfile = require('./_pptr_profile');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const has = (n) => argv.indexOf('--' + n) >= 0;
function arg(name, def) { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; }
const HEADFUL = has('headful');
const NEGATIVE = has('negative');
const ONLY_MUT = arg('mutate', '');
const PORT = parseInt(arg('port', '10706'), 10);

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[vcs] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) {
    if (fs.existsSync(c)) return c;
  }
  console.error('[vcs] ブラウザが見つかりません'); process.exit(2);
}

/* ══ 配信バイトの凍結 (本番は 1 バイトも触らない) ══ */
const PRISTINE = {};
for (const rel of ['index.html', 'tavern.html']) {
  const fp = path.join(ROOT, rel);
  if (!fs.existsSync(fp)) { console.error('[vcs] ' + rel + ' が読めません'); process.exit(2); }
  PRISTINE[rel] = fs.readFileSync(fp, 'utf8');
}

/* ══ 変異 (負のコントロール)。anchor は index.html の配信バイトにちょうど 1 箇所 ══ */
const MUTATIONS = {
  nobreath: { files: ['index.html'], expect: ['(3a)'], why: 'salamander の breathDice を外す (溶岩の吐瀉のデータが消える)',
    anchor: '        breathDice: "6d6", breathDC: 15, breathBlast: 3, breathChance: 0.35,   // 溶岩の吐瀉 (単頭ボスのブレス経路・chimera と同値)',
    patch:  '        breathBlast: 3,   /* ★変異nobreath: breathDice を外した */' },
  twonode: { files: ['index.html'], expect: ['(0b)'], why: 'n1 を start にしてボスノードを壊す',
    anchor: '          { id: "n1", kind: "boss", mapDef: n1, exits: [] },\n        ],\n      };\n    }\n\n    /* ── ★[候補① 2026-11-29] 砂漠の忘れられた墳墓',
    patch:  '          { id: "n1", kind: "start", mapDef: n1, exits: [] },\n        ],\n      };\n    }\n\n    /* ── ★[候補① 2026-11-29] 砂漠の忘れられた墳墓' },
  a2hist: { files: ['index.html'], expect: ['(5a)'], why: 'A2 を athletics から history へ変える',
    anchor: '        check: "athletics", dc: 15, classes: ["warrior", "dwarf"],',
    patch:  '        check: "history", dc: 15, classes: ["warrior", "dwarf"],' },
  trapswap: { files: ['index.html'], expect: ['(2c)'], why: 'n0 の罠を lavaJet から dart へ',
    anchor: '        trapTypeByNode: { n0: "lavaJet", n1: "steamVent" },',
    patch:  '        trapTypeByNode: { n0: "dart", n1: "steamVent" },' },
};

/* ── 配信バイトを組む (素 or 変異) ── */
function servedBytes(rel) {
  let s = PRISTINE[rel];
  const names = ONLY_MUT ? [ONLY_MUT] : (NEGATIVE ? Object.keys(MUTATIONS) : []);
  for (const name of names) {
    const m = MUTATIONS[name];
    if (!m || (m.files || ['index.html']).indexOf(rel) < 0) continue;
    /* ⚠ 本番の配信は CRLF (index.html は \r\n)。anchor/patch は読みやすさのため LF で書いてあるので、
     *   照合・置換は「配信の実際の行末」へ合わせる。これを怠ると複数行 anchor (twonode) が CRLF 本体に
     *   当たらず 0 箇所 → exit 2 になる (2026-12-07 取り直し)。EOL をハードコードせず配信から判定する。 */
    const eol = s.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
    const anchor = m.anchor.split('\n').join(eol);
    const patch = m.patch.split('\n').join(eol);
    const n = s.split(anchor).length - 1;
    if (n !== 1) { console.error('[vcs] 変異 ' + name + ' の anchor が ' + rel + ' に ' + n + ' 箇所 (1 でない)'); process.exit(2); }
    s = s.replace(anchor, patch);
  }
  return s;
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
        const rel = u.replace(/^\//, '');
        if (rel === 'index.html' || rel === 'tavern.html') {
          res.setHeader('Content-Type', 'text/html;charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
          res.end(servedBytes(rel)); return;
        }
        const fp = path.join(ROOT, rel);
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
    if (sessionStorage.getItem('__dfCraterV')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfCraterV', '1');
  } catch (e) {}
}

/* §2 地図: make_grid_map.py --check (本番の焼き上がり jpg を 3 指標で測る)。 */
function mapCheckOK(outRel) {
  try {
    const out = execFileSync('py', ['tools/make_grid_map.py', '--check', outRel, '--tile', '64'], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
    return /OK\s*(縦線|横線)/.test(out) && !/NG/.test(out);
  } catch (e) { return false; }
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[vcs] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[vcs] serving ' + ROOT + '  :' + PORT + (NEGATIVE ? '  (NEGATIVE)' : ONLY_MUT ? ('  (mutate ' + ONLY_MUT + ')') : ''));

  // §2 地図の焼き上がり (本番ファイル・変異と無関係なので先に 1 回)
  check('(2a) room_crater-shrine_n0_map.jpg が 3 指標を通る', mapCheckOK('assets/room_crater-shrine_n0_map.jpg'), 'make_grid_map --check');
  check('(2b) room_crater-shrine_n1_map.jpg が 3 指標を通る', mapCheckOK('assets/room_crater-shrine_n1_map.jpg'), 'make_grid_map --check');

  const profile = makeProfile('df_craterv_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, { cleared: ['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort'], xp: 20000 });

  try {
    // §1 登録 + 撤退 (tavern)
    await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=30&dev=1&forcequest=crater-shrine&recruittalk=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);
    const g1 = await page.evaluate(() => {
      const sc = scenarios.find(s => s.id === 'crater-shrine');
      const sites = (window.WORLD_MAP && WORLD_MAP.SITES) ? Object.keys(WORLD_MAP.SITES) : [];
      return { present: !!sc, side: sc && sc.side, locked: sc && sc.locked, recLv: sc && sc.recommendedLevel,
               place: sc && sc.place, unlockAfter: sc && sc.unlockAfter, boss: sc ? (sc.enemies || []).filter(e => e.boss).length : -1,
               inSites: sites.indexOf('crater-shrine') >= 0, sign: !!document.querySelector('[data-scenario="crater-shrine"]') };
    });
    check('(1a) tavern の scenarios に crater-shrine (side:true / locked:true / place=火口の社)', g1.present && g1.side === true && g1.locked === true && g1.place === '火口の社', JSON.stringify(g1));
    check('(1b) D-1 推奨 Lv7 / ボス 1 体 / 砦の後 (unlockAfter orc-fort)', g1.recLv === 7 && g1.boss === 1 && g1.unlockAfter === 'orc-fort', 'recLv=' + g1.recLv + ' boss=' + g1.boss + ' unlock=' + g1.unlockAfter);
    check('(1c) 本筋外=ワールドマップに札を出さない (WORLD_MAP.SITES に居ない)', g1.inSites === false, 'inSites=' + g1.inSites);
    check('(4b) 卓に札が forcequest で出る', g1.sign === true, 'sign=' + g1.sign);

    // 撤退 ?crater=0
    await page.goto('http://localhost:' + PORT + '/tavern.html?dev=1&crater=0&recruittalk=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined'", { timeout: 20000 });
    const off = await page.evaluate(() => !!scenarios.find(s => s.id === 'crater-shrine'));
    check('(4c) ?crater=0 で crater-shrine が卓から外れる', off === false, 'present=' + off);

    // §0/§3/§4/§5 着地
    await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=30&dev=1&forcequest=crater-shrine&recruittalk=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function'", { timeout: 30000 });
    const kick = await page.evaluate(() => {
      try { const sc = scenarios.find(s => s.id === 'crater-shrine'); prepScenario = sc; regeneratePartyMembers(); departToScenario(); return { ok: true }; }
      catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    });
    check('(0a) 火口の社へ出発できた', kick.ok === true, 'err=' + (kick.err || ''));
    let landed = null;
    try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function' && typeof RUN !== 'undefined' && RUN", { timeout: 60000 }); landed = page.url(); }
    catch (e) { landed = 'TIMEOUT ' + page.url(); }
    await sleep(1200);

    const gE = await page.evaluate(() => {
      const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
      let entry = null, bossNode = null, nodeCount = -1, bossKind = null, enemyN = 0;
      try {
        entry = RUN.graph.entry; bossNode = RUN.bossNodeId; nodeCount = Object.keys(RUN.byId).length;
        const bn = RUN.byId[RUN.bossNodeId], md = bn && bn.mapDef;
        const bs = md && (md.bossSlot || (md.rooms && md.rooms.map(r => r.bossSlot).find(Boolean)));
        bossKind = bs ? (bs.kind || bs[2] || null) : null;
        enemyN = (typeof enemies !== 'undefined' && enemies) ? enemies.length : 0;
      } catch (e) {}
      const d = ENEMY_TYPES.salamander;
      const a2 = A2_EVENTS['crater-shrine'];
      return {
        scen: g(() => scenarioId, null), title: g(() => currentScenario.title, null),
        entry, bossNode, nodeCount, bossKind, enemyN,
        trapN0: g(() => currentScenario.trapTypeByNode.n0, null), trapN1: g(() => currentScenario.trapTypeByNode.n1, null),
        trapCount: g(() => currentScenario.trapCount, null),
        tex: g(() => !!SCENARIO_TEX['crater-shrine'], false), ambient: g(() => !!SCENARIO_AMBIENT['crater-shrine'], false),
        sal: d ? { isBoss: d.isBoss, breath: !!d.breathDice, multi: !!d.multiHead, fear: !!d.fearDC, glare: !!d.glareDC,
                   sheetW: d.sheetW, sheetH: d.sheetH, frameW: d.frameW, cols: d.cols, ratio: !!d.bodyRatioX, disp: d.displaySize } : null,
        lore: { skill: g(() => LORE_SKILL_OF.salamander, null), cr: g(() => LORE_CR.salamander, null) },
        a2: a2 ? { check: a2.check, dc: a2.dc, classes: String(a2.classes), fumble: !!a2.damageOnFumble } : null,
        narr: g(() => (SCENARIO_NARRATIONS['crater-shrine'] || []).length, 0),
        clearNar: g(() => (typeof currentScenario.clearNarration === 'string' && currentScenario.clearNarration.length > 20), false),
      };
    });
    check('(0b) index 着地 / 2 ノード / entry n0 / ボス salamander / 敵 > 0', /\/index\.html/.test(String(landed)) && gE.scen === 'crater-shrine' && gE.nodeCount === 2 && gE.entry === 'n0' && gE.bossKind === 'salamander' && gE.enemyN > 0, 'landed=' + landed + ' nodes=' + gE.nodeCount + ' boss=' + gE.bossKind + ' enemies=' + gE.enemyN);
    check('(0c) SCENARIO_TEX / SCENARIO_AMBIENT (C-2 赤熱) が解決', gE.tex === true && gE.ambient === true, 'tex=' + gE.tex + ' ambient=' + gE.ambient);
    check('(2c) 罠 trapCount 1 / n0 lavaJet / n1 steamVent', gE.trapCount === 1 && gE.trapN0 === 'lavaJet' && gE.trapN1 === 'steamVent', 'count=' + gE.trapCount + ' n0=' + gE.trapN0 + ' n1=' + gE.trapN1);
    check('(3a) salamander は単頭ボス + breathDice (溶岩の吐瀉) / multiHead でない / fear・glare 無し', gE.sal && gE.sal.isBoss === true && gE.sal.breath === true && gE.sal.multi === false && gE.sal.fear === false && gE.sal.glare === false, JSON.stringify(gE.sal));
    check('(3b) salamander シート 576x480/96/6 / bodyRatio 未設定 / displaySize 140', gE.sal && gE.sal.sheetW === 576 && gE.sal.sheetH === 480 && gE.sal.frameW === 96 && gE.sal.cols === 6 && gE.sal.ratio === false && gE.sal.disp === 140, JSON.stringify(gE.sal));
    check('(3c) LORE salamander = arcana / CR5 (SRD 脅威度)', gE.lore.skill === 'arcana' && gE.lore.cr === 5, JSON.stringify(gE.lore));
    check('(4a) 開幕の語り 4 行 / クリア締め固有文あり / タイトル解決', gE.narr === 4 && gE.clearNar === true && typeof gE.title === 'string' && gE.title.indexOf('火口の社') === 0, 'narr=' + gE.narr + ' clear=' + gE.clearNar + ' title=' + gE.title);
    check('(5a) A2 = athletics / DC15 / warrior,dwarf / damageOnFumble', gE.a2 && gE.a2.check === 'athletics' && gE.a2.dc === 15 && gE.a2.classes === 'warrior,dwarf' && gE.a2.fumble === true, JSON.stringify(gE.a2));

    await sleep(2000);
    check('(Z) pageerror 0', pageerr.length === 0, pageerr.length ? JSON.stringify(pageerr) : 'none');
  } catch (e) {
    check('(FATAL) 例外なく通し', false, String((e && e.message) || e));
  } finally {
    await browser.close(); srv.close();
  }

  const pass = results.filter(r => r.ok).length, total = results.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)));
  // --negative: 全変異が「予告どおりの赤」を出すべき = 1 本でも全部 PASS なら牙が無い
  if (NEGATIVE || ONLY_MUT) {
    const expectRed = new Set();
    const names = ONLY_MUT ? [ONLY_MUT] : Object.keys(MUTATIONS);
    for (const n of names) (MUTATIONS[n].expect || []).forEach(x => expectRed.add(x));
    const redHit = results.filter(r => !r.ok && [...expectRed].some(x => r.name.indexOf(x) === 0)).length;
    console.log('  [negative] 予告した赤 ' + [...expectRed].join(',') + ' のうち ' + redHit + ' 本が実際に赤');
    process.exit(redHit >= 1 ? 0 : 1);
  }
  process.exit(pass === total ? 0 : 1);
})();
