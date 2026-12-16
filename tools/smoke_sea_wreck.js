#!/usr/bin/env node
/*
 * smoke_sea_wreck.js — 新しい行き先「近海の難破船」(sea-wreck) の着地スモーク。
 * smoke_raider_camp.js の §A〜§Z を写したもの。forcequest で卓へ載せ → 出発 → index 着地で
 * RUN が 2 ノード組み上がり / ボス = sahuaginChieftain / A2 = perception DC14 / 罠 = pit,miasma /
 * 全表解決 (SCENARIO_TEX・ENEMY_TYPES の鱗の魔物) / pageerror 0 を確かめる。
 * 使い方: node tools/smoke_sea_wreck.js [--headful] [--port 10722]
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
const PORT = parseInt(arg('port', '10722'), 10);
/* ★[2026-12-17 項目2] §8 = 廃坑縮尺化の受入 (お手本 = verify_crater_shrine.js の §8)。
 *   node tools/smoke_sea_wreck.js            素 (§A-§Z の 12 + §8 の 6 = 18)
 *   node tools/smoke_sea_wreck.js --negative 変異 3 本 (§8 の負のコントロール) が予告どおり赤を出すこと + 罠E
 *   node tools/smoke_sea_wreck.js --negative --only bridgesandblock  §8 の 1 変異だけ */
const NEGATIVE = has('negative');
const PORT8 = parseInt(arg('port8', String(PORT + 10)), 10);   // §8 の素/変異はここから (素 PORT8・変異 PORT8+1〜)
const ONLY8 = (arg('only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const J = (x) => JSON.stringify(x);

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

/* lizard-swamp クリア済みのセーブ (= sea-wreck が解放済み)。questBoard は置かない。 */
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfWreckPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
      });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfWreckPurged', '1');
  } catch (e) {}
}

/* ══════════════════════════════════════════════════════════════════════════════
 * ★[2026-12-17 項目2] §8 = 近海の難破船の廃坑縮尺化 (a0big 33×22 / a1big 39×23) の受入。
 *   index.html だけ凍結し、変異 (--negative) はその文字列をメモリ上で差し替える (⛔ 本番ファイルは 1 バイトも触らない)。
 *   お手本 = tools/verify_crater_shrine.js の §8 / 負のコントロール 3 本 / 罠E。
 *   (8a) n0=a0big(33×22・outdoor あり) / n1=a1big(39×23・outdoor 無し)・__largeRoomSize が両ノードで非 null
 *   (8b) 本番 blocked == 実装依頼書/sea-wreck-maps/ の表 2 枚で全行一致 + 4 近傍 BFS (起点→出口/各敵・孤立 0・
 *        渡し板を塞いでも砂州で/砂州を塞いでも渡し板で出口へ・頭目 5×5 '.'・入場→ボス到達)
 *   (8c) 敵の内訳 (n0 sahuagin3+plagueFrog2 の 2 群 / n1 sahuagin1+plagueFrog2+頭目1) + §5 距離 + A2 spot (25,13) + 入場で encActive 偽
 *   (8d) ⭐⭐ A2 (足跡) が最初の戦闘より先に開く (実際に歩かせて tA2 < tCombat を計る)
 *   (8e) ?wreckmap=0 で旧 n0big/n1big へ反転・A2 spot が (2,0)=(18,13) へ (既定 = a0big/a1big との両腕反転)
 *   (8f) 起動時 lint error 0 (buildSeaWreckRun を DFMapDef.lintRun に掛けて errors 0・graph の aspect/gate/dir 0) + pageerror 0
 * ══════════════════════════════════════════════════════════════════════════════ */
const F_INDEX = 'index.html';
const PRISTINE_INDEX = fs.readFileSync(path.join(ROOT, F_INDEX), 'utf8');
const BOSS = 'sahuaginChieftain';
const A2_KEY = 'a2_wreck_scout';
const WRECK_TYPES = ['sahuagin', 'plagueFrog', 'sahuaginChieftain'];   // 難破船の盤面に載ってよい鍵
const EIGHT_IDS = ['(8a)', '(8b)', '(8c)', '(8d)', '(8e)', '(8f)'];
function vetFail(msg) { console.error('[vet] ⛔ ' + msg); process.exit(2); }
function countOf(hay, needle) { let n = 0, i = 0; while ((i = hay.indexOf(needle, i)) >= 0) { n++; i += needle.length; } return n; }

