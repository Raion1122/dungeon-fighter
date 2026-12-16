#!/usr/bin/env node
/*
 * smoke_misty_manor.js — 新しい行き先「霧の湖畔の廃屋敷」(misty-manor) の着地スモーク + §8 受入。
 * smoke_sea_wreck.js を写したもの。forcequest で卓へ載せ → 出発 → index 着地で
 * RUN が 2 ノード組み上がり / ボス = manorWraith (C-1 新規) / A2 = history DC13 cleric,mage /
 * 罠 = pit,miasma / 全表解決 (SCENARIO_TEX・ENEMY_TYPES の manorWraith/skeleton/zombie) /
 * D-1 の推奨表示 (★★★ ・ Lv4) / pageerror 0 を確かめる (= 既存の 15 check)。
 *
 * ★[2026-12-15 項目2] 廃坑縮尺化 (1ee8265) の受入 = 依頼書 実装依頼書/2026-12-15_misty-manor-maps.md §8 の
 *   追加 check (8a)〜(8e) と負のコントロール (--negative) を足した (判断点 J2 = 今の smoke を言い直して足す。2026-12-16 マスクの直しで (8f) を追加)。
 *   型 = 霜の砦 tools/verify_frost_hold.js §8 / 墓所 tools/verify_silent_tomb.js §8 (どちらも廃坑縮尺化の同じ受入)。
 *   §8 (8a) n0 の絵 = a0big (33×22) / n1 = a1big (39×23)・__largeRoomSize が両ノードで非 null・どちらも outdoor 無し
 *      (8b) 本番の MASK (ROOM_PAINTINGS_DEF の blocked を paintingBlockedTilesFor で解く) を 4 近傍 BFS:
 *           n0 宣言起点 → 出口の手前・各敵、n1 入場 → 亡霊・各敵に届く (両ノードとも孤立 0)
 *      (8c) n0 = skeleton×3 + zombie×2 (2 群) / n1 = skeleton×1 + zombie×2 + manorWraith×1 (鍵 ⊆ MANOR_TYPES)・
 *           宣言起点→最寄り ≥5・n0 の 2 群は 12.5 超で別の戦闘・n1 入場→亡霊/敵 ≥13・入口の A2 が最初の戦闘より先に開く (入場で encActive 偽)
 *      (8d) ?manormap=0 で館が 2 ノード・旧 n0big/n1big へ反転 (既定 = a0big/a1big との両腕反転)
 *      (8e) 起動時 lint error 0 (buildMistyManorRun の run を DFMapDef.lintRun に掛けて errors 0・[graph] の aspect/gate/dir 警告も 0)
 *      (8f) ★[2026-12-16 マスクの直し] a0big/a1big の本番 blocked が 実装依頼書/misty-manor-maps/ の表 2 枚 (approach-v5 22×33 / ballroom-v3 23×39) と全行一致 (再発防止)
 *   負のコントロール 3 本: maskblock (a1big 入場の列を壁 ⇒ (8b)(8f)) / manormapoff (MANOR_MAP_OFF 常真 ⇒ (8a)(8d)) /
 *     wraithwall (亡霊の座標を壁 ⇒ (8b)(8f))。罠E の自己検査は起動時に通す。
 *
 * 使い方:
 *   node tools/smoke_misty_manor.js                       # 素 (既存 15 check + §8 の 6 check = 21)
 *   node tools/smoke_misty_manor.js --negative            # 先に §8 の素 → 変異 3 本 (port 10724〜10726)
 *   node tools/smoke_misty_manor.js --negative --only maskblock
 *   node tools/smoke_misty_manor.js --headful --port 10723
 * exit 0=期待どおり / 1=FAIL・変異の空振り / 2=環境不足 / 3=装置の腐敗 (変異の注入点が一意でない等)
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
const PORT = parseInt(arg('port', '10723'), 10);
const NEGATIVE = has('negative');
const ONLY = (arg('only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const J = (x) => JSON.stringify(x);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const MISTY = 'misty-manor';
const BOSS = 'manorWraith';
const MANOR_TYPES = ['skeleton', 'zombie', 'manorWraith'];   // 館の台帳に載ってよい鍵

/* ══════════════════════════════════════════════════════════════════════════════
 * ★[2026-12-15 項目2] 配信スナップショット + 変異 (負のコントロール)。index.html だけ凍結し、
 *   変異はその文字列をメモリ上で差し替える (⛔ 本番ファイルは 1 バイトも触らない)。他ファイルは都度ディスク。
 * ══════════════════════════════════════════════════════════════════════════════ */
