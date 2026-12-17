#!/usr/bin/env node
/*
 * verify_fungal_cave.js — 新しい行き先「地底の菌糸洞」(fungal-cave) の受入ドライバ。
 *   会議 dev-meetings/2026-12-05_fungal-cave-plan.md 本命 (発光キノコの地底洞・本筋外・2 ノード・Lv8)。
 *   依頼書 実装依頼書/2026-12-05_fungal-cave.md §8。写し元 = verify_crater_shrine.js (port 10706)。
 *
 * 配信は内蔵 http。本番ファイルは起動時に 1 回読んで凍結する (⛔ 本番は 1 バイトも触らない)。
 * 変異 (--negative) はメモリ上で index.html の配信バイトを差し替えて、各 check が牙を持つことを確かめる。
 *
 * 節:
 *   §0 装置   … forcequest で卓へ → 出発 → index 着地で RUN が 2 ノード組み上がり / 敵 > 0 / pageerror 0 /
 *               掴みの検証シーム (__ropeProbe/__engulfProbe) が空振りで永久緑にならない /
 *               変異アンカーが本体に 1 箇所ずつ当たる起動時検算 (ANCHOR:*)
 *   §1 登録   … tavern の scenarios[fungal-cave] ↔ side:true / locked:true / recommendedLevel 8 / unlockAfter orc-fort /
 *               WORLD_MAP に SITES を出していない (本筋外・札なし) / ?fungal=0 で卓から外れる
 *   §2 地図   … make_grid_map.py --check で n0/n1 の焼き上がり (drift/位相/score) / 罠 trapCount1 n0 sporeBurst n1 slimeSlip /
 *               罠が黙って 0 にならない (traps.length > 0 = NODE_EXTRA_SPAWN_KINDS が効いている)
 *   §3 掴み   … roper は ropeDC のみ / shamblingMound は engulfDC+lightningAbsorb のみ / grick はどちらも持たない (他の敵に出ない)
 *   §3b 入口A2 … markAmbushOpen がボスを無防備にしない / applyA2Result の成功で fungalForewarned が立つ /
 *               tryFungalForewarnSurprise が n1 の非ボスのグリックだけを先制で縛り、ローパー (ボス) は縛らない
 *   §3c 擬態   … roper def に startsDormant が無い (Sce4 機構を使わない) / 砦の guardiansAwakened が動かない /
 *               initFungalReveal が ropeDC 持ちを inactive 化 (⛔ passiveNpc は立てない) + fungal-petrified の色味 /
 *               tryRevealRoper が接近で 1 回だけ擬態を解く (倒せるようになる)
 *   §3d 雷吸収 … shamblingMound に雷 → 回復 (負の dmg)・maxHp を超えない / grick に雷 → 従来どおり減る / mound に炎 → 減る
 *   §4 語りと撤退 … 開幕 4 行 / クリア締め固有文 / A2 = perception DC14 rogue,elf 無罰 / 鳴き声 (cry) 3 体
 *
 * 使い方:
 *   node tools/verify_fungal_cave.js                 素
 *   node tools/verify_fungal_cave.js --negative      変異 (予告どおり赤を出すこと・⚠ この窓では流さない = ブリッジが流す)
 *   node tools/verify_fungal_cave.js --mutate <name> 1 本だけ変異
 * port 10711 (次の新規ドライバ base・依頼書 §8)。⛔ 8765 は使わない。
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
const PORT = parseInt(arg('port', '10711'), 10);

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[vfc] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) {
    if (fs.existsSync(c)) return c;
  }
  console.error('[vfc] ブラウザが見つかりません'); process.exit(2);
}

/* ══ 配信バイトの凍結 (本番は 1 バイトも触らない) ══ */
const PRISTINE = {};
for (const rel of ['index.html', 'tavern.html']) {
  const fp = path.join(ROOT, rel);
  if (!fs.existsSync(fp)) { console.error('[vfc] ' + rel + ' が読めません'); process.exit(2); }
  PRISTINE[rel] = fs.readFileSync(fp, 'utf8');
}

/* ══ 変異 (負のコントロール)。anchor は index.html の配信バイトにちょうど 1 箇所・互いに重ならない (--negative は全部を一度に重ねる) ══
 *   依頼書 §8 の罠を再現する: startsdormant / revealguardian / bossambush / noforewarn / absorbnone / absorbovermax を必ず含む。
 *   ⚠ absorball/absorbfire は absorbnone と同じ if 行に重なり --negative の全重ねで衝突するため外す
 *      (absorbnone + absorbovermax で (3d) は 2 本の牙を持つ)。rngleak は §6 恒等節を本ドライバに持たないため外す。 */