/* MASK の正本 (実装依頼書の表 2 枚)。本番 a0/a1 の blocked が全行これと一致するか見る。 */
function readMask(rel, rows, cols) {
  let R;
  try { R = fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').map((s) => s.replace(/\r$/, '')); }
  catch (e) { vetFail('mask が読めない: ' + rel); }
  while (R.length && R[R.length - 1] === '') R.pop();
  if (R.length !== rows || R.some((r) => r.length !== cols)) vetFail(rel + ' が ' + rows + '×' + cols + ' でない: rows=' + R.length);
  return R;
}
const FILE_A0 = readMask(path.join('実装依頼書', 'sea-wreck-maps', 'approach-v5.mask.txt'), 22, 33);
const FILE_A1 = readMask(path.join('実装依頼書', 'sea-wreck-maps', 'cave-v3.mask.txt'), 23, 39);

/* ── §8 の変異 (負のコントロール)。anchor = index.html に 1 箇所だけの原本行 (§13-6 の一意アンカー) を使う ──
 *   a0big の渡し板 (local col14-18/row7-9) と南の砂州 (local col14-18/row15-17) の mask 行はどれも index.html に 1 箇所。
 *   頭目のタイル a1big local (32,10) の mask 行も 1 箇所。WRECK_MAP_OFF の URL 読みも 1 箇所。 */
const HIT = (k) => 'console.log("__MUTHIT__' + k + '")';
/* mask 行の local col 14-18 を '#' にする (渡し板/砂州を塞ぐ)。 */
const blockCols1418 = (m) => m.slice(0, 14) + '#####' + m.slice(19);
/* a1big の mask 行 (local 39 列) の col 32 を '#' にする (頭目のタイルを壁へ)。 */
const blockCol32 = (m) => m.slice(0, 32) + '#' + m.slice(33);
/* 原本の mask 行 (quoted) を見つけて、to へ差し替える小道具。first=true の行にだけ HIT を仕込む。 */
function maskSwap(oldMask, newMask, hitKey) {
  const from = '"' + oldMask + '"';
  const to = hitKey ? '(' + HIT(hitKey) + ', "' + newMask + '")' : '"' + newMask + '"';
  return { from, to };
}
/* a0big の渡し板 (row7,8,9) + 南の砂州 (row15,16,17) の 6 行。原本の mask はコメントが違っても各行 index.html に 1 箇所。 */
const A0_PLANK = ['#####...#..............##..######', '#####...#..............##....####', '####...................##.....###'];   // row 7,8,9
const A0_SAND  = ['#####......................######', '######.###..............#########', '############............#########'];   // row 15,16,17
const A1_BOSS_ROW = '.........##....####................####';   // a1big row 10 (local (32,10) = 頭目のタイル)
const WRECK_URL_READ = 'return new URLSearchParams(window.location.search).get("wreckmap") === "0";';

const MUTATIONS8 = {
  /* 渡し板と砂州の両方を塞ぐ → 西 (起点) と東 (出口/破孔の群れ) が切れる = (8b) 赤 */
  bridgesandblock: [].concat(
    A0_PLANK.map((m, i) => maskSwap(m, blockCols1418(m), i === 0 ? 'bridgesandblock' : null)),
    A0_SAND.map((m) => maskSwap(m, blockCols1418(m), null))),
  /* WRECK_MAP_OFF を常に真へ → 既定が旧 n0big/n1big になる = (8a)(8e) 赤 */
  wreckmapoff: [{ from: WRECK_URL_READ, to: HIT('wreckmapoff') + '; return new URLSearchParams(window.location.search).get("wreckmap") !== "__never__";' }],
  /* 頭目のタイル a1big (32,10) を壁へ → 表と不一致 + ボス到達不可 = (8b) 赤 */
  bosswall: [maskSwap(A1_BOSS_ROW, blockCol32(A1_BOSS_ROW), 'bosswall')],
};
const NEG_EXPECT8 = { bridgesandblock: ['(8b)'], wreckmapoff: ['(8a)', '(8e)'], bosswall: ['(8b)'] };
const NEG_MAYBE8 = { bridgesandblock: ['(8d)'], wreckmapoff: ['(8b)', '(8c)', '(8d)', '(8f)'], bosswall: [] };
const MUT8_ORDER = Object.keys(MUTATIONS8);

/* 起動時の装置検査 (原本で一意・注入文字列が原本に無い・印が実行される・改行を含まない・罠E) */
if (blockCols1418(A0_PLANK[0]).charAt(14) !== '#' || A0_PLANK[0].charAt(14) !== '.') vetFail('渡し板 col14 の置き換えが違う');
if (blockCol32(A1_BOSS_ROW).charAt(32) !== '#' || A1_BOSS_ROW.charAt(32) !== '.') vetFail('頭目 col32 の置き換えが違う');
if (countOf(PRISTINE_INDEX, '__MUTHIT__') !== 0) vetFail('原本 index.html に __MUTHIT__ が在る');
for (const k of MUT8_ORDER) {
  for (const e of MUTATIONS8[k]) {
    if (countOf(PRISTINE_INDEX, e.from) !== 1) vetFail('変異 ' + k + ' の注入点が 1 箇所でない (' + countOf(PRISTINE_INDEX, e.from) + '): ' + e.from.slice(0, 80));
    if (countOf(PRISTINE_INDEX, e.to) !== 0) vetFail('変異 ' + k + ' の注入文字列が原本に既に在る: ' + e.to.slice(0, 80));
    if (/[\r\n]/.test(e.to)) vetFail('変異 ' + k + ' が改行を含む');
  }
  if (!MUTATIONS8[k].some((e) => e.to.indexOf('__MUTHIT__' + k) >= 0)) vetFail('変異 ' + k + ' に実行の印が無い');
  if (!NEG_EXPECT8[k] || !NEG_EXPECT8[k].length) vetFail('変異 ' + k + ' に必ず赤の節が無い');
}
{   /* 罠E: 変異のアンカー (mask 行 / URL 読み) が他の tools/*.js のソースに出てこないこと */
  const self = path.basename(__filename);
  const peers = fs.readdirSync(path.join(ROOT, 'tools')).filter((f) => /\.js$/.test(f) && f !== self);
  const src = peers.map((f) => ({ f, s: fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8') }));
  for (const k of MUT8_ORDER) for (const e of MUTATIONS8[k]) {
    const core = e.from.trim();
    const clash = src.filter((x) => x.s.indexOf(core) >= 0).map((x) => x.f);
    if (clash.length) vetFail('変異 ' + k + ' のアンカーが他ドライバに出てくる (罠E): ' + clash.join(','));
  }
}
for (const k of ONLY8) if (!Object.prototype.hasOwnProperty.call(MUTATIONS8, k)) vetFail('未知の --only: ' + k + ' (' + MUT8_ORDER.join(' / ') + ')');

const _mut8Cache = {};
function servedIndex(key) {
  if (!key) return PRISTINE_INDEX;
  if (_mut8Cache[key] !== undefined) return _mut8Cache[key];
  let s = PRISTINE_INDEX;
  for (const e of MUTATIONS8[key]) s = s.split(e.from).join(e.to);
  if (s.split('\n').length !== PRISTINE_INDEX.split('\n').length) vetFail('変異 ' + key + ' が行数を変えた');
  if (s === PRISTINE_INDEX) vetFail('変異 ' + key + ' が何も変えていない');
  return (_mut8Cache[key] = s);
}

/* §8 のサーバ (index.html は凍結スナップ = servedIndex(mutKey)・他は本番ファイル) */
function startServer8(port, mutKey) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        let u = decodeURIComponent(req.url.split('?')[0]);
        if (u === '/') u = '/index.html';
        if (u === '/index.html') {
          res.setHeader('Content-Type', MIME['.html']); res.setHeader('Cache-Control', 'no-store');
          res.end(servedIndex(mutKey)); return;
        }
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

/* 出発前の編成 (crater の §8 と同型・4 人) */
const PARTY8 = [
  { classKey: 'warrior', isHero: true, zone: 'front', name: null, trait: null, line: null },
  { classKey: 'dwarf', isHero: false, zone: 'front', name: 'ガルド', trait: null, line: null },
  { classKey: 'cleric', isHero: false, zone: 'mid', name: 'リタ', trait: null, line: null },
  { classKey: 'mage', isHero: false, zone: 'rear', name: 'ミラ', trait: null, line: null },
];

/* いまのノードの観測 (n0 / n1 共通)。⚠ page.evaluate へは toString で渡して new Function で戻す。 */
const NODE_SNAP = (BOSS, A2KEY) => {
  const o = {};
  try { o.scen = scenarioId; } catch (e) { o.scen = null; }
  o.nodes = (RUN && RUN.graph) ? RUN.graph.nodes.map((n) => n.id + ':' + n.kind) : null;
  o.cur = currentNodeId;
  o.paintings = roomPaintings.map((p) => ({ src: p.img && p.img.src ? decodeURIComponent(p.img.src.replace(/^https?:\/\/[^/]+\//, '').split('?')[0]) : null, loaded: !!p.loaded, tw: p.tw, th: p.th }));
  o.player = { tx: Math.floor((playerX + 48) / TILE_SIZE), ty: Math.floor((playerY + 58) / TILE_SIZE) };
  const tileOf = (e) => ({ tx: Math.floor((e.x + e.def.displaySize / 2) / TILE_SIZE), ty: Math.floor((e.y + e.def.displaySize / 2) / TILE_SIZE) });
  o.enemies = enemies.map((e, i) => Object.assign({ i, type: e.type, boss: !!(e.def && e.def.isBoss), alive: !!e.alive, inactive: !!e.inactive }, tileOf(e)));
  const nd = RUN.graph.nodes.find((n) => n.id === currentNodeId);
  const ex = nd && nd.exits && nd.exits[0];
  const DV = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
  if (ex) { const d = DV[ex.dir] || [0, 0]; o.exitInner = [ex.at[0] - d[0], ex.at[1] - d[1]]; }
  o.largeRoom = (typeof window.__largeRoomSize === 'function') ? window.__largeRoomSize() : null;
  { let a2ev = null; try { a2ev = (typeof NODE_EVENTS !== 'undefined') ? NODE_EVENTS.find((e) => e.key === A2KEY) : null; } catch (e) {}
    let sp = null; try { sp = a2ev ? a2ev.spot(a2ev) : null; } catch (e) {}
    o.a2Spot = sp ? { tx: sp.tx, ty: sp.ty } : null; }
  {   /* 本番の MASK (ROOM_PAINTINGS_DEF の blocked) を paintingBlockedTilesFor で貼り先 rect へ解き、外周 (sealRing) と絵の外を壁にして
       *   「絵の中だけ」を 4 近傍 BFS (起点は宣言入場 MAPDEF.start = 変異で動かない固定データ)。二本道と頭目 5×5 もここで測る。 */
    const H = mapData.length, Wd = (mapData[0] || []).length;
    const maskWall = new Set(); let bigRect = null;
    try {
      for (const p of roomPaintings) {
        if (!p.blocked || !window.DFMapDef || typeof window.DFMapDef.paintingBlockedTilesFor !== 'function') continue;
        const rect = [p.ty, p.tx, p.ty + p.th - 1, p.tx + p.tw - 1];
        bigRect = rect;
        for (const k of window.DFMapDef.paintingBlockedTilesFor(p.blocked, rect, Wd, H)) maskWall.add(k);
        if (p.sealRing) {
          for (let c = Math.max(0, rect[1]); c <= Math.min(Wd - 1, rect[3]); c++) { if (rect[0] >= 0 && rect[0] < H) maskWall.add(rect[0] * Wd + c); if (rect[2] >= 0 && rect[2] < H) maskWall.add(rect[2] * Wd + c); }
          for (let r = Math.max(0, rect[0]); r <= Math.min(H - 1, rect[2]); r++) { if (rect[1] >= 0 && rect[1] < Wd) maskWall.add(r * Wd + rect[1]); if (rect[3] >= 0 && rect[3] < Wd) maskWall.add(r * Wd + rect[3]); }
        }
      }
    } catch (e) { bigRect = null; }
    const inRect = (x, y) => !!bigRect && y >= bigRect[0] && y <= bigRect[2] && x >= bigRect[1] && x <= bigRect[3];
    const maskOnly = (x, y) => (x < 0 || y < 0 || x >= Wd || y >= H || !inRect(x, y)) ? true : maskWall.has(y * Wd + x);
    const st = (typeof MAPDEF !== 'undefined' && MAPDEF && MAPDEF.start && typeof MAPDEF.start.tx === 'number') ? MAPDEF.start : o.player;
    const bfsFrom = (extra) => {
      const extraSet = extra || null;
      const isWall = (x, y) => maskOnly(x, y) || (extraSet && extraSet.has(y * Wd + x));
      const sx = st.tx, sy = st.ty, seen = new Set();
      const startFloor = !isWall(sx, sy);
      if (startFloor) { seen.add(sx + ',' + sy); const q = [[sx, sy]];
        while (q.length) { const cur = q.shift(), x = cur[0], y = cur[1];
          for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + d[0], ny = y + d[1], k = nx + ',' + ny; if (seen.has(k) || isWall(nx, ny)) continue; seen.add(k); q.push([nx, ny]); } } }
      return { seen, startFloor };
    };
    const main = bfsFrom(null), seen = main.seen;
    const tgt = o.enemies.filter((e) => e.alive).map((e) => ({ t: e.type, tx: e.tx, ty: e.ty, ok: seen.has(e.tx + ',' + e.ty) }));
    const exitOk = o.exitInner ? seen.has(o.exitInner[0] + ',' + o.exitInner[1]) : null;
    /* 二本道 (n0 のみ意味): 渡し板 = a0big local col14-18/row7-9 → global col34-38/row10-12 / 砂州 = local row15-17 → global row18-20 */
    const cellset = (cols, rows) => { const s = new Set(); for (const r of rows) for (const c of cols) s.add(r * Wd + c); return s; };
    const COLS = [34, 35, 36, 37, 38];
    const exitViaSand = o.exitInner ? bfsFrom(cellset(COLS, [10, 11, 12])).seen.has(o.exitInner[0] + ',' + o.exitInner[1]) : null;   // 渡し板を塞いでも砂州で
    const exitViaPlank = o.exitInner ? bfsFrom(cellset(COLS, [18, 19, 20])).seen.has(o.exitInner[0] + ',' + o.exitInner[1]) : null;   // 砂州を塞いでも渡し板で
    /* 頭目の体のマス 5×5 が全部 '.' (maskOnly=false) + BFS 到達 */
    let bossBody5x5 = null, bossReached = null;
    const sal = o.enemies.find((e) => e.type === BOSS && e.alive);
    if (sal) { bossReached = seen.has(sal.tx + ',' + sal.ty); bossBody5x5 = true;
      for (let yy = sal.ty - 2; yy <= sal.ty + 2; yy++) for (let xx = sal.tx - 2; xx <= sal.tx + 2; xx++) if (maskOnly(xx, yy)) bossBody5x5 = false; }
    o.bfs4 = { startFloor: main.startFloor, start: { tx: st.tx, ty: st.ty }, reached: seen.size, exitOk, enemies: tgt, rect: bigRect,
      exitViaSand, exitViaPlank, bossBody5x5, bossReached,
      isolated: tgt.filter((e) => !e.ok).length + (o.exitInner && !exitOk ? 1 : 0) };
  }
  o.encActive = !!encounterActive;
  return o;
};
/* 構造読み: buildSeaWreckRun のノードの絵の鍵・rect・start・boss・slots と DFMapDef.lintRun・outdoor・a0/a1 の blocked */
const STRUCT8 = () => {
  const read = (run) => ({ n: run.nodes.length, entry: run.entry, nodes: run.nodes.map((nd) => {
    const rm = nd.mapDef.rooms[0], p = rm.painting;
    const st = (nd.mapDef && nd.mapDef.start) || rm.start || null;
    return { id: nd.id, kind: nd.kind, paint: p ? p.key : null, rect: rm.rect,
      start: st ? { tx: st.tx, ty: st.ty } : null,
      boss: rm.bossSlot ? rm.bossSlot[2] : null,
      bossPos: rm.bossSlot ? { tx: rm.bossSlot[0], ty: rm.bossSlot[1], type: rm.bossSlot[2] } : null,
      slots: (rm.enemySlots || []).map((s) => ({ tx: s[0], ty: s[1], type: s[2] })) }; }) });
  const o = {};
  try { o.wreck = read(buildSeaWreckRun()); } catch (e) { o.wreck = null; o.wreckErr = String(e.message); }
  try { const D = ROOM_PAINTINGS_DEF['sea-wreck']; o.outdoor = D ? Object.keys(D).reduce((m, k) => (m[k] = !!D[k].outdoor, m), {}) : null; } catch (e) { o.outdoor = null; }
  try { const D = ROOM_PAINTINGS_DEF['sea-wreck']; o.a0blocked = (D && D.a0big && Array.isArray(D.a0big.blocked)) ? D.a0big.blocked.slice() : null; o.a1blocked = (D && D.a1big && Array.isArray(D.a1big.blocked)) ? D.a1big.blocked.slice() : null; } catch (e) { o.a0blocked = null; o.a1blocked = null; }
  try { const run = buildSeaWreckRun(); const L = window.DFMapDef.lintRun({ entry: run.entry, nodes: run.nodes }); o.lint = { e: L.errors.map((x) => x.code), w: L.warnings.map((x) => x.code) }; } catch (e) { o.lint = null; o.lintErr = String(e.message); }
  return o;
};

function mkResults8() {
  const R = [];
  R.check = (id, name, ok, detail) => {
    ok = !!ok; detail = typeof detail === 'string' ? detail : J(detail);
    R.push({ id, name, ok, detail: detail || '' });
    console.log('  ' + (ok ? 'PASS' : 'FAIL') + ' ' + id + ' ' + name + (detail ? '  — ' + detail.slice(0, 320) : ''));
  };
  return R;
}
function summarize8(R, label) {
  const pass = R.filter((r) => r.ok).length, total = R.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)) + (label ? '   ' + label : ''));
  if (pass !== total) R.filter((r) => !r.ok).forEach((r) => console.log('    ✗ ' + r.id + ' ' + r.name.slice(0, 70) + '  — ' + (r.detail || '').slice(0, 320)));
  return { pass, total };
}

async function run8(browser, port, mutKey) {
  const R = mkResults8();
  const ctx = { errs: [] };
  const base = 'http://127.0.0.1:' + port + '/';
  const pages = [];
  async function newPage() {
    const p = await browser.newPage(); pages.push(p);
    p.on('pageerror', (e) => ctx.errs.push(String((e && e.message) || e).slice(0, 200)));
    p.on('console', (m) => { let t = ''; try { t = m.text(); } catch (e) { return; } if (t.indexOf('__MUTHIT__') === 0) { const k = t.slice(10); ctx['hit_' + k] = (ctx['hit_' + k] || 0) + 1; } });
    await p.setViewport({ width: 1280, height: 800 });
    return p;
  }
  async function gotoIndex(page, q) {
    await page.goto(base + '__blank__.html', { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
    await page.evaluate((P) => {
      localStorage.clear(); sessionStorage.clear();
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '12000');
      sessionStorage.setItem('dragonfighters.currentScenario', 'sea-wreck');
      sessionStorage.setItem('dragonfighters.partyMembers', JSON.stringify(P));
    }, PARTY8).catch(() => {});
    await page.goto(base + F_INDEX + (q || ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction("typeof buildSeaWreckRun === 'function' && typeof DFMapDef !== 'undefined'", { timeout: 30000 });
  }
  try {
    /* ── 構造読み: 既定 (新 a0big/a1big) と ?wreckmap=0 (旧 n0big/n1big) ── */
    const g8 = await newPage();
    await gotoIndex(g8, '?diag=1');
    const STRUCT_DEF = await g8.evaluate(STRUCT8);
    await gotoIndex(g8, '?diag=1&wreckmap=0');
    const STRUCT_OFF = await g8.evaluate(STRUCT8);
    /* off アーム (旧 2 ノード) で startGame → A2 の spot が (2,0)=(18,13) へ戻ることを読む */
    await g8.evaluate(() => { try { startGame(); } catch (e) {} });
    await sleep(1500);
    const OFF = await g8.evaluate((A2KEY) => {
      let a2ev = null; try { a2ev = NODE_EVENTS.find((e) => e.key === A2KEY); } catch (e) {}
      let sp = null; try { sp = a2ev ? a2ev.spot(a2ev) : null; } catch (e) {}
      return { a2Spot: sp ? { tx: sp.tx, ty: sp.ty } : null, cur: (typeof currentNodeId !== 'undefined') ? currentNodeId : null };
    }, A2_KEY);
    await g8.close().catch(() => {});

    /* ── index: n0/n1 の生スナップ (既定・autoplay 無し = 静止 → (8c) の encActive 偽 を crater (8c) と同じ縛り方で読む) ── */
    const ip = await newPage();
    await gotoIndex(ip, '?diag=1');
    await ip.evaluate(() => { try { startGame(); } catch (e) {} });
    await sleep(1200);
    const N0 = await ip.evaluate((SNAP, B, A2KEY) => (new Function('return (' + SNAP + ')'))()(B, A2KEY), NODE_SNAP.toString(), BOSS, A2_KEY);
    const N1 = await ip.evaluate(async (SNAP, B, A2KEY) => {
      /* n0 の後始末 (知覚判定パネル・出口の矢印) を閉じ、落ち着いてから n1 へ入る (crater の §8 と同型) */
      const settle = { esc: 0, roll: 0, ok: false };
      const t0 = performance.now();
      while (performance.now() - t0 < 20000) {
        const ov = document.getElementById('skillCheckOverlay');
        if (ov && ov.classList.contains('show')) { const rb = document.getElementById('scRollBtn'); if (rb) rb.click(); ov.click(); settle.roll++; }
        if (document.querySelector('.exitArrow')) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); settle.esc++; }
        const calm = (typeof nodeBusy === 'undefined' || !nodeBusy) && !skillCheckActive && !dialogPaused && !document.querySelector('.exitArrow');
        if (calm) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      try { await enterNode('n1', 'right'); } catch (e) {}
      await new Promise((r) => setTimeout(r, 1400));
      const o = (new Function('return (' + SNAP + ')'))()(B, A2KEY);
      o.settle = settle;
      return o;
    }, NODE_SNAP.toString(), BOSS, A2_KEY);
    await ip.close().catch(() => {});

    /* ── (8d) ⭐⭐ A2-先開きの実測: 別ページを ?autoplay=30 で起こして「実際に歩かせ」、nodeEventFired(A2) /
     *   skillCheckActive (A2 が開いた) と encounterActive (最初の戦闘) のどちらが先に立つかを時刻/位置つきで記録する
     *   (verify_crater_shrine の (8c) の encActive 偽 を、静止でなく実歩行で裏取り。?autoplay は showCharChoice の候補0=判定なしを自動選択)。 */
    const lp = await newPage();
    await gotoIndex(lp, '?diag=1&autoplay=30');
    await lp.evaluate(() => { try { startGame(); } catch (e) {} });
    const LIVE = await lp.evaluate(async (A2KEY) => {
      const TILE = (typeof TILE_SIZE !== 'undefined') ? TILE_SIZE : 96;
      const plTile = () => ({ tx: Math.floor((playerX + 48) / TILE), ty: Math.floor((playerY + 58) / TILE) });
      const out = { a2: null, a2open: null, enc: null, startTile: plTile() };
      const t0 = performance.now(), deadline = t0 + 20000;
      while (performance.now() < deadline) {
        let fired = false; try { fired = (typeof nodeEventFired === 'function') && nodeEventFired(A2KEY); } catch (e) {}
        let open = false; try { open = (typeof skillCheckActive !== 'undefined' && skillCheckActive); } catch (e) {}
        if (open && !out.a2open) out.a2open = { t: +(performance.now() - t0).toFixed(0), pos: plTile() };
        if (fired && !out.a2) out.a2 = { t: +(performance.now() - t0).toFixed(0), pos: plTile() };
        if ((typeof encounterActive !== 'undefined' && encounterActive) && !out.enc) out.enc = { t: +(performance.now() - t0).toFixed(0), pos: plTile() };
        if ((out.a2 || out.a2open) && out.enc) break;
        await new Promise((r) => setTimeout(r, 60));
      }
      out.endTile = plTile();
      return out;
    }, A2_KEY);
    await lp.close().catch(() => {});

    /* ── §8 の判定 ── */
    const sd = STRUCT_DEF || {}, so = STRUCT_OFF || {};
    const md = sd.wreck, mdOff = so.wreck;
    const p8_0 = (N0.paintings || [])[0] || {}, p8_1 = (N1.paintings || [])[0] || {};
    const lr0 = N0.largeRoom, lr1 = N1.largeRoom, of = sd.outdoor || {};
    R.check('(8a)', 'n0 の絵 = a0big (33×22・outdoor あり) / n1 = a1big (39×23・outdoor 無し)・__largeRoomSize が両ノードで非 null',
      !!md && md.n === 2 && md.nodes[0].paint === 'a0big' && md.nodes[1].paint === 'a1big'
        && /room_sea-wreck_a0_map/.test(p8_0.src || '') && /room_sea-wreck_a1_map/.test(p8_1.src || '')
        && !!lr0 && lr0.w === 33 && lr0.h === 22 && !!lr1 && lr1.w === 39 && lr1.h === 23
        && of.a0big === true && of.a1big === false,
      { paint: md && md.nodes.map((n) => n.paint), lr: [lr0, lr1], src: [p8_0.src, p8_1.src], outdoor: { a0big: of.a0big, a1big: of.a1big } });

    const a0b = sd.a0blocked || [], a1b = sd.a1blocked || [];
    let a0eq = a0b.length === FILE_A0.length && FILE_A0.every((r, i) => a0b[i] === r);
    let a1eq = a1b.length === FILE_A1.length && FILE_A1.every((r, i) => a1b[i] === r);
    let maskDiff = null;
    if (!a0eq) { const i = FILE_A0.findIndex((r, j) => a0b[j] !== r); maskDiff = 'a0 row' + i + ' prod=' + J(a0b[i]) + ' file=' + J(FILE_A0[i]); }
    else if (!a1eq) { const i = FILE_A1.findIndex((r, j) => a1b[j] !== r); maskDiff = 'a1 row' + i + ' prod=' + J(a1b[i]) + ' file=' + J(FILE_A1[i]); }
    R.check('(8b)', '本番 blocked == approach-v5/cave-v3.mask.txt で全行一致 + 4 近傍 BFS (起点→出口/各敵・孤立 0・渡し板を塞いでも砂州で/砂州を塞いでも渡し板で出口へ・頭目 5×5 \'.\'・入場→ボス到達)',
      a0eq && a1eq
        && !!N0.bfs4 && N0.bfs4.startFloor && N0.bfs4.exitOk === true && N0.bfs4.isolated === 0
        && N0.bfs4.exitViaSand === true && N0.bfs4.exitViaPlank === true
        && !!N1.bfs4 && N1.bfs4.startFloor && N1.bfs4.isolated === 0 && N1.bfs4.bossReached === true && N1.bfs4.bossBody5x5 === true,
      { maskDiff, n0: N0.bfs4, n1: N1.bfs4 });

    const dist = (a, b) => Math.hypot(a.tx - b.tx, a.ty - b.ty);
    /* 内訳と鍵 = 実機に置かれた敵 (rendered) / 距離 = 宣言スロット (§5・§13-4 と同じ測り方。rendered は displaySize で 1 マスずれる)。 */
    const n0e = (N0.enemies || []).filter((e) => e.alive), n1e = (N1.enemies || []).filter((e) => e.alive);
    const n0sah = n0e.filter((e) => e.type === 'sahuagin'), n0frog = n0e.filter((e) => e.type === 'plagueFrog');
    const n1sah = n1e.filter((e) => e.type === 'sahuagin'), n1frog = n1e.filter((e) => e.type === 'plagueFrog'), n1boss = n1e.filter((e) => e.type === BOSS);
    const keysOK = n0e.concat(n1e).every((e) => WRECK_TYPES.indexOf(e.type) >= 0);
    const d0 = (md && md.nodes[0]) || {}, d1 = (md && md.nodes[1]) || {};
    const s0 = d0.slots || [], s1 = d1.slots || [], bossPos = d1.bossPos;
    const n0near = (d0.start && s0.length) ? Math.min.apply(null, s0.map((s) => dist(d0.start, s))) : null;
    /* n0 の 2 群 (宣言スロット): 渡し板のたもと (col<40) と 破孔の手前 (col≥44) の 2 塊の最短ペア距離 > 12.5 (別の戦闘) */
    const gL = s0.filter((s) => s.tx < 40), gR = s0.filter((s) => s.tx >= 44);
    let groupMin = Infinity; for (const a of gL) for (const b of gR) groupMin = Math.min(groupMin, dist(a, b));
    const n1ToBoss = (d1.start && bossPos) ? dist(d1.start, bossPos) : null;
    const n1Near = (d1.start && s1.length) ? Math.min.apply(null, s1.map((s) => dist(d1.start, s))) : null;
    R.check('(8c)', 'n0 = sahuagin×3 + plagueFrog×2 (2 群 渡し板のたもと/破孔の手前) / n1 = sahuagin×1 + plagueFrog×2 + ' + BOSS + '×1 (1 戦闘・鍵 ⊆ ' + WRECK_TYPES.join('・') + ')・宣言起点→最寄り ≥9.2・n0 2 群 >12.5・n1 入場→各敵 ≥13・A2 spot (25,13)・入場で encActive 偽',
      keysOK && n0sah.length === 3 && n0frog.length === 2 && gL.length === 3 && gR.length === 2
        && n1sah.length === 1 && n1frog.length === 2 && n1boss.length === 1
        && n0near !== null && n0near >= 9.2 && isFinite(groupMin) && groupMin > 12.5
        && n1ToBoss !== null && n1ToBoss >= 13 && n1Near !== null && n1Near >= 13
        && N0.encActive === false && !!N0.a2Spot && N0.a2Spot.tx === 25 && N0.a2Spot.ty === 13,
      { n0near: n0near === null ? null : +n0near.toFixed(2), groupMin: isFinite(groupMin) ? +groupMin.toFixed(2) : null,
        n1ToBoss: n1ToBoss === null ? null : +n1ToBoss.toFixed(2), n1Near: n1Near === null ? null : +n1Near.toFixed(2),
        keysOK, encActiveN0: N0.encActive, a2Spot: N0.a2Spot,
        n0slots: s0.map((s) => s.type + '@' + s.tx + ',' + s.ty), boss: bossPos && (bossPos.type + '@' + bossPos.tx + ',' + bossPos.ty),
        n0rendered: n0e.map((e) => e.type + '@' + e.tx + ',' + e.ty), n1rendered: n1e.map((e) => e.type + '@' + e.tx + ',' + e.ty) });

    /* (8d) ⭐⭐ A2 が最初の戦闘より先に開く = A2 が立ち (fired or open)、かつ (戦闘が未発生 or tA2 ≤ tCombat)。時刻/位置を detail に残す。 */
    const tA2 = LIVE.a2 ? LIVE.a2.t : (LIVE.a2open ? LIVE.a2open.t : null);
    const a2First = tA2 !== null && (LIVE.enc === null || tA2 <= LIVE.enc.t);
    R.check('(8d)', 'A2 (足跡) が最初の戦闘より先に開く (実歩行で tA2 ≤ tCombat)',
      a2First,
      { tA2ms: tA2, a2fired: LIVE.a2, a2open: LIVE.a2open, combat: LIVE.enc, startTile: LIVE.startTile, endTile: LIVE.endTile });

    R.check('(8e)', '?wreckmap=0 で旧 n0big/n1big (2 ノード) へ反転・A2 spot が (2,0)=(18,13) へ (既定 = a0big/a1big との両腕反転)',
      !!mdOff && mdOff.n === 2 && mdOff.nodes[0].paint === 'n0big' && mdOff.nodes[1].paint === 'n1big'
        && !!md && md.nodes[0].paint === 'a0big' && md.nodes[1].paint === 'a1big'
        && !!OFF.a2Spot && OFF.a2Spot.tx <= 20 && OFF.a2Spot.tx !== 25,
      { def: md && md.nodes.map((n) => n.paint), off: mdOff && mdOff.nodes.map((n) => n.paint), offA2: OFF.a2Spot });

    R.check('(8f)', '起動時 lint error 0 (buildSeaWreckRun を DFMapDef.lintRun に掛けて errors 0・graph の aspect/gate/dir 警告も 0) + pageerror 0',
      !!sd.lint && Array.isArray(sd.lint.e) && sd.lint.e.length === 0
        && (!Array.isArray(sd.lint.w) || !sd.lint.w.some((w) => /graph-painting-aspect|graph-gate-not-floor|graph-dir-mismatch/.test(w)))
        && ctx.errs.length === 0,
      { lint: sd.lint, off: so.lint, pageerr: ctx.errs.slice(0, 3) });
  } catch (e) {
    console.log('  ⛔ §8 例外: ' + String((e && e.stack) || e).slice(0, 500));
    for (const id of EIGHT_IDS) if (!R.some((r) => r.id === id)) R.check(id, '(例外で判定できず)', false, String((e && e.message) || e).slice(0, 200));
  } finally { for (const p of pages) await p.close().catch(() => {}); }
  R.sort((a, b) => EIGHT_IDS.indexOf(a.id) - EIGHT_IDS.indexOf(b.id));
  R.ctx = ctx;
  return R;
}

/* §8 の負のコントロール (3 変異・crater の runNeg8 と同型)。ok を返す。 */
async function runNeg8(browser) {
  const srv0 = await startServer8(PORT8, null);
  console.log('\n[drv] ════ §8 素・基準 (port ' + PORT8 + ') ════');
  const R0 = await run8(browser, PORT8, null);
  const s0 = summarize8(R0, '[§8 素・基準]');
  await new Promise((r) => srv0.close(r));
  const hitLeak = Object.keys(R0.ctx || {}).filter((k) => k.indexOf('hit_') === 0);
  if (s0.pass !== s0.total || R0.length !== EIGHT_IDS.length || hitLeak.length) {
    console.error('[drv] ⛔ §8 の素が緑でない / 判定数が違う / 変異の印が出た (' + hitLeak.join(',') + ') — 先に直すこと');
    return { ok: false };
  }
  let ok = true;
  const order = ONLY8.length ? MUT8_ORDER.filter((k) => ONLY8.indexOf(k) >= 0) : MUT8_ORDER;
  const report = [];
  for (const key of order) {
    const port = PORT8 + 1 + MUT8_ORDER.indexOf(key);
    const srv = await startServer8(port, key);
    console.log('\n[drv] ════ 変異 ' + key + ' (port ' + port + ') ════');
    const R = await run8(browser, port, key);
    summarize8(R, '[変異 ' + key + ']');
    await new Promise((r) => srv.close(r));
    const red = R.filter((r) => !r.ok).map((r) => r.id);
    const hit = (R.ctx && R.ctx['hit_' + key]) || 0;
    const want = NEG_EXPECT8[key], maybe = NEG_MAYBE8[key];
    const miss = want.filter((w) => red.indexOf(w) < 0);
    const leak = red.filter((x) => want.indexOf(x) < 0 && maybe.indexOf(x) < 0);
    const absent = EIGHT_IDS.filter((id) => !R.some((r) => r.id === id));
    const mok = hit > 0 && miss.length === 0 && leak.length === 0 && absent.length === 0;
    console.log('[drv] --negative ' + key + ': 担当=' + want.join(',') + (maybe.length ? ' (確率で赤 ' + maybe.join(',') + ')' : '')
      + ' / 実際に赤=' + (red.join(',') || '(なし)') + ' / 注入行の実行 ' + hit + ' 回 → ' + (mok ? '✓ OK' : '✗ '
      + (hit ? '' : '注入行が実行されていない ') + (miss.length ? '空振り ' + miss.join(',') + ' ' : '') + (leak.length ? '担当外の赤 ' + leak.join(',') + ' ' : '') + (absent.length ? '判定が出ていない ' + absent.join(',') : '')));
    report.push({ key, want, maybe, red, ok: mok, hit });
    if (!mok) ok = false;
  }
  console.log('\n  §8 負のコントロール ' + report.filter((r) => r.ok).length + ' / ' + report.length + ' が検出成功');
  for (const r of report) console.log('   ' + (r.ok ? '・' : '⛔ ') + r.key.padEnd(16) + ' 担当 ' + r.want.join(',') + (r.maybe.length ? ' (+確率 ' + r.maybe.join(',') + ')' : '') + ' / 赤 ' + (r.red.join(',') || '(なし)') + ' / 印 ' + r.hit);
  return { ok };
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();

  const profile = makeProfile('df_wreck_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL, protocolTimeout: 900000,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });

  /* ── §A-§Z (着地スモーク) — ?--negative のときは飛ばして §8 の変異だけを回す ── */
  if (!NEGATIVE) {
   let srv;
   try { srv = await startServer(PORT); }
   catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
   console.log('[drv] serving ' + ROOT + '  :' + PORT);

   const page = await browser.newPage();
   const pageerr = [];
   page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
   await page.setViewport({ width: 1280, height: 860 });
   const seed = { cleared: ['goblin-mine', 'bandits-forest', 'lizard-swamp'], xp: 12000 };
   await page.evaluateOnNewDocument(SEED, seed);

   try {
    const TAVURL = '?autoplay=30&dev=1&forcequest=sea-wreck&recruittalk=0';
    await page.goto('http://localhost:' + PORT + '/tavern.html' + TAVURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);

    const gA = await page.evaluate(() => {
      const sign = document.querySelector('[data-scenario="sea-wreck"]');
      const sc = (typeof scenarios !== 'undefined') ? scenarios.find(s => s.id === 'sea-wreck') : null;
      return {
        hasSign: !!sign,
        signName: sign ? (sign.textContent || '').trim().slice(0, 24) : null,
        unlocked: sc ? (typeof isUnlocked === 'function' ? isUnlocked(sc) : null) : null,
        place: sc ? sc.place : null,
        side: sc ? sc.side : null,
        enemiesBoss: sc ? (sc.enemies || []).filter(e => e.boss).length : -1,
      };
    });
    check('(A1) sea-wreck が解放済みセーブ (沼地クリア) で isUnlocked', gA.unlocked === true, 'unlocked=' + gA.unlocked);
    check('(A2) 卓に「近海の難破船」の札が forcequest で出る', gA.hasSign === true, 'sign=' + JSON.stringify(gA.signName));
    check('(A3) side:true / place=近海の難破船 / ボス 1 体', gA.side === true && gA.place === '近海の難破船' && gA.enemiesBoss === 1, 'side=' + gA.side + ' place=' + gA.place + ' boss=' + gA.enemiesBoss);

    // 出発 → index へ
    const kick = await page.evaluate(() => {
      const out = { err: null };
      try {
        const sc = scenarios.find(s => s.id === 'sea-wreck');
        prepScenario = sc;
        regeneratePartyMembers();
        out.party = (selection.partyMembers || []).length;
        departToScenario();
        out.kicked = true;
      } catch (e) { out.err = String((e && e.message) || e); }
      return out;
    });
    check('(E0) 難破船へ出発できた (departToScenario)', kick.kicked === true && !kick.err, 'err=' + kick.err + ' party=' + kick.party);

    let landed = null;
    try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function'", { timeout: 60000 }); landed = page.url(); }
    catch (e) { landed = 'TIMEOUT url=' + page.url(); }
    await sleep(1200);

    const gE = await page.evaluate(() => {
      const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
      const a2 = (typeof A2_EVENTS !== 'undefined') ? A2_EVENTS['sea-wreck'] : null;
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
        tex: g(() => (typeof SCENARIO_TEX !== 'undefined' && SCENARIO_TEX['sea-wreck']) ? true : false, false),
        enemyTypesOk: g(() => (typeof ENEMY_TYPES !== 'undefined' && !!ENEMY_TYPES.sahuagin && !!ENEMY_TYPES.plagueFrog && !!ENEMY_TYPES.sahuaginChieftain), false),
      };
    });
    check('(E1) index 着地 & scenarioId = sea-wreck', /\/index\.html/.test(String(landed)) && gE.scen === 'sea-wreck', 'landed=' + landed + ' scen=' + gE.scen);
    check('(E2) RUN.entry = n0 / 2 ノード', gE.entry === 'n0' && gE.nodeCount === 2, 'entry=' + gE.entry + ' nodes=' + gE.nodeCount);
    check('(E3) ボスノードのボスキーが sahuaginChieftain', gE.bossKind === 'sahuaginChieftain', 'bossKind=' + gE.bossKind + ' bossNode=' + gE.bossNodeId);
    check('(E4) A2 判定が perception / DC14 / rogue,elf', gE.a2 && gE.a2.check === 'perception' && gE.a2.dc === 14 && gE.a2.classes === 'rogue,elf', 'a2=' + JSON.stringify(gE.a2));
    check('(E5) 罠 n0 = pit / n1 = miasma (既存の種類を流用)', gE.trapN0 === 'pit' && gE.trapN1 === 'miasma', 'n0=' + gE.trapN0 + ' n1=' + gE.trapN1);
    check('(E6) SCENARIO_TEX / ENEMY_TYPES(鱗の魔物) が解決', gE.tex === true && gE.enemyTypesOk === true, 'tex=' + gE.tex + ' types=' + gE.enemyTypesOk);
    check('(E7) タイトルが解決 (SCENARIOS)', typeof gE.title === 'string' && gE.title.indexOf('近海の難破船') === 0, 'title=' + gE.title);

    await sleep(2500);   // 数秒まわして交戦系の落ちを拾う
    check('(Z) pageerror 0', pageerr.length === 0, pageerr.length ? JSON.stringify(pageerr) : 'none');
   } catch (e) {
    check('(FATAL) 例外なく通し', false, String((e && e.message) || e));
   } finally {
    await page.close().catch(() => {}); srv.close();   // ★ §8 のために browser は閉じない
   }
  }

  /* ── §8 (廃坑縮尺化の受入) ── */
  let neg8ok = true;
  if (NEGATIVE) {
    neg8ok = (await runNeg8(browser)).ok;
  } else if (!ONLY8.length) {
    /* 素: §8 を pristine で 1 回・results へ合流 (§A-§Z の 12 + §8 の 6 = 18) */
    console.log('\n──── §8 受入 (廃坑縮尺化の受入・port ' + PORT8 + ') ────');
    const srv8 = await startServer8(PORT8, null);
    const R8 = await run8(browser, PORT8, null);
    await new Promise((r) => srv8.close(r));
    for (const r of R8) results.push({ name: r.id + ' ' + r.name, ok: r.ok, detail: r.detail });
  }
  await browser.close();

  const pass = results.filter(r => r.ok).length, total = results.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)));
  if (NEGATIVE) { console.log('  [negative] §8 負のコントロール = ' + (neg8ok ? 'OK' : 'NG')); process.exit(neg8ok ? 0 : 1); }
  process.exit(pass === total ? 0 : 1);
})();