const F_INDEX = 'index.html';
const PRISTINE_INDEX = fs.readFileSync(path.join(ROOT, F_INDEX), 'utf8');
function vetFail(msg) { console.error('[vet] ⛔ ' + msg); process.exit(3); }
function countOf(hay, needle) { let n = 0, i = 0; while ((i = hay.indexOf(needle, i)) >= 0) { n++; i += needle.length; } return n; }
/* marker を含む 1 行を**原本のバイトのまま**(CRLF なら末尾 \r 込み)で取り出す。EOL は含めない。 */
function findLine(src, marker) {
  const i = src.indexOf(marker);
  if (i < 0) vetFail('アンカーが見つからない: ' + marker);
  if (src.indexOf(marker, i + marker.length) >= 0) vetFail('アンカーが一意でない: ' + marker);
  const start = src.lastIndexOf('\n', i) + 1;
  let end = src.indexOf('\n', i); if (end < 0) end = src.length;
  return src.slice(start, end);
}
const HIT = (k) => 'console.log("__MUTHIT__' + k + '")';
/* a1big の入場の行 (row 11・col0=西の扉・起点 col2 → global (19,13)・亡霊 col33 → global (50,13))。39 列。★[2026-12-16 マスクの直し] で原本更新。 */
const L_ROW11 = findLine(PRISTINE_INDEX, '// 11  ★入場 (col0=西の扉');
const OLDMASK = '....................................###';                 // a1big row 11 の原本 (39 列・先頭 36 '.' + 末尾 3 '#')
const MASK_BLOCK = '#################...................###';             // 入場の列 col0-16 を壁に (起点 col2 が壁 = 孤立)
const MASK_WRAITH = '.................................#..###';           // 亡霊の座標 local (33,11) を壁に (col33 だけ '.'→'#')
if (L_ROW11.indexOf('"' + OLDMASK + '"') < 0) vetFail('a1big row11 の原本マスクが想定と違う: ' + L_ROW11.slice(0, 80));
if (OLDMASK.length !== 39 || MASK_BLOCK.length !== 39 || MASK_WRAITH.length !== 39) vetFail('マスクの列数が 39 でない');
if (MASK_WRAITH.charAt(33) !== '#' || OLDMASK.charAt(33) !== '.') vetFail('wraithwall の col33 の置き換えが違う');
const L_MANOR = findLine(PRISTINE_INDEX, 'get("manormap") === "0"');
const MANOR_FROM = 'return new URLSearchParams(window.location.search).get("manormap") === "0";';
if (L_MANOR.indexOf(MANOR_FROM) < 0) vetFail('MANOR_MAP_OFF の URL 読みが想定と違う: ' + L_MANOR.slice(0, 100));

/* ★[2026-12-16 マスクの直し] (8f) の基準 = 実装依頼書の正本テーブル 2 枚。本番の a0big/a1big.blocked が全行これと一致するか見る (再発防止)。 */
function loadMaskFix(parts, rows, cols) {
  const p = path.join(ROOT, ...parts);
  let L;
  try { L = fs.readFileSync(p, 'utf8').split('\n').map((s) => s.replace(/\r$/, '')); }
  catch (e) { vetFail('mask-fix が読めない: ' + p); }
  while (L.length && L[L.length - 1] === '') L.pop();
  if (L.length !== rows || L.some((r) => r.length !== cols)) vetFail('mask-fix が ' + rows + '×' + cols + ' でない: ' + parts.join('/') + ' rows=' + L.length);
  return L;
}
const FILE_A0 = loadMaskFix(['実装依頼書', 'misty-manor-maps', 'approach-v5.mask-fix.txt'], 22, 33);
const FILE_A1 = loadMaskFix(['実装依頼書', 'misty-manor-maps', 'ballroom-v3.mask-fix.txt'], 23, 39);

/* 変異 = 原本の 1 行を 1 行へ (行数不変)。maskblock と wraithwall は同じ row 11 を別の '#' 配置に差し替える。 */
const MUTATIONS = {
  maskblock: [{ from: L_ROW11, to: L_ROW11.replace('"' + OLDMASK + '"', '(' + HIT('maskblock') + ', "' + MASK_BLOCK + '")') }],
  manormapoff: [{ from: L_MANOR, to: L_MANOR.replace(MANOR_FROM, HIT('manormapoff') + '; return new URLSearchParams(window.location.search).get("manormap") !== "__never__";') }],
  wraithwall: [{ from: L_ROW11, to: L_ROW11.replace('"' + OLDMASK + '"', '(' + HIT('wraithwall') + ', "' + MASK_WRAITH + '")') }],
};
/* 変異 → 必ず赤くなる §8 の節 (担当)。 */
const NEG_EXPECT = { maskblock: ['(8b)', '(8f)'], manormapoff: ['(8a)', '(8d)'], wraithwall: ['(8b)', '(8f)'] };
/* 変異 → 乱数/旧幾何しだいで赤くなり得る節 (緑でも赤でも可)。 */
const NEG_MAYBE = { maskblock: [], manormapoff: ['(8b)', '(8c)', '(8e)'], wraithwall: [] };
const MUT_ORDER = Object.keys(MUTATIONS);
const mutPort = (key) => PORT + 1 + MUT_ORDER.indexOf(key);