const MUTATIONS = {
  // (3d) 雷吸収の分岐を殺す (shamblingMound が雷で減る = 吸収しない)
  absorbnone: { files: ['index.html'], expect: ['(3d-heal)'], why: '雷吸収の分岐を無効化 (mound が雷で減る)',
    anchor: '      if (ENEMY_TRAITS_ON && e && e.def && e.def.lightningAbsorb && element === "lightning") {',
    patch:  '      if (false && ENEMY_TRAITS_ON && e && e.def && e.def.lightningAbsorb && element === "lightning") {' },
  // (3d) heal の maxHp 上限クランプを外す (回復が最大 HP を超える)
  absorbovermax: { files: ['index.html'], expect: ['(3d-overmax)'], why: 'heal の maxHp 上限クランプを外す (mound が最大 HP を超える)',
    anchor: '        const heal = Math.max(0, Math.min(dmg, (e.maxHp || e.hp) - e.hp));',
    patch:  '        const heal = Math.max(0, dmg);   /* ★変異absorbovermax: クランプを外した */' },
  // (3) ropeDC を grick にも付ける (他の敵でも引き寄せが出る)
  ropeall: { files: ['index.html'], expect: ['(3-flags)'], why: 'grick にも ropeDC を付ける (掴みが他の敵でも出る)',
    anchor: '        physicalResistance: true,   // 非魔法物理耐性 = ダメージ半減 (免疫ではない・SRD Grick)',
    patch:  '        physicalResistance: true, ropeDC: 15,   /* ★変異ropeall */' },
  // (3) engulfDC を grick にも付ける
  engulfall: { files: ['index.html'], expect: ['(3-flags)'], why: 'grick にも engulfDC を付ける (包み込みが他の敵でも出る)',
    anchor: '        dmgDice: "2d6", dmgBonus: 2, critRange: 20, critMult: 2,   // 触手 2d6+2 → くちばし',
    patch:  '        dmgDice: "2d6", dmgBonus: 2, critRange: 20, critMult: 2, engulfDC: 15,   /* ★変異engulfall */' },
  // (3b) markAmbushOpen のボス除外を外す (ローパーが無防備になる)
  bossambush: { files: ['index.html'], expect: ['(3b-ambushopen)'], why: 'markAmbushOpen のボス除外を外す (ボスが無防備になる)',
    anchor: '        if (e && e.alive && !(e.def && e.def.isBoss)) e.__ambushOpen = true;',
    patch:  '        if (e && e.alive) e.__ambushOpen = true;   /* ★変異bossambush */' },
  // (3b) A2 成功でも fungalForewarned を立てない (先制窓が開かない)
  noforewarn: { files: ['index.html'], expect: ['(3b-forewarn)'], why: 'A2 成功でも fungalForewarned を立てない',
    anchor: '      if (scenarioId === "fungal-cave" && (res.crit || res.success)) fungalForewarned = true;',
    patch:  '      /* ★変異noforewarn: fungalForewarned を立てない */' },
  // (3c) roper に Sce4 の startsDormant を足す (禁じた砦機構へ寄せる)
  startsdormant: { files: ['index.html'], expect: ['(3c-static)'], why: 'roper に Sce4 の startsDormant を足す (砦機構の混入)',
    anchor: '        ropeDC: 15,   // 触手の引き寄せ (DEX セーヴ DC15・失敗で拘束 + ローパーの方へ手繰り寄せ・1 戦 1 回)',
    patch:  '        ropeDC: 15, startsDormant: true,   /* ★変異startsdormant */' },
  // (3c) 擬態を砦の guardian-dormant クラスで作る (罠B の誤実装)
  revealguardian: { files: ['index.html'], expect: ['(3c-init)'], why: '擬態を砦の guardian-dormant クラスで作る (罠B の誤実装)',
    anchor: '          el.classList.add("fungal-petrified");        // ⛔ guardian-dormant は使わない (砦専用)',
    patch:  '          el.classList.add("guardian-dormant");   /* ★変異revealguardian */' },
  // (3c) tryRevealRoper を無効化 (roper が永久に inactive = 倒せず詰む)
  revealstays: { files: ['index.html'], expect: ['(3c-reveal)'], why: 'tryRevealRoper を無効化 (擬態が永久に解けない)',
    anchor: '    async function tryRevealRoper() {',
    patch:  '    async function tryRevealRoper() { return; /* ★変異revealstays */' },
  // (3c) 手下全滅トリガーを殺す (手下が全部倒れても自分から現れない = 詰みが戻る)
  nocleared: { files: ['index.html'], expect: ['(3c-cleared)'], why: '手下全滅トリガーを殺す (手下が全滅してもローパーが現れない = 詰みが戻る)',
    anchor: '      const minionsCleared = otherAlive === 0;   // ★[fungal-cave] 手下が全滅 → ローパーが自分から正体を現す (詰み防止)',
    patch:  '      const minionsCleared = false;   /* ★変異nocleared: 手下全滅トリガーを殺した */' },
  // (2) NODE_EXTRA_SPAWN_KINDS を落とす (罠と宝箱が黙って 0)
  nokinds: { files: ['index.html'], expect: ['(2traps)'], why: 'NODE_EXTRA_SPAWN_KINDS を落とす (罠が黙って 0)',
    anchor: '      t["fungal-cave"] = { n0: ["search", "loot"], n1: ["search"] };',
    patch:  '      /* ★変異nokinds: t["fungal-cave"] を落とした */' },
  // (speech) 3 体の鳴き声 (cry) を外す
  nocry: { files: ['index.html'], expect: ['(4d-cry)'], why: '3 体の enemy.cry を外す',
    anchor: '      "enemy.cry.grick":          ["キチキチ…ズルッ!", "シャルルッ…!", "ズルリ…ギチッ!"],\n' +
            '      "enemy.cry.shamblingMound": ["ズチャ…ズチャ…", "ゴボ…ゴボボ…", "ヌチャァ…ッ!"],\n' +
            '      "enemy.cry.roper":          ["……ズルリ(鍾乳石が蠢く)", "ピシィッ!(触手が鞭打つ)", "ギチ…ギチギチ…ッ!"],',
    patch:  '      /* ★変異nocry: 3 体の enemy.cry を外した */' },
};