/* 起動時の装置検査 (原本で一意・注入文字列が原本に無い・印が実行される・罠E = 他ドライバと重ならない) */
if (countOf(PRISTINE_INDEX, '__MUTHIT__') !== 0) vetFail('原本 index.html に __MUTHIT__ が在る');
for (const k of MUT_ORDER) {
  for (const e of MUTATIONS[k]) {
    if (countOf(PRISTINE_INDEX, e.from) !== 1) vetFail('変異 ' + k + ' の注入点が 1 箇所でない: ' + e.from.slice(0, 80));
    if (countOf(PRISTINE_INDEX, e.to) !== 0) vetFail('変異 ' + k + ' の注入文字列が原本に既に在る');
    if (/[\r\n]/.test(e.to.replace(/\r$/, ''))) vetFail('変異 ' + k + ' が改行を含む');
  }
  if (!MUTATIONS[k].some((e) => e.to.indexOf('__MUTHIT__' + k) >= 0)) vetFail('変異 ' + k + ' に実行の印が無い');
  if (!NEG_EXPECT[k] || !NEG_EXPECT[k].length) vetFail('変異 ' + k + ' に必ず赤の節が無い');
}
{   /* 罠E: 変異のアンカーが他の tools/*.js のソースに出てこないこと */
  const self = path.basename(__filename);
  const peers = fs.readdirSync(path.join(ROOT, 'tools')).filter((f) => /\.js$/.test(f) && f !== self);
  const src = peers.map((f) => ({ f, s: fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8') }));
  for (const k of MUT_ORDER) for (const e of MUTATIONS[k]) {
    const core = e.from.trim().replace(/\r$/, '');
    const clash = src.filter((x) => x.s.indexOf(core) >= 0).map((x) => x.f);
    if (clash.length) vetFail('変異 ' + k + ' のアンカーが他ドライバに出てくる (罠E): ' + clash.join(','));
  }
}
for (const k of ONLY) if (!Object.prototype.hasOwnProperty.call(MUTATIONS, k)) vetFail('未知の --only: ' + k + ' (' + MUT_ORDER.join(' / ') + ')');

const _mutCache = {};
function servedIndex(key) {
  if (!key) return PRISTINE_INDEX;
  if (_mutCache[key] !== undefined) return _mutCache[key];
  let s = PRISTINE_INDEX;
  for (const e of MUTATIONS[key]) s = s.split(e.from).join(e.to);
  if (s.split('\n').length !== PRISTINE_INDEX.split('\n').length) vetFail('変異 ' + key + ' が行数を変えた');
  if (s === PRISTINE_INDEX) vetFail('変異 ' + key + ' が何も変えていない');
  return (_mutCache[key] = s);
}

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
function startServer(port, mutKey) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        let u = decodeURIComponent(req.url.split('?')[0]);
        if (u === '/') u = '/index.html';
        if (u === '/index.html') {   // ★ index.html は凍結スナップ (変異つき) から配る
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

/* 結果の器 (id つき) */
function mkResults() {
  const R = [];
  R.check = (id, name, ok, detail) => {
    ok = !!ok; detail = typeof detail === 'string' ? detail : J(detail);
    R.push({ id, name, ok, detail: detail || '' });
    console.log('  ' + (ok ? 'PASS' : 'FAIL') + ' ' + id + ' ' + name + (detail ? '  — ' + detail.slice(0, 300) : ''));
  };
  return R;
}

/* bandits-forest クリア済みのセーブ (= misty-manor が解放済み)。questBoard は置かない。 */
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfManorPurged')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) {
        if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
      });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfManorPurged', '1');
  } catch (e) {}
}

/* ══════════════════════════════════════════════════════════════════════════════
 * ★[2026-12-15 項目2] §8 用のページ側観測 (墓所 verify_silent_tomb の NODE_SNAP / STRUCT と同型)
 * ══════════════════════════════════════════════════════════════════════════════ */
const PARTY = [
  { classKey: 'warrior', isHero: true, zone: 'front', name: null, trait: null, line: null },
  { classKey: 'warrior', isHero: false, zone: 'front', name: 'ガルド', trait: null, line: null },
  { classKey: 'cleric', isHero: false, zone: 'mid', name: 'リタ', trait: null, line: null },
  { classKey: 'mage', isHero: false, zone: 'rear', name: 'ミラ', trait: null, line: null },
];
/* いまのノードの観測 (n0 / n1 共通)。⚠ page.evaluate へは toString で渡して new Function で戻す */
const NODE_SNAP = (BOSS) => {
  const o = {};
  try { o.scen = scenarioId; } catch (e) { o.scen = null; }
  o.nodes = (RUN && RUN.graph) ? RUN.graph.nodes.map((n) => n.id + ':' + n.kind) : null;
  o.cur = currentNodeId;
  o.custom = !!(MAPDEF && MAPDEF.isCustom); o.themeId = MAPDEF ? MAPDEF.themeId : null;
  o.paintings = roomPaintings.map((p) => ({ src: p.img && p.img.src ? decodeURIComponent(p.img.src.replace(/^https?:\/\/[^/]+\//, '').split('?')[0]) : null,
    loaded: !!p.loaded, tw: p.tw, th: p.th }));
  o.player = { tx: Math.floor((playerX + 48) / TILE_SIZE), ty: Math.floor((playerY + 58) / TILE_SIZE) };
  const tileOf = (e) => ({ tx: Math.floor((e.x + e.def.displaySize / 2) / TILE_SIZE), ty: Math.floor((e.y + e.def.displaySize / 2) / TILE_SIZE) });
  o.enemies = enemies.map((e, i) => Object.assign({ i, type: e.type, boss: !!(e.def && e.def.isBoss), alive: !!e.alive, inactive: !!e.inactive }, tileOf(e)));
  const nd = RUN.graph.nodes.find((n) => n.id === currentNodeId);
  const ex = nd && nd.exits && nd.exits[0];
  const DV = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
  if (ex) { const d = DV[ex.dir] || [0, 0]; o.exitInner = [ex.at[0] - d[0], ex.at[1] - d[1]]; }
  o.largeRoom = (typeof window.__largeRoomSize === 'function') ? window.__largeRoomSize() : null;
  {   /* (8b) 本番の MASK (ROOM_PAINTINGS_DEF の blocked) を paintingBlockedTilesFor で貼り先 rect へ解き、外周 (sealRing)
       *   と絵の外を壁にして「絵の中だけ」を 4 近傍 BFS (墓所 (8b)・起点は宣言入場 MAPDEF.start = 変異で動かない固定データ)。 */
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
    const isMaskWall = (x, y) => (x < 0 || y < 0 || x >= Wd || y >= H || !inRect(x, y)) ? true : maskWall.has(y * Wd + x);
    const st = (typeof MAPDEF !== 'undefined' && MAPDEF && MAPDEF.start && typeof MAPDEF.start.tx === 'number') ? MAPDEF.start : o.player;
    const seen = new Set(); const sx = st.tx, sy = st.ty;
    const startFloor = !isMaskWall(sx, sy);
    if (startFloor) { seen.add(sx + ',' + sy); const q = [[sx, sy]];
      while (q.length) { const cur = q.shift(), x = cur[0], y = cur[1];
        for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + d[0], ny = y + d[1], k = nx + ',' + ny;
          if (seen.has(k) || isMaskWall(nx, ny)) continue; seen.add(k); q.push([nx, ny]); } } }
    const tgt = o.enemies.filter((e) => e.alive).map((e) => ({ t: e.type, tx: e.tx, ty: e.ty, ok: seen.has(e.tx + ',' + e.ty) }));
    const exitOk = o.exitInner ? seen.has(o.exitInner[0] + ',' + o.exitInner[1]) : null;
    o.bfs4 = { startFloor, start: { tx: sx, ty: sy }, livePlayer: o.player, reached: seen.size, exitOk, enemies: tgt, maskWalls: maskWall.size, rect: bigRect,
      isolated: tgt.filter((e) => !e.ok).length + (o.exitInner && !exitOk ? 1 : 0) };
  }
  o.encActive = !!encounterActive;
  return o;
};
/* 構造読み: buildMistyManorRun のノードの絵の鍵・rect・start・boss・slots と DFMapDef.lintRun・outdoor フラグ */
const STRUCT = () => {
  const read = (run) => ({ n: run.nodes.length, entry: run.entry, nodes: run.nodes.map((nd) => {
    const rm = nd.mapDef.rooms[0], p = rm.painting;
    const st = (nd.mapDef && nd.mapDef.start) || rm.start || null;
    return { id: nd.id, kind: nd.kind, paint: p ? p.key : null, rect: rm.rect,
      start: st ? { tx: st.tx, ty: st.ty } : null,
      boss: rm.bossSlot ? rm.bossSlot[2] : null, slots: (rm.enemySlots || []).map((s) => s[2]) }; }) });
  const o = {};
  try { o.manor = read(buildMistyManorRun()); } catch (e) { o.manor = null; o.manorErr = String(e.message); }
  try { const D = ROOM_PAINTINGS_DEF['misty-manor']; o.outdoor = D ? Object.keys(D).reduce((m, k) => (m[k] = !!D[k].outdoor, m), {}) : null; } catch (e) { o.outdoor = null; }
  try { const D = ROOM_PAINTINGS_DEF['misty-manor'];   /* ★[2026-12-16 マスクの直し] (8f) 用 = 本番 a0big/a1big の blocked */
    o.a0blocked = (D && D.a0big && Array.isArray(D.a0big.blocked)) ? D.a0big.blocked.slice() : null;
    o.a1blocked = (D && D.a1big && Array.isArray(D.a1big.blocked)) ? D.a1big.blocked.slice() : null; } catch (e) { o.a0blocked = null; o.a1blocked = null; }
  try { const run = buildMistyManorRun(); const L = window.DFMapDef.lintRun({ entry: run.entry, nodes: run.nodes }); o.lint = { e: L.errors.map((x) => x.code), w: L.warnings.map((x) => x.code) }; } catch (e) { o.lint = null; o.lintErr = String(e.message); }
  return o;
};

/* ══════════════════════════════════════════════════════════════════════════════
 * 既存のスモーク (卓 → 出発 → index 着地の 15 check)。pristine で走る。
 * ══════════════════════════════════════════════════════════════════════════════ */
async function runBaseSmoke(browser, port) {
  const R = mkResults();
  const page = await browser.newPage();
  const pageerr = [];
  page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
  await page.setViewport({ width: 1280, height: 860 });
  await page.evaluateOnNewDocument(SEED, { cleared: ['goblin-mine', 'bandits-forest'], xp: 7000 });
  try {
    const TAVURL = '?autoplay=30&dev=1&forcequest=misty-manor&recruittalk=0';
    await page.goto('http://localhost:' + port + '/tavern.html' + TAVURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 30000 });
    await sleep(300);

    const gA = await page.evaluate(() => {
      const sign = document.querySelector('[data-scenario="misty-manor"]');
      const sc = (typeof scenarios !== 'undefined') ? scenarios.find(s => s.id === 'misty-manor') : null;
      return { hasSign: !!sign, signName: sign ? (sign.textContent || '').trim().slice(0, 28) : null,
        unlocked: sc ? (typeof isUnlocked === 'function' ? isUnlocked(sc) : null) : null,
        place: sc ? sc.place : null, side: sc ? sc.side : null, recLv: sc ? sc.recommendedLevel : null,
        enemiesBoss: sc ? (sc.enemies || []).filter(e => e.boss).length : -1 };
    });
    R.check('(A1)', 'misty-manor が解放済みセーブ (森クリア) で isUnlocked', gA.unlocked === true, 'unlocked=' + gA.unlocked);
    R.check('(A2)', '卓に「霧の湖畔の廃屋敷」の札が forcequest で出る', gA.hasSign === true, 'sign=' + J(gA.signName));
    R.check('(A3)', 'side:true / place=霧の湖畔の廃屋敷 / ボス 1 体', gA.side === true && gA.place === '霧の湖畔の廃屋敷' && gA.enemiesBoss === 1, 'side=' + gA.side + ' place=' + gA.place + ' boss=' + gA.enemiesBoss);
    R.check('(D1)', 'D-1 推奨表示 ★★★ ・ Lv4 が札に出る', gA.recLv === 4 && /★★★/.test(String(gA.signName)) && /Lv4/.test(String(gA.signName)), 'recLv=' + gA.recLv + ' sign=' + J(gA.signName));

    const kick = await page.evaluate(() => {
      const out = { err: null };
      try { const sc = scenarios.find(s => s.id === 'misty-manor'); prepScenario = sc; regeneratePartyMembers();
        out.party = (selection.partyMembers || []).length; departToScenario(); out.kicked = true;
      } catch (e) { out.err = String((e && e.message) || e); }
      return out;
    });
    R.check('(E0)', '廃屋敷へ出発できた (departToScenario)', kick.kicked === true && !kick.err, 'err=' + kick.err + ' party=' + kick.party);

    let landed = null;
    try { await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function'", { timeout: 60000 }); landed = page.url(); }
    catch (e) { landed = 'TIMEOUT url=' + page.url(); }
    await sleep(1200);

    const gE = await page.evaluate(() => {
      const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
      const a2 = (typeof A2_EVENTS !== 'undefined') ? A2_EVENTS['misty-manor'] : null;
      let bossKind = null, nodeCount = -1, entry = null, bossNodeId = null;
      try { entry = RUN ? RUN.graph.entry : null; bossNodeId = RUN ? RUN.bossNodeId : null;
        nodeCount = RUN ? Object.keys(RUN.byId).length : -1;
        const bn = RUN.byId[RUN.bossNodeId]; const md = bn && bn.mapDef;
        const bs = md && (md.bossSlot || (md.rooms && md.rooms.map(r => r.bossSlot).find(Boolean)));
        bossKind = bs ? (bs.kind || bs[2] || null) : null;
      } catch (e) {}
      return { scen: g(() => scenarioId, null), title: g(() => (currentScenario ? currentScenario.title : null), null),
        entry: entry, bossNodeId: bossNodeId, nodeCount: nodeCount, bossKind: bossKind,
        a2: a2 ? { key: a2.key, check: a2.check, dc: a2.dc, classes: String(a2.classes) } : null,
        trapN0: g(() => (currentScenario && currentScenario.trapTypeByNode ? currentScenario.trapTypeByNode.n0 : null), null),
        trapN1: g(() => (currentScenario && currentScenario.trapTypeByNode ? currentScenario.trapTypeByNode.n1 : null), null),
        tex: g(() => (typeof SCENARIO_TEX !== 'undefined' && SCENARIO_TEX['misty-manor']) ? true : false, false),
        enemyTypesOk: g(() => (typeof ENEMY_TYPES !== 'undefined' && !!ENEMY_TYPES.manorWraith && !!ENEMY_TYPES.skeleton && !!ENEMY_TYPES.zombie), false),
        wraithDistinct: g(() => (typeof ENEMY_TYPES !== 'undefined' && !!ENEMY_TYPES.wraith && ENEMY_TYPES.wraith.name === 'レイス' && ENEMY_TYPES.manorWraith.name === '湖底館の亡霊' && ENEMY_TYPES.manorWraith.isBoss === true), false),
        ambient: g(() => (typeof SCENARIO_AMBIENT !== 'undefined' && !!SCENARIO_AMBIENT['misty-manor']), false) };
    });
    R.check('(E1)', 'index 着地 & scenarioId = misty-manor', /\/index\.html/.test(String(landed)) && gE.scen === 'misty-manor', 'landed=' + landed + ' scen=' + gE.scen);
    R.check('(E2)', 'RUN.entry = n0 / 2 ノード', gE.entry === 'n0' && gE.nodeCount === 2, 'entry=' + gE.entry + ' nodes=' + gE.nodeCount);
    R.check('(E3)', 'ボスノードのボスキーが manorWraith (C-1 新規)', gE.bossKind === 'manorWraith', 'bossKind=' + gE.bossKind + ' bossNode=' + gE.bossNodeId);
    R.check('(E4)', 'A2 対話判定が history / DC13 / cleric,mage', gE.a2 && gE.a2.check === 'history' && gE.a2.dc === 13 && gE.a2.classes === 'cleric,mage', 'a2=' + J(gE.a2));
    R.check('(E5)', '罠 n0 = pit / n1 = miasma (既存の種類を流用)', gE.trapN0 === 'pit' && gE.trapN1 === 'miasma', 'n0=' + gE.trapN0 + ' n1=' + gE.trapN1);
    R.check('(E6)', 'SCENARIO_TEX / ENEMY_TYPES(manorWraith/skeleton/zombie) が解決', gE.tex === true && gE.enemyTypesOk === true, 'tex=' + gE.tex + ' types=' + gE.enemyTypesOk);
    R.check('(E7)', 'タイトルが解決 (SCENARIOS)', typeof gE.title === 'string' && gE.title.indexOf('霧の湖畔の廃屋敷') === 0, 'title=' + gE.title);
    R.check('(C1)', 'manorWraith は既存 wraith/レイスと別型 (重複キーで上書きしていない)', gE.wraithDistinct === true, 'distinct=' + gE.wraithDistinct);
    R.check('(C2)', 'SCENARIO_AMBIENT["misty-manor"] が登録済み (演出フック)', gE.ambient === true, 'ambient=' + gE.ambient);

    await sleep(2500);
    R.check('(Z)', 'pageerror 0', pageerr.length === 0, pageerr.length ? J(pageerr) : 'none');
  } catch (e) {
    R.check('(FATAL)', '例外なく通し', false, String((e && e.message) || e));
  } finally { await page.close().catch(() => {}); }
  return R;
}

/* ══════════════════════════════════════════════════════════════════════════════
 * ★[2026-12-15 項目2] §8 の受入 (8a)〜(8e)。pristine でも変異でも同じ形で走る。
 * ══════════════════════════════════════════════════════════════════════════════ */
const EIGHT_IDS = ['(8a)', '(8b)', '(8c)', '(8d)', '(8e)', '(8f)'];
async function run8(browser, port, mutKey) {
  const R = mkResults();
  const ctx = { errs: [], hits: {} };
  const base = 'http://127.0.0.1:' + port + '/';
  const pages = [];
  async function newPage() {
    const p = await browser.newPage(); pages.push(p);
    p.on('pageerror', (e) => ctx.errs.push(String((e && e.message) || e).slice(0, 200)));
    p.on('console', (m) => { let t = ''; try { t = m.text(); } catch (e) { return; } if (t.indexOf('__MUTHIT__') === 0) { const k = t.slice(10); ctx.hits[k] = (ctx.hits[k] || 0) + 1; } });
    await p.setViewport({ width: 1280, height: 800 });
    return p;
  }
  async function gotoIndex(page, q) {
    await page.goto(base + '__blank__.html', { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
    await page.evaluate((P) => {
      localStorage.clear(); sessionStorage.clear();
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '20000');
      sessionStorage.setItem('dragonfighters.currentScenario', 'misty-manor');
      sessionStorage.setItem('dragonfighters.partyMembers', JSON.stringify(P));
    }, PARTY).catch(() => {});
    await page.goto(base + F_INDEX + (q || ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction("typeof buildMistyManorRun === 'function' && typeof DFMapDef !== 'undefined'", { timeout: 30000 });
  }
  try {
    /* ── 構造読み: 既定 (新 a0big/a1big) と ?manormap=0 (旧 n0big/n1big) ── */
    const g8 = await newPage();
    await gotoIndex(g8, '?diag=1');
    const STRUCT_DEF = await g8.evaluate(STRUCT);
    await gotoIndex(g8, '?diag=1&manormap=0');
    const STRUCT_OFF = await g8.evaluate(STRUCT);
    await g8.close().catch(() => {});

    /* ── index: n0 → n1 の生スナップ (既定) ── */
    const ip = await newPage();
    await gotoIndex(ip, '?diag=1');
    await ip.evaluate(() => { try { startGame(); } catch (e) {} });
    await sleep(2500);
    const N0 = await ip.evaluate((SNAP, B) => (new Function('return (' + SNAP + ')'))()(B), NODE_SNAP.toString(), BOSS);
    const N1 = await ip.evaluate(async (SNAP, B) => {
      /* n0 の後始末 (知覚判定パネル・出口の矢印) を閉じ、落ち着いてから n1 へ入る (墓所 N1 と同型) */
      const settle = { esc: 0, roll: 0, ok: false };
      const t0 = performance.now(); let calm = null;
      while (performance.now() - t0 < 20000) {
        const ov = document.getElementById('skillCheckOverlay');
        if (ov && ov.classList.contains('show')) { const rb = document.getElementById('scRollBtn'); if (rb) rb.click(); ov.click(); settle.roll++; }
        if (document.querySelector('.exitArrow')) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); settle.esc++; }
        const c = (typeof nodeBusy === 'undefined' || !nodeBusy) && !skillCheckActive && !dialogPaused && !document.querySelector('.exitArrow');
        if (!c) calm = null; else if (calm === null) calm = performance.now(); else if (performance.now() - calm >= 800) { settle.ok = true; break; }
        await new Promise((r) => setTimeout(r, 100));
      }
      await enterNode('n1', 'right');
      await new Promise((r) => setTimeout(r, 1200));
      const o = (new Function('return (' + SNAP + ')'))()(B);
      o.settle = settle;
      return o;
    }, NODE_SNAP.toString(), BOSS);
    await ip.close().catch(() => {});

    /* ── §8 の判定 ── */
    const sd = STRUCT_DEF || {}, so = STRUCT_OFF || {};
    const md = sd.manor, mdOff = so.manor;
    const p8_0 = (N0.paintings || [])[0] || {}, p8_1 = (N1.paintings || [])[0] || {};
    const lr0 = N0.largeRoom, lr1 = N1.largeRoom;
    const of = sd.outdoor || {};
    R.check('(8a)', 'n0 の絵 = a0big (33×22) / n1 = a1big (39×23)・__largeRoomSize が両ノードで非 null・どちらも outdoor 無し',
      !!md && md.n === 2 && md.nodes[0].paint === 'a0big' && md.nodes[1].paint === 'a1big'
        && /room_misty-manor_a0_map/.test(p8_0.src || '') && /room_misty-manor_a1_map/.test(p8_1.src || '')
        && !!lr0 && lr0.w === 33 && lr0.h === 22 && !!lr1 && lr1.w === 39 && lr1.h === 23
        && of.a0big === false && of.a1big === false,
      { paint: md && md.nodes.map((n) => n.paint), lr: [lr0, lr1], src: [p8_0.src, p8_1.src], outdoor: { a0big: of.a0big, a1big: of.a1big } });
    R.check('(8b)', 'MASK を 4 近傍 BFS: n0 宣言起点 → 出口の手前・各敵、n1 入場 → 亡霊・各敵に届く (両ノードとも孤立 0)',
      !!N0.bfs4 && N0.bfs4.startFloor && N0.bfs4.exitOk === true && N0.bfs4.isolated === 0
        && !!N1.bfs4 && N1.bfs4.startFloor && N1.bfs4.isolated === 0 && (N1.bfs4.enemies || []).some((e) => e.t === BOSS && e.ok),
      { n0: N0.bfs4, n1: N1.bfs4 });
    const dist = (a, b) => Math.hypot(a.tx - b.tx, a.ty - b.ty);
    const n0e = (N0.enemies || []).filter((e) => e.alive), n1e = (N1.enemies || []).filter((e) => e.alive);
    const n0skel = n0e.filter((e) => e.type === 'skeleton'), n0zom = n0e.filter((e) => e.type === 'zombie');
    const n0start = (md && md.nodes[0] && md.nodes[0].start) || N0.player;
    const n1start = (md && md.nodes[1] && md.nodes[1].start) || N1.player;
    const n0near = n0e.length ? Math.min.apply(null, n0e.map((e) => dist(n0start, e))) : null;
    /* n0 の 2 群: 前庭 (col<40) と 廊下の口 (col≥44) の 2 塊の最短ペア距離 > 12.5 (別の戦闘) */
    const gL = n0e.filter((e) => e.tx < 40), gR = n0e.filter((e) => e.tx >= 44);
    let groupMin = Infinity; for (const a of gL) for (const b of gR) groupMin = Math.min(groupMin, dist(a, b));
    const wraith = n1e.find((e) => e.type === BOSS);
    const n1ToWraith = wraith ? dist(n1start, wraith) : null;
    const n1Near = n1e.length ? Math.min.apply(null, n1e.map((e) => dist(n1start, e))) : null;
    const keysOK = n0e.concat(n1e).every((e) => MANOR_TYPES.indexOf(e.type) >= 0);
    R.check('(8c)', 'n0 = skeleton×3 + zombie×2 (2 群) / n1 = skeleton×1 + zombie×2 + ' + BOSS + '×1 (鍵 ⊆ ' + MANOR_TYPES.join('・') + ')・宣言起点→最寄り ≥5・n0 2 群 >12.5・n1 入場→各敵 ≥13・入口 A2 が最初の戦闘より先 (入場で encActive 偽)',
      keysOK && n0skel.length === 3 && n0zom.length === 2 && gL.length === 3 && gR.length === 2
        && n1e.filter((e) => e.type === 'skeleton').length === 1 && n1e.filter((e) => e.type === 'zombie').length === 2 && n1e.filter((e) => e.type === BOSS).length === 1
        && n0near !== null && n0near >= 5 && isFinite(groupMin) && groupMin > 12.5
        && n1ToWraith !== null && n1ToWraith >= 13 && n1Near !== null && n1Near >= 13
        && N0.encActive === false,
      { n0near: n0near === null ? null : +n0near.toFixed(2), groupMin: isFinite(groupMin) ? +groupMin.toFixed(2) : null,
        n1ToWraith: n1ToWraith === null ? null : +n1ToWraith.toFixed(2), n1Near: n1Near === null ? null : +n1Near.toFixed(2),
        keysOK, encActiveN0: N0.encActive, starts: [n0start, n1start], n0: n0e.map((e) => e.type + '@' + e.tx + ',' + e.ty), n1: n1e.map((e) => e.type + '@' + e.tx + ',' + e.ty) });
    R.check('(8d)', '?manormap=0 で館が 2 ノード・旧 n0big/n1big へ反転 (既定 = a0big/a1big との両腕反転)',
      !!mdOff && mdOff.n === 2 && mdOff.nodes[0].paint === 'n0big' && mdOff.nodes[1].paint === 'n1big'
        && !!md && md.nodes[0].paint === 'a0big' && md.nodes[1].paint === 'a1big',
      { def: md && md.nodes.map((n) => n.paint), off: mdOff && mdOff.nodes.map((n) => n.paint) });
    R.check('(8e)', '起動時 lint error 0 (buildMistyManorRun の run を DFMapDef.lintRun に掛けて errors 0・[graph] の aspect/gate/dir 警告も 0)',
      !!sd.lint && Array.isArray(sd.lint.e) && sd.lint.e.length === 0
        && (!Array.isArray(sd.lint.w) || !sd.lint.w.some((w) => /graph-painting-aspect|graph-gate-not-floor|graph-dir-mismatch/.test(w))),
      { lint: sd.lint, off: so.lint });
    /* ★[2026-12-16 マスクの直し] (8f) = 本番の a0big/a1big.blocked が 実装依頼書 の正本テーブル 2 枚と全行一致 (再発防止)。
     *   負のコントロール maskblock / wraithwall は a1big row 11 を差し替えるので (8f) も必ず赤くなる (NEG_EXPECT)。 */
    const cmpRows = (prod, file) => {
      if (!Array.isArray(prod) || prod.length !== file.length) return 'len prod=' + (prod ? prod.length : null) + ' file=' + file.length;
      for (let i = 0; i < file.length; i++) if (prod[i] !== file[i]) return 'row' + i + ' prod=' + J(prod[i]) + ' file=' + J(file[i]);
      return null;
    };
    const d0 = cmpRows(sd.a0blocked, FILE_A0), d1 = cmpRows(sd.a1blocked, FILE_A1);
    R.check('(8f)', 'a0big/a1big の本番 blocked が 実装依頼書/misty-manor-maps/ の表 2 枚 (approach-v5 22×33 / ballroom-v3 23×39) と全行一致 (マスクの直し)',
      d0 === null && d1 === null, (d0 || d1) ? ('a0big:' + (d0 || 'OK') + ' / a1big:' + (d1 || 'OK')) : ('a0big 全 ' + FILE_A0.length + ' 行 / a1big 全 ' + FILE_A1.length + ' 行一致'));
  } catch (e) {
    console.log('  ⛔ §8 例外: ' + String((e && e.stack) || e).slice(0, 500));
    for (const id of EIGHT_IDS) if (!R.some((r) => r.id === id)) R.check(id, '(例外で判定できず)', false, String((e && e.message) || e).slice(0, 200));
  } finally { for (const p of pages) await p.close().catch(() => {}); }
  R.sort((a, b) => EIGHT_IDS.indexOf(a.id) - EIGHT_IDS.indexOf(b.id));
  R.hits = ctx.hits; R.errs = ctx.errs;
  return R;
}

function summarize(R, label) {
  const pass = R.filter((r) => r.ok).length, total = R.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)) + (label ? '   ' + label : ''));
  if (pass !== total) R.filter((r) => !r.ok).forEach((r) => console.log('    ✗ ' + r.id + ' ' + r.name.slice(0, 70) + '  — ' + (r.detail || '').slice(0, 300)));
  return { pass, total };
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  const profile = makeProfile('df_manor_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL, protocolTimeout: 900000,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
           '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--user-data-dir=' + profile] });
  let exitCode = 0;
  try {
    if (NEGATIVE) {
      /* 素の §8 基準 (必ず 6/6 緑・印は 0 件)。赤いと変異の赤は意味を持たない。 */
      const srv0 = await startServer(PORT, null);
      console.log('[drv] serving ' + ROOT + ' :' + PORT + ' (§8 素・基準)');
      const R0 = await run8(browser, PORT, null);
      const s0 = summarize(R0, '[§8 素・基準]');
      await new Promise((r) => srv0.close(r));
      const hits0 = Object.keys(R0.hits);
      if (s0.pass !== s0.total || R0.length !== EIGHT_IDS.length || hits0.length) {
        console.error('[drv] ⛔ §8 の素が緑でない / 判定数が違う / 変異の印が出た (' + J(R0.hits) + ') — 先に直すこと');
        exitCode = 1;
      } else {
        const order = ONLY.length ? MUT_ORDER.filter((k) => ONLY.indexOf(k) >= 0) : MUT_ORDER;
        const report = [];
        for (const key of order) {
          const port = mutPort(key);
          const srv = await startServer(port, key);
          console.log('\n[drv] ════ 変異 ' + key + ' (port ' + port + ') ════');
          const R = await run8(browser, port, key);
          summarize(R, '[変異 ' + key + ']');
          await new Promise((r) => srv.close(r));
          const red = R.filter((r) => !r.ok).map((r) => r.id);
          const hit = R.hits[key] || 0;
          const want = NEG_EXPECT[key], maybe = NEG_MAYBE[key];
          const miss = want.filter((w) => red.indexOf(w) < 0);
          const leak = red.filter((x) => want.indexOf(x) < 0 && maybe.indexOf(x) < 0);
          const absent = EIGHT_IDS.filter((id) => !R.some((r) => r.id === id));
          const ok = hit > 0 && miss.length === 0 && leak.length === 0 && absent.length === 0;
          console.log('[drv] --negative ' + key + ': 担当=' + want.join(',') + (maybe.length ? ' (確率で赤 ' + maybe.join(',') + ')' : '')
            + ' / 実際に赤=' + (red.join(',') || '(なし)') + ' / 注入行の実行 ' + hit + ' 回 → ' + (ok ? '✓ OK' : '✗ '
            + (hit ? '' : '注入行が実行されていない ') + (miss.length ? '空振り ' + miss.join(',') + ' ' : '') + (leak.length ? '担当外の赤 ' + leak.join(',') + ' ' : '') + (absent.length ? '判定が出ていない ' + absent.join(',') : '')));
          report.push({ key, want, maybe, red, ok, hit });
          if (!ok) exitCode = 1;
        }
        console.log('\n  負のコントロール ' + report.filter((r) => r.ok).length + ' / ' + report.length + ' が検出成功');
        for (const r of report) console.log('   ' + (r.ok ? '・' : '⛔ ') + r.key.padEnd(12) + ' 担当 ' + r.want.join(',') + (r.maybe.length ? ' (+確率 ' + r.maybe.join(',') + ')' : '') + ' / 赤 ' + (r.red.join(',') || '(なし)') + ' / 印 ' + r.hit);
      }
    } else {
      /* 素: 既存 15 check + §8 の 6 check */
      const srv = await startServer(PORT, null);
      console.log('[drv] serving ' + ROOT + ' :' + PORT);
      const RB = await runBaseSmoke(browser, PORT);
      console.log('\n──── §8 受入 (廃坑縮尺化の受入) ────');
      const R8 = await run8(browser, PORT, null);
      await new Promise((r) => srv.close(r));
      const ALL = RB.concat(R8);
      const s = summarize(ALL, '');
      const hits = Object.keys(R8.hits);
      if (hits.length) { console.error('[drv] ⛔ 素で変異の印が出た: ' + J(R8.hits)); }
      exitCode = (s.pass !== s.total || hits.length) ? 1 : 0;
    }
  } catch (e) {
    console.error('[drv] 例外: ' + ((e && e.stack) || e)); exitCode = 2;
  } finally { await browser.close().catch(() => {}); }
  console.log('[drv] exit ' + exitCode);
  process.exit(exitCode);
})();