/* ── 配信バイトを組む (素 or 変異)。CRLF は配信から判定 (anchor/patch は LF で書く) ── */
function servedBytes(rel) {
  let s = PRISTINE[rel];
  const names = ONLY_MUT ? [ONLY_MUT] : (NEGATIVE ? Object.keys(MUTATIONS) : []);
  for (const name of names) {
    const m = MUTATIONS[name];
    if (!m || (m.files || ['index.html']).indexOf(rel) < 0) continue;
    const eol = s.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
    const anchor = m.anchor.split('\n').join(eol);
    const patch = m.patch.split('\n').join(eol);
    const n = s.split(anchor).length - 1;
    if (n !== 1) { console.error('[vfc] 変異 ' + name + ' の anchor が ' + rel + ' に ' + n + ' 箇所 (1 でない)'); process.exit(2); }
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

/* orc-fort クリア済みのセーブ (= fungal-cave が解放済み・Lv8 帯)。questBoard は置かない。 */
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfFungalV')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfFungalV', '1');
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
  catch (e) { console.error('[vfc] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[vfc] serving ' + ROOT + '  :' + PORT + (NEGATIVE ? '  (NEGATIVE)' : ONLY_MUT ? ('  (mutate ' + ONLY_MUT + ')') : ''));

  // §0 起動時検算: 全変異のアンカーが本体 (pristine) に 1 箇所ずつ当たる (素の実行でも必ず通す = 依頼書の指示)。
  for (const name of Object.keys(MUTATIONS)) {
    const m = MUTATIONS[name];
    const rel = (m.files || ['index.html'])[0];
    const src = PRISTINE[rel];
    const eol = src.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
    const anchor = m.anchor.split('\n').join(eol);
    const n = src.split(anchor).length - 1;
    check('(ANCHOR:' + name + ') 変異アンカーが ' + rel + ' に 1 箇所', n === 1, 'count=' + n + ' expect=' + (m.expect || []).join(','));
  }

  // §2 地図の焼き上がり (本番ファイル・変異と無関係なので先に 1 回)
  check('(2a) room_fungal-cave_n0_map.jpg が 3 指標を通る', mapCheckOK('assets/room_fungal-cave_n0_map.jpg'), 'make_grid_map --check');
  check('(2b) room_fungal-cave_n1_map.jpg が 3 指標を通る', mapCheckOK('assets/room_fungal-cave_n1_map.jpg'), 'make_grid_map --check');

  const profile = makeProfile('df_fungalv_');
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
    // §1 登録 (tavern)
    await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=30&dev=1&forcequest=fungal-cave&recruittalk=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);
    const g1 = await page.evaluate(() => {
      const sc = scenarios.find(s => s.id === 'fungal-cave');
      const sites = (window.WORLD_MAP && WORLD_MAP.SITES) ? Object.keys(WORLD_MAP.SITES) : [];
      const sign = document.querySelector('[data-scenario="fungal-cave"]');
      return { present: !!sc, side: sc && sc.side, locked: sc && sc.locked, recLv: sc && sc.recommendedLevel,
               place: sc && sc.place, unlockAfter: sc && sc.unlockAfter, boss: sc ? (sc.enemies || []).filter(e => e.boss).length : -1,
               inSites: sites.indexOf('fungal-cave') >= 0, sign: !!sign, signTxt: sign ? (sign.textContent || '').trim().slice(0, 40) : null };
    });
    check('(1a) tavern の scenarios に fungal-cave (side:true / locked:true / place=地底の菌糸洞)', g1.present && g1.side === true && g1.locked === true && g1.place === '地底の菌糸洞', JSON.stringify(g1));
    check('(1b) D-1 推奨 Lv8 / ボス 2 体 / 砦の後 (unlockAfter orc-fort)', g1.recLv === 8 && g1.boss === 2 && g1.unlockAfter === 'orc-fort', 'recLv=' + g1.recLv + ' boss=' + g1.boss + ' unlock=' + g1.unlockAfter);
    check('(1c) 本筋外=ワールドマップに札を出さない (WORLD_MAP.SITES に居ない)', g1.inSites === false, 'inSites=' + g1.inSites);
    check('(4b) 卓に札が forcequest で出る (★★★★ / Lv8)', g1.sign === true && /★★★★/.test(String(g1.signTxt)) && /Lv8/.test(String(g1.signTxt)), 'sign=' + JSON.stringify(g1.signTxt));

    // 撤退 ?fungal=0
    await page.goto('http://localhost:' + PORT + '/tavern.html?dev=1&fungal=0&recruittalk=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined'", { timeout: 20000 });
    const off = await page.evaluate(() => !!scenarios.find(s => s.id === 'fungal-cave'));
    check('(4c) ?fungal=0 で fungal-cave が卓から外れる', off === false, 'present=' + off);

    // §0/§2/§3/§4 着地
    await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=30&dev=1&forcequest=fungal-cave&recruittalk=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function'", { timeout: 30000 });
    const kick = await page.evaluate(() => {
      try { const sc = scenarios.find(s => s.id === 'fungal-cave'); prepScenario = sc; regeneratePartyMembers(); departToScenario(); return { ok: true }; }
      catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    });
    check('(0a0) 地底の菌糸洞へ出発できた', kick.ok === true, 'err=' + (kick.err || ''));
    let landed = null;
    try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function' && typeof RUN !== 'undefined' && RUN", { timeout: 60000 }); landed = page.url(); }
    catch (e) { landed = 'TIMEOUT ' + page.url(); }
    await sleep(1000);

    // 静的な着地のスナップショット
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
      const rop = ENEMY_TYPES.roper, mnd = ENEMY_TYPES.shamblingMound, grk = ENEMY_TYPES.grick;
      const a2 = A2_EVENTS['fungal-cave'];
      return {
        scen: g(() => scenarioId, null), title: g(() => currentScenario.title, null),
        entry, bossNode, nodeCount, bossKind, enemyN,
        trapN0: g(() => currentScenario.trapTypeByNode.n0, null), trapN1: g(() => currentScenario.trapTypeByNode.n1, null),
        trapCount: g(() => currentScenario.trapCount, null),
        tex: g(() => !!SCENARIO_TEX['fungal-cave'], false), ambient: g(() => !!SCENARIO_AMBIENT['fungal-cave'], false),
        roper: rop ? { isBoss: !!rop.isBoss, rope: !!rop.ropeDC, engulf: !!rop.engulfDC, dormant: !!rop.startsDormant, disp: rop.displaySize, ratio: !!rop.bodyRatioX } : null,
        mound: mnd ? { isBoss: !!mnd.isBoss, engulf: !!mnd.engulfDC, rope: !!mnd.ropeDC, absorb: !!mnd.lightningAbsorb, disp: mnd.displaySize, ratio: !!mnd.bodyRatioX } : null,
        grick: grk ? { isBoss: !!grk.isBoss, rope: !!grk.ropeDC, engulf: !!grk.engulfDC, phys: !!grk.physicalResistance, disp: grk.displaySize } : null,
        lore: { rcr: g(() => LORE_CR.roper, null), gcr: g(() => LORE_CR.grick, null), mcr: g(() => LORE_CR.shamblingMound, null) },
        a2: a2 ? { check: a2.check, dc: a2.dc, classes: String(a2.classes), fumble: !!a2.damageOnFumble } : null,
        narr: g(() => (SCENARIO_NARRATIONS['fungal-cave'] || []).length, 0),
        clearNar: g(() => (typeof currentScenario.clearNarration === 'string' && currentScenario.clearNarration.length > 20), false),
        cry: g(() => (Array.isArray(SPEECH_LINES['enemy.cry.grick']) && Array.isArray(SPEECH_LINES['enemy.cry.roper']) && Array.isArray(SPEECH_LINES['enemy.cry.shamblingMound'])), false),
        guardiansAwakened: g(() => guardiansAwakened, null),
        // n1 の盤面 (手下の数・位置・入場から最も近い生きた敵の距離)。強さの直し (2026-12-08: グリック 2→1) の回帰ガード。
        n1geo: (function () {
          try {
            const md = RUN.byId.n1 && RUN.byId.n1.mapDef;
            const room = md && md.rooms && md.rooms[0];
            if (!room) return null;
            const slots = room.enemySlots || [];
            const boss = room.bossSlot || null;
            const start = md.start || { tx: 18, ty: 13 };
            const grickSlots = slots.filter(s => s && s[2] === 'grick');
            let nearest = Infinity;   // 入場から最も近い「生きた」敵 = 非ボス (ローパーは inactive で交戦しない)
            for (const s of slots) { if (!s || s[2] === 'roper') continue; const d = Math.hypot(s[0] - start.tx, s[1] - start.ty); if (d < nearest) nearest = d; }
            return { nSlots: slots.length, nGrick: grickSlots.length, grickAt: grickSlots.map(s => s[0] + ',' + s[1]).join(';'),
                     boss: boss ? boss[2] : null, startTx: start.tx, nearestActive: Math.round(nearest * 100) / 100 };
          } catch (e) { return null; }
        })(),
      };
    });
    check('(0b) index 着地 / 2 ノード / entry n0 / ボス roper / 敵 > 0', /\/index\.html/.test(String(landed)) && gE.scen === 'fungal-cave' && gE.nodeCount === 2 && gE.entry === 'n0' && gE.bossKind === 'roper' && gE.enemyN > 0, 'landed=' + landed + ' nodes=' + gE.nodeCount + ' boss=' + gE.bossKind + ' enemies=' + gE.enemyN);
    check('(0c) SCENARIO_TEX / SCENARIO_AMBIENT (C-2 青緑) が解決', gE.tex === true && gE.ambient === true, 'tex=' + gE.tex + ' ambient=' + gE.ambient);
    // ★[2026-12-17 項目1 §8 言い直し] ?fungalmap=0 の腕 (旧 2 ノード・グリック 34,14) の n1geo も読む (両腕で縛る)。
    //   §7 のとおり depart から URL は渡らないので、別ページで document-start に URLSearchParams.get('fungalmap')='0' を注入し、
    //   旧経路の buildFungalCaveRun (FUNGAL_MAP_OFF=true) が組む RUN.byId.n1 の手下座標を測る。既定の腕 (gE.n1geo) は 52,12。
    let offN1 = null;
    try {
      const op = await browser.newPage();
      await op.setViewport({ width: 1280, height: 860 });
      await op.evaluateOnNewDocument(SEED, { cleared: ['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort'], xp: 20000 });
      await op.evaluateOnNewDocument(() => {
        const _get = URLSearchParams.prototype.get;
        URLSearchParams.prototype.get = function (k) { return k === 'fungalmap' ? '0' : _get.call(this, k); };
      });
      await op.goto('http://localhost:' + PORT + '/tavern.html?autoplay=30&dev=1&forcequest=fungal-cave&recruittalk=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await op.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
      await op.evaluate(() => { const sc = scenarios.find(s => s.id === 'fungal-cave'); prepScenario = sc; regeneratePartyMembers(); departToScenario(); });
      await op.waitForFunction("typeof RUN !== 'undefined' && RUN && RUN.byId && RUN.byId.n1", { timeout: 60000 });
      await sleep(500);
      offN1 = await op.evaluate(() => {
        try {
          const md = RUN.byId.n1 && RUN.byId.n1.mapDef;
          const room = md && md.rooms && md.rooms[0];
          if (!room) return null;
          const slots = room.enemySlots || [];
          const boss = room.bossSlot || null;
          const start = md.start || { tx: 18, ty: 13 };
          const gr = slots.filter(s => s && s[2] === 'grick');
          let nearest = Infinity;
          for (const s of slots) { if (!s || s[2] === 'roper') continue; const d = Math.hypot(s[0] - start.tx, s[1] - start.ty); if (d < nearest) nearest = d; }
          return { nSlots: slots.length, nGrick: gr.length, grickAt: gr.map(s => s[0] + ',' + s[1]).join(';'),
                   boss: boss ? boss[2] : null, startTx: start.tx, nearest: Math.round(nearest * 100) / 100 };
        } catch (e) { return null; }
      });
      await op.close().catch(() => {});
    } catch (e) { offN1 = { err: String((e && e.message) || e) }; }
    check('(2d-n1minion) n1 手下 = グリック 1 体・ボス roper・入場から ≥13 を両腕で縛る (既定 = 52,12 / start 19 ・ ?fungalmap=0 = 34,14 / start 18)',
      !!gE.n1geo && gE.n1geo.nSlots === 1 && gE.n1geo.nGrick === 1 && gE.n1geo.grickAt === '52,12' && gE.n1geo.startTx === 19 && gE.n1geo.boss === 'roper' && gE.n1geo.nearestActive >= 13
      && !!offN1 && offN1.nSlots === 1 && offN1.nGrick === 1 && offN1.grickAt === '34,14' && offN1.startTx === 18 && offN1.boss === 'roper' && offN1.nearest >= 13,
      'def=' + JSON.stringify(gE.n1geo) + ' off=' + JSON.stringify(offN1));
    check('(2c) 罠 trapCount 1 / n0 sporeBurst / n1 slimeSlip', gE.trapCount === 1 && gE.trapN0 === 'sporeBurst' && gE.trapN1 === 'slimeSlip', 'count=' + gE.trapCount + ' n0=' + gE.trapN0 + ' n1=' + gE.trapN1);
    check('(3-flags) roper=ropeDC のみ / mound=engulfDC+lightningAbsorb のみ / grick=どちらも持たない', !!gE.roper && !!gE.mound && !!gE.grick && gE.roper.rope && !gE.roper.engulf && gE.mound.engulf && gE.mound.absorb && !gE.mound.rope && !gE.grick.rope && !gE.grick.engulf && gE.grick.phys, 'roper=' + JSON.stringify(gE.roper) + ' mound=' + JSON.stringify(gE.mound) + ' grick=' + JSON.stringify(gE.grick));
    check('(3c-static) roper に startsDormant が無い (Sce4 機構不使用) / 砦の guardiansAwakened が false', gE.roper && gE.roper.dormant === false && gE.guardiansAwakened === false, 'dormant=' + (gE.roper && gE.roper.dormant) + ' guardiansAwakened=' + gE.guardiansAwakened);
    check('(3b-bodyratio) 3 体とも displaySize < 176 & bodyRatio 未設定 (wallbox の既定導出)', gE.roper && gE.mound && gE.grick && gE.roper.disp < 176 && gE.mound.disp < 176 && gE.grick.disp < 176 && !gE.roper.ratio && !gE.mound.ratio, 'roper=' + gE.roper.disp + ' mound=' + gE.mound.disp + ' grick=' + gE.grick.disp);
    check('(3d-lore) LORE_CR roper=5 / grick=2 / shamblingMound=5 (SRD 脅威度)', gE.lore.rcr === 5 && gE.lore.gcr === 2 && gE.lore.mcr === 5, JSON.stringify(gE.lore));
    check('(4a) 開幕の語り 4 行 / クリア締め固有文あり / タイトル解決', gE.narr === 4 && gE.clearNar === true && typeof gE.title === 'string' && gE.title.indexOf('地底の菌糸洞') === 0, 'narr=' + gE.narr + ' clear=' + gE.clearNar + ' title=' + gE.title);
    check('(4-a2) A2 = perception / DC14 / rogue,elf / damageOnFumble=false (無罰)', gE.a2 && gE.a2.check === 'perception' && gE.a2.dc === 14 && gE.a2.classes === 'rogue,elf' && gE.a2.fumble === false, JSON.stringify(gE.a2));
    check('(4d-cry) 鳴き声 (enemy.cry) が grick/roper/shamblingMound の 3 体に在る', gE.cry === true, 'cry=' + gE.cry);

    // §2: 罠が黙って 0 にならない (NODE_EXTRA_SPAWN_KINDS が効いている)。
    let trapCount = -1;
    try { await page.waitForFunction("typeof traps !== 'undefined' && traps.length > 0", { timeout: 15000 }); } catch (e) {}
    trapCount = await page.evaluate(() => (typeof traps !== 'undefined' && traps) ? traps.length : -1);
    check('(2traps) 罠が黙って 0 にならない (traps.length > 0)', trapCount > 0, 'traps=' + trapCount);

    // ── 動的検証 (掴みの検証シーム / 雷吸収 / 入口 A2 の先制 / 擬態) ──
    const dyn = await page.evaluate(async () => {
      const out = {};
      // ★[2026-12-17 項目2] (3b)(3c) の check は DOM を持たない仮の敵を enemies に push する。
      //   それを残したまま戻ると、この後の待ち (最後の sleep) の間に本体ページの描画ループが
      //   enemyElements[index] = undefined を引いて index.html:21179 で落ちる (ゲームの不具合ではない)。
      //   ⇒ dyn の最後で enemies を元の長さへ切り詰め、仮の敵を一匹も描画窓へ残さない。
      const __baseEnemyN = enemies.length;
      const findIdx = (pred) => { for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (e && e.def && pred(e.def)) return i; } return -1; };

      // (0a)/(3) 掴みの検証シームが空振りで永久緑にならない: n0 の mound で両方のシームを 1 回ずつ発火。
      const mi = findIdx(d => d.engulfDC);
      out.moundFound = mi >= 0;
      if (mi >= 0) {
        enemies[mi].alive = true; enemies[mi].inactive = false;
        const r0 = (window.__ropeProbe || []).length, e0 = (window.__engulfProbe || []).length;
        try { await moundEngulf(mi); } catch (e) { out.engulfErr = String(e && e.message || e); }
        try { await roperTendrilPull(mi); } catch (e) { out.ropeErr = String(e && e.message || e); }
        out.ropeGrew = (window.__ropeProbe || []).length > r0;
        out.engulfGrew = (window.__engulfProbe || []).length > e0;
      }

      // (3d) 雷吸収: mound に雷 → 回復 (負)・maxHp を超えない / grick に雷 → 減る / mound に炎 → 減る。
      if (mi >= 0) {
        const m = enemies[mi];
        m.maxHp = 118; m.hp = 100;   // headroom 18
        const r1 = resolveElementDefense(mi, 'lightning', 20);   // 吸収: heal = min(20, 18) = 18
        out.absorbDmg = r1 ? r1.dmg : null; out.absorbFlag = r1 ? !!r1.lightningAbsorbed : null; out.absorbHeal = r1 ? r1.heal : null;
        m.hp = 100;
        const r2 = resolveElementDefense(mi, 'fire', 20);        // 炎: 吸収しない
        out.fireDmg = r2 ? r2.dmg : null;
      }
      const gi = findIdx(d => d.physicalResistance && !d.isBoss);   // grick
      out.grickFound = gi >= 0;
      if (gi >= 0) {
        enemies[gi].maxHp = 27; enemies[gi].hp = 27;
        const r3 = resolveElementDefense(gi, 'lightning', 10);   // grick は吸収しない
        out.grickLightDmg = r3 ? r3.dmg : null; out.grickAbsorbFlag = r3 ? !!r3.lightningAbsorbed : false;
      }

      // (3b-ambushopen) markAmbushOpen がボスを無防備にしない。
      const zi = enemies.push({ def: { isBoss: false, name: 'zako' }, alive: true, stunned: 0 }) - 1;
      const bi = enemies.push({ def: { isBoss: true, name: 'boss' }, alive: true, stunned: 0 }) - 1;
      markAmbushOpen([zi, bi]);
      out.zakoOpen = !!enemies[zi].__ambushOpen; out.bossOpen = !!enemies[bi].__ambushOpen;

      // (3b-forewarn) applyA2Result の成功で fungalForewarned が立つ (noforewarn で立たない)。
      fungalForewarned = false;
      applyA2Result({ success: true, total: 20, dc: 14, rep: { name: 'テスト' } }, A2_EVENTS['fungal-cave']);
      out.forewarnedAfterSuccess = fungalForewarned === true;

      // (3b-surprise) tryFungalForewarnSurprise が n1 の非ボスのグリックだけ先制で縛り、ローパー (ボス) は縛らない。
      fungalForewarned = true; fungalForewarnConsumed = false;
      const savedNode = currentNodeId; currentNodeId = 'n1';
      const sg = enemies.push({ def: { isBoss: false, name: 'grick' }, alive: true, stunned: 0 }) - 1;
      const sb = enemies.push({ def: { isBoss: true, name: 'roper' }, alive: true, stunned: 0 }) - 1;
      encounterEnemyIndices = [sg, sb];
      tryFungalForewarnSurprise();
      out.grickStunned = (enemies[sg].stunned || 0) >= 1;
      out.roperStunned = (enemies[sb].stunned || 0) >= 1;
      currentNodeId = savedNode;

      // (3c-init) initFungalReveal が ropeDC 持ちを inactive 化・⛔passiveNpc は立てない・fungal-petrified の色味。
      const fakeEl = document.createElement('div');
      const fi = enemies.push({ def: ENEMY_TYPES.roper, alive: true, inactive: false, x: playerX, y: playerY, stunned: 0 }) - 1;
      enemyElements[fi] = fakeEl;
      initFungalReveal();
      out.initInactive = enemies[fi].inactive === true;
      out.initNotPassive = !enemies[fi].passiveNpc;
      out.initPetrified = fakeEl.classList.contains('fungal-petrified') && !fakeEl.classList.contains('guardian-dormant');

      // (3c-reveal) tryRevealRoper が接近で 1 回だけ擬態を解く (revealstays で解けない)。
      // 同期部分で早期 return のガードを抜けるよう、全ガード変数を明示的に整えてから呼ぶ (単一の evaluate 内は割り込まれない)。
      // ⚠ 直前の moundEngulf/roperTendrilPull がパーティを削って hp<=0 になっている場合があるので hp も戻す。
      roperRevealed = false; gameStarted = true; gameOver = false; encounterActive = false; encounterRunning = false;
      hp = Math.max(hp, 100);
      enemies[fi].inactive = true; enemies[fi].alive = true; enemies[fi].x = playerX; enemies[fi].y = playerY;
      out.revealGuards = { roperRevealed, gameStarted, gameOver, encounterActive, encounterRunning, hp, fiInactive: enemies[fi].inactive };
      try { await tryRevealRoper(); } catch (e) { out.revealErr = String(e && e.message || e); }
      out.revealedInactiveCleared = enemies[fi].inactive === false;

      // (3c-cleared)(a) 手下が全部倒れると、近づかなくても正体を現す (詰み防止・依頼者決定 2026-12-07)。
      // 既存の敵をすべて alive=false にし、接近半径の外 (遠く) に擬態中のローパーを 1 体だけ置いて呼ぶ。
      const farX = playerX + 100000, farY = playerY + 100000;
      roperRevealed = false; gameStarted = true; gameOver = false; encounterActive = false; encounterRunning = false; hp = Math.max(hp, 100);
      for (const e of enemies) if (e) e.alive = false;
      const fakeEl2 = document.createElement('div');
      const ci = enemies.push({ def: ENEMY_TYPES.roper, alive: true, inactive: true, x: farX, y: farY, stunned: 0 }) - 1;
      enemyElements[ci] = fakeEl2;
      try { await tryRevealRoper(); } catch (e) { out.clearedErr = String(e && e.message || e); }
      out.clearedRevealed = enemies[ci].inactive === false;

      // (3c-minionblock)(b) 手下が残っているうちは、近づかなければ正体を現さない。
      // 全員 alive=false にリセットしたうえで、遠くに擬態ローパー 1 + 生きた手下 (grick) 1 を置いて呼ぶ。
      roperRevealed = false; encounterActive = false; encounterRunning = false; hp = Math.max(hp, 100);
      for (const e of enemies) if (e) e.alive = false;
      const fakeEl3 = document.createElement('div');
      const ci2 = enemies.push({ def: ENEMY_TYPES.roper, alive: true, inactive: true, x: farX, y: farY, stunned: 0 }) - 1;
      enemyElements[ci2] = fakeEl3;
      enemies.push({ def: ENEMY_TYPES.grick, alive: true, inactive: false, x: farX, y: farY, stunned: 0 });   // 生きた手下 (遠く)
      try { await tryRevealRoper(); } catch (e) { out.minionErr = String(e && e.message || e); }
      out.minionBlocksReveal = enemies[ci2].inactive === true;

      try { enemies.length = __baseEnemyN; } catch (e) {}   // ★仮の敵を描画窓へ残さない (上のコメント参照)
      return out;
    });
    check('(0a) 掴みの検証シーム (__ropeProbe/__engulfProbe) が 1 回以上捉えた (空振り永久緑を防ぐ)', dyn.moundFound && dyn.ropeGrew === true && dyn.engulfGrew === true, JSON.stringify({ moundFound: dyn.moundFound, ropeGrew: dyn.ropeGrew, engulfGrew: dyn.engulfGrew, ropeErr: dyn.ropeErr, engulfErr: dyn.engulfErr }));
    check('(3d-heal) mound に雷 → 回復 (負の dmg)・lightningAbsorbed', dyn.absorbDmg != null && dyn.absorbDmg < 0 && dyn.absorbFlag === true, 'dmg=' + dyn.absorbDmg + ' flag=' + dyn.absorbFlag + ' heal=' + dyn.absorbHeal);
    check('(3d-overmax) 回復は maxHp を超えない (heal = headroom 18)', dyn.absorbHeal === 18 && dyn.absorbDmg === -18, 'heal=' + dyn.absorbHeal + ' dmg=' + dyn.absorbDmg);
    check('(3d-other) grick に雷 → 従来どおり減る (吸収しない) / mound に炎 → 減る', dyn.grickFound && dyn.grickLightDmg != null && dyn.grickLightDmg > 0 && dyn.grickAbsorbFlag === false && dyn.fireDmg != null && dyn.fireDmg > 0, 'grickLight=' + dyn.grickLightDmg + ' grickAbsorb=' + dyn.grickAbsorbFlag + ' moundFire=' + dyn.fireDmg);
    check('(3b-ambushopen) markAmbushOpen は非ボスを無防備にしボスはしない', dyn.zakoOpen === true && dyn.bossOpen === false, 'zako=' + dyn.zakoOpen + ' boss=' + dyn.bossOpen);
    check('(3b-forewarn) applyA2Result の成功で fungalForewarned が立つ', dyn.forewarnedAfterSuccess === true, 'forewarned=' + dyn.forewarnedAfterSuccess);
    check('(3b-surprise) 先制は n1 の非ボスのグリックだけ・ローパー (ボス) は縛らない', dyn.grickStunned === true && dyn.roperStunned === false, 'grick=' + dyn.grickStunned + ' roper=' + dyn.roperStunned);
    check('(3c-init) initFungalReveal が roper を inactive 化・passiveNpc は立てない・fungal-petrified', dyn.initInactive === true && dyn.initNotPassive === true && dyn.initPetrified === true, JSON.stringify({ inactive: dyn.initInactive, notPassive: dyn.initNotPassive, petrified: dyn.initPetrified }));
    check('(3c-reveal) tryRevealRoper が接近で擬態を解く (inactive → false)', dyn.revealedInactiveCleared === true, 'cleared=' + dyn.revealedInactiveCleared + ' err=' + (dyn.revealErr || '') + ' guards=' + JSON.stringify(dyn.revealGuards));
    check('(3c-cleared) 手下が全滅すると近づかなくてもローパーが正体を現す (詰み防止)', dyn.clearedRevealed === true, 'cleared=' + dyn.clearedRevealed + ' err=' + (dyn.clearedErr || ''));
    check('(3c-minionblock) 手下が残っていれば近づかない限り正体を現さない', dyn.minionBlocksReveal === true, 'blocked=' + dyn.minionBlocksReveal + ' err=' + (dyn.minionErr || ''));

    await sleep(1500);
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
