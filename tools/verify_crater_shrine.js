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
 *   §8 廃坑縮尺化 (2026-12-16 項目2) … 依頼書 実装依頼書/2026-12-16_crater-shrine-maps.md §8。
 *               お手本 = tools/smoke_desert_tomb.js の §8 (8a)〜(8f)・負のコントロール・罠E。
 *               ⭐ 既定 = 新 2 ノード (溶岩の罠回廊 n0 a0big 33×22 → 火口の社の最奥 n1 a1big 39×23・boss salamander)。
 *                 旧 2 ノード (24×16 ×2) は ?cratermap=0。
 *      (8a) n0 の絵 = a0big (33×22・outdoor **あり**・火山の山腹) / n1 = a1big (39×23・outdoor **無し**・社の最奥)・
 *           __largeRoomSize が両ノードで非 null
 *      (8b) 本番の MASK (ROOM_PAINTINGS_DEF の blocked を paintingBlockedTilesFor で解く) を 4 近傍 BFS:
 *           n0 宣言起点 → 出口の手前・各敵、n1 入場 → サラマンダー・各敵に届く (両ノードとも孤立 0)。サラマンダーの体のマス (単タイル) は '.'。
 *           ⭐ 岩棚 (a0big 列 6〜9・行 9〜11) が '.' でその上 (行 8) 下 (行 12) が '#' / a1big の石橋 (列 13〜20・行 17) が '.' で BFS 到達。
 *      (8c) n0 = kobold×6 (2 群 鍛冶場の手前/東の広場) / n1 = kobold×3 + salamander×1 (1 戦闘)・
 *           鍵 ⊆ CRATER_TYPES・宣言起点→最寄り ≥5・n0 2 群 >12.5・n1 入場→各敵 ≥13・入口 A2 (灼ける岩棚) が最初の戦闘より先に開く (入場で encActive 偽)・A2 の spot = 岩棚の手前 (24,13)
 *      (8d) ?cratermap=0 で旧 n0big/n1big (2 ノード) へ反転・A2 の spot が (2,0)=(18,13) へ (既定 = a0big/a1big との両腕反転)
 *      (8e) 起動時 lint error 0 (buildCraterShrineRun の run を DFMapDef.lintRun に掛けて errors 0・[graph] の aspect/gate/dir 警告も 0)
 *      (8f) a1big の本番 blocked が 実装依頼書/crater-shrine-maps/sanctum-v5.mask-fix.txt と全行一致 (マスクの直し・23×39・再発防止)
 *   §8 負のコントロール 3 本: ledgeblock (a0big の岩棚 col6-9/row9-11 を壁 ⇒ 起点が孤立 + 岩棚が '.' でない ⇒ (8b)) /
 *     cratermapoff (CRATER_MAP_OFF 常真 ⇒ 既定が旧 n0big/n1big ⇒ (8a)(8d)) /
 *     salamanderwall (サラマンダーの座標 a1big (31,11) を壁 ⇒ (8b)(8f))。罠E の自己検査は起動時に通す。
 *
 * 使い方:
 *   node tools/verify_crater_shrine.js                 素 (§0-§5 の 17 + §8 の 6 = 23)
 *   node tools/verify_crater_shrine.js --negative      変異 (§0-§5 の 4 変異 + §8 の 3 変異が予告どおり赤を出すこと)
 *   node tools/verify_crater_shrine.js --mutate <name> §0-§5 の 1 変異だけ
 *   node tools/verify_crater_shrine.js --negative --only ledgeblock   §8 の 1 変異だけ
 * port 10706 (§0-§5)・10707〜 (§8)。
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
const PORT8 = PORT + 1;   // §8 の素/変異はここから (10707 素・10708〜 変異)
const ONLY8 = (arg('only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const J = (x) => JSON.stringify(x);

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

/* ══ §0-§5 の変異 (負のコントロール)。anchor は index.html の配信バイトにちょうど 1 箇所 ══ */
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

/* ── §0-§5 の配信バイトを組む (素 or 変異) ── */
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

/* ══════════════════════════════════════════════════════════════════════════════
 * ★[2026-12-16 項目2] §8 = 廃坑縮尺化の受入。配信スナップショット + 変異 (負のコントロール)。
 *   index.html だけ凍結し、変異はその文字列をメモリ上で差し替える (⛔ 本番ファイルは 1 バイトも触らない)。
 *   お手本 = tools/smoke_desert_tomb.js の §8 / 負のコントロール / 罠E。
 * ══════════════════════════════════════════════════════════════════════════════ */
const F_INDEX = 'index.html';
const PRISTINE_INDEX = PRISTINE[F_INDEX];
const BOSS = 'salamander';
const A2_KEY = 'a2_crater_ledge';
const CRATER_TYPES = ['kobold', 'salamander'];   // 火口の社の盤面に載ってよい鍵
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

/* a0big の岩棚の 3 行 (local row 9-11・col6-9 が床 = 溶岩の川を渡る唯一の橋)。33 列。各行は comment で一意。 */
const L_A0_R9  = findLine(PRISTINE_INDEX, '★灼ける岩棚 (col6-9) で溶岩の川を渡る');
const L_A0_R10 = findLine(PRISTINE_INDEX, '★入場の行 = 西の端 (col2 起点) → 岩棚 → 東の広場');
const L_A0_R11 = findLine(PRISTINE_INDEX, '岩棚 / 鍛冶場の手前 (群れ1');
const OLDMASK_A0 = '#.............#######...........#';    // a0big row 9/10/11 の原本 (33 列・岩棚 col6-9 は '.')
const MASK_A0_LEDGE = '#.....####....#######...........#';   // 岩棚 col6-9 を '#' に (起点の西の端が孤立 = 溶岩の川を渡れない)
/* a1big の入場の行 (local row 11・col0=西の社の入口・起点 local col2 → global (19,13)・サラマンダー local col31 → global (48,13))。39 列。 */
const L_A1_R11 = findLine(PRISTINE_INDEX, '★入場の行 (col0=西の社の入口');
const OLDMASK_A1 = '.................................######';   // a1big row 11 の原本 (39 列・先頭 33 '.' + 末尾 6 '#')
const MASK_A1_SALA = '...............................#.######';  // サラマンダーの座標 local (31,11) を '#' に (col31 だけ '.'→'#')
/* CRATER_MAP_OFF の URL 読み (常に真へ倒すと既定が旧 n0big/n1big へ)。 */
const L_CRATER = findLine(PRISTINE_INDEX, 'get("cratermap") === "0"');
const CRATER_FROM = 'return new URLSearchParams(window.location.search).get("cratermap") === "0";';

const wrapA0 = (L) => L.replace('"' + OLDMASK_A0 + '"', '(' + HIT('ledgeblock') + ', "' + MASK_A0_LEDGE + '")');
/* 変異 = 原本の 1 行を 1 行へ (行数不変)。 */
const MUTATIONS8 = {
  ledgeblock: [{ from: L_A0_R9, to: wrapA0(L_A0_R9) }, { from: L_A0_R10, to: wrapA0(L_A0_R10) }, { from: L_A0_R11, to: wrapA0(L_A0_R11) }],
  cratermapoff: [{ from: L_CRATER, to: L_CRATER.replace(CRATER_FROM, HIT('cratermapoff') + '; return new URLSearchParams(window.location.search).get("cratermap") !== "__never__";') }],
  salamanderwall: [{ from: L_A1_R11, to: L_A1_R11.replace('"' + OLDMASK_A1 + '"', '(' + HIT('salamanderwall') + ', "' + MASK_A1_SALA + '")') }],
};
/* 変異 → 必ず赤くなる §8 の節 (担当)。 */
const NEG_EXPECT8 = { ledgeblock: ['(8b)'], cratermapoff: ['(8a)', '(8d)'], salamanderwall: ['(8b)', '(8f)'] };
/* 変異 → 乱数/旧幾何しだいで赤くなり得る節 (緑でも赤でも可)。 */
const NEG_MAYBE8 = { ledgeblock: [], cratermapoff: ['(8b)', '(8c)', '(8e)'], salamanderwall: [] };
const MUT8_ORDER = Object.keys(MUTATIONS8);

/* ★[2026-12-16 マスクの直し] (8f) の基準 = 実装依頼書の正本テーブル。本番 a1big.blocked が全行これと一致するか見る (再発防止)。 */
const MASKFIX_PATH = path.join(ROOT, '実装依頼書', 'crater-shrine-maps', 'sanctum-v5.mask-fix.txt');
let FILE_ROWS;
try { FILE_ROWS = fs.readFileSync(MASKFIX_PATH, 'utf8').split('\n').map((s) => s.replace(/\r$/, '')); }
catch (e) { vetFail('mask-fix が読めない: ' + MASKFIX_PATH); }
while (FILE_ROWS.length && FILE_ROWS[FILE_ROWS.length - 1] === '') FILE_ROWS.pop();
if (FILE_ROWS.length !== 23 || FILE_ROWS.some((r) => r.length !== 39)) vetFail('mask-fix が 23×39 でない: rows=' + FILE_ROWS.length);

/* 起動時の装置検査 (マスクの列数/字・原本で一意・注入文字列が原本に無い・印が実行される・罠E = 他ドライバと重ならない) */
if (OLDMASK_A0.length !== 33 || MASK_A0_LEDGE.length !== 33) vetFail('a0 マスクの列数が 33 でない');
if (OLDMASK_A1.length !== 39 || MASK_A1_SALA.length !== 39) vetFail('a1 マスクの列数が 39 でない');
for (const c of [6, 7, 8, 9]) { if (OLDMASK_A0.charAt(c) !== '.' || MASK_A0_LEDGE.charAt(c) !== '#') vetFail('ledgeblock の col' + c + ' の置き換えが違う'); }
if (MASK_A1_SALA.charAt(31) !== '#' || OLDMASK_A1.charAt(31) !== '.') vetFail('salamanderwall の col31 の置き換えが違う');
for (const L of [L_A0_R9, L_A0_R10, L_A0_R11]) if (L.indexOf('"' + OLDMASK_A0 + '"') < 0) vetFail('a0big の原本マスクが想定と違う: ' + L.slice(0, 80));
if (L_A1_R11.indexOf('"' + OLDMASK_A1 + '"') < 0) vetFail('a1big row11 の原本マスクが想定と違う: ' + L_A1_R11.slice(0, 90));
if (L_CRATER.indexOf(CRATER_FROM) < 0) vetFail('CRATER_MAP_OFF の URL 読みが想定と違う: ' + L_CRATER.slice(0, 110));
if (countOf(PRISTINE_INDEX, '__MUTHIT__') !== 0) vetFail('原本 index.html に __MUTHIT__ が在る');
for (const k of MUT8_ORDER) {
  for (const e of MUTATIONS8[k]) {
    if (countOf(PRISTINE_INDEX, e.from) !== 1) vetFail('変異 ' + k + ' の注入点が 1 箇所でない: ' + e.from.slice(0, 80));
    if (countOf(PRISTINE_INDEX, e.to) !== 0) vetFail('変異 ' + k + ' の注入文字列が原本に既に在る');
    if (/[\r\n]/.test(e.to.replace(/\r$/, ''))) vetFail('変異 ' + k + ' が改行を含む');
  }
  if (!MUTATIONS8[k].some((e) => e.to.indexOf('__MUTHIT__' + k) >= 0)) vetFail('変異 ' + k + ' に実行の印が無い');
  if (!NEG_EXPECT8[k] || !NEG_EXPECT8[k].length) vetFail('変異 ' + k + ' に必ず赤の節が無い');
}
{   /* 罠E: 変異のアンカー (comment 込みの 1 行) が他の tools/*.js のソースに出てこないこと */
  const self = path.basename(__filename);
  const peers = fs.readdirSync(path.join(ROOT, 'tools')).filter((f) => /\.js$/.test(f) && f !== self);
  const src = peers.map((f) => ({ f, s: fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8') }));
  for (const k of MUT8_ORDER) for (const e of MUTATIONS8[k]) {
    const core = e.from.trim().replace(/\r$/, '');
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

const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
/* §0-§5 のサーバ (index.html/tavern.html は servedBytes = 旧 4 変異) */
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
/* §8 のサーバ (index.html は凍結スナップ = servedIndex(mutKey)) */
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

/* ══════════════════════════════════════════════════════════════════════════════
 * ★[2026-12-16 項目2] §8 用のページ側観測 (霧の館/墳墓 smoke の NODE_SNAP / STRUCT と同型)
 * ══════════════════════════════════════════════════════════════════════════════ */
const PARTY = [
  { classKey: 'warrior', isHero: true, zone: 'front', name: null, trait: null, line: null },
  { classKey: 'dwarf', isHero: false, zone: 'front', name: 'ガルド', trait: null, line: null },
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
  { let a2ev = null; try { a2ev = (typeof NODE_EVENTS !== 'undefined') ? NODE_EVENTS.find((e) => e.key === 'a2_crater_ledge') : null; } catch (e) {}
    let sp = null; try { sp = a2ev ? a2ev.spot(a2ev) : null; } catch (e) {}
    o.a2Spot = sp ? { tx: sp.tx, ty: sp.ty } : null; }
  {   /* (8b) 本番の MASK (ROOM_PAINTINGS_DEF の blocked) を paintingBlockedTilesFor で貼り先 rect へ解き、外周 (sealRing)
       *   と絵の外を壁にして「絵の中だけ」を 4 近傍 BFS (起点は宣言入場 MAPDEF.start = 変異で動かない固定データ)。 */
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
    /* 石橋 (a1big row17 cols13-20 → global row19 cols30-37) の到達 (n1 でのみ意味を持つ) */
    let bridgeReached = 0; for (let c = 30; c <= 37; c++) if (seen.has(c + ',19')) bridgeReached++;
    o.bfs4 = { startFloor, start: { tx: sx, ty: sy }, livePlayer: o.player, reached: seen.size, exitOk, enemies: tgt, maskWalls: maskWall.size, rect: bigRect, bridgeReached,
      isolated: tgt.filter((e) => !e.ok).length + (o.exitInner && !exitOk ? 1 : 0) };
  }
  o.encActive = !!encounterActive;
  return o;
};
/* 構造読み: buildCraterShrineRun のノードの絵の鍵・rect・start・boss・slots と DFMapDef.lintRun・outdoor・a0/a1 の blocked */
const STRUCT = () => {
  const read = (run) => ({ n: run.nodes.length, entry: run.entry, nodes: run.nodes.map((nd) => {
    const rm = nd.mapDef.rooms[0], p = rm.painting;
    const st = (nd.mapDef && nd.mapDef.start) || rm.start || null;
    return { id: nd.id, kind: nd.kind, paint: p ? p.key : null, rect: rm.rect,
      start: st ? { tx: st.tx, ty: st.ty } : null,
      boss: rm.bossSlot ? rm.bossSlot[2] : null, slots: (rm.enemySlots || []).map((s) => s[2]) }; }) });
  const o = {};
  try { o.crater = read(buildCraterShrineRun()); } catch (e) { o.crater = null; o.craterErr = String(e.message); }
  try { const D = ROOM_PAINTINGS_DEF['crater-shrine']; o.outdoor = D ? Object.keys(D).reduce((m, k) => (m[k] = !!D[k].outdoor, m), {}) : null; } catch (e) { o.outdoor = null; }
  try { const D = ROOM_PAINTINGS_DEF['crater-shrine']; o.a0blocked = (D && D.a0big && Array.isArray(D.a0big.blocked)) ? D.a0big.blocked.slice() : null; o.a1blocked = (D && D.a1big && Array.isArray(D.a1big.blocked)) ? D.a1big.blocked.slice() : null; } catch (e) { o.a0blocked = null; o.a1blocked = null; }
  try { const run = buildCraterShrineRun(); const L = window.DFMapDef.lintRun({ entry: run.entry, nodes: run.nodes }); o.lint = { e: L.errors.map((x) => x.code), w: L.warnings.map((x) => x.code) }; } catch (e) { o.lint = null; o.lintErr = String(e.message); }
  return o;
};

/* 結果の器 (id つき) */
function mkResults8() {
  const R = [];
  R.check = (id, name, ok, detail) => {
    ok = !!ok; detail = typeof detail === 'string' ? detail : J(detail);
    R.push({ id, name, ok, detail: detail || '' });
    console.log('  ' + (ok ? 'PASS' : 'FAIL') + ' ' + id + ' ' + name + (detail ? '  — ' + detail.slice(0, 300) : ''));
  };
  return R;
}

const EIGHT_IDS = ['(8a)', '(8b)', '(8c)', '(8d)', '(8e)', '(8f)'];
async function run8(browser, port, mutKey) {
  const R = mkResults8();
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
      sessionStorage.setItem('dragonfighters.currentScenario', 'crater-shrine');
      sessionStorage.setItem('dragonfighters.partyMembers', JSON.stringify(P));
    }, PARTY).catch(() => {});
    await page.goto(base + F_INDEX + (q || ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction("typeof buildCraterShrineRun === 'function' && typeof DFMapDef !== 'undefined'", { timeout: 30000 });
  }
  try {
    /* ── 構造読み: 既定 (新 a0big/a1big) と ?cratermap=0 (旧 n0big/n1big) ── */
    const g8 = await newPage();
    await gotoIndex(g8, '?diag=1');
    const STRUCT_DEF = await g8.evaluate(STRUCT);
    await gotoIndex(g8, '?diag=1&cratermap=0');
    const STRUCT_OFF = await g8.evaluate(STRUCT);
    /* off アーム (旧 2 ノード) で startGame → A2 の spot が (2,0)=(18,13) へ戻ることを読む */
    await g8.evaluate(() => { try { startGame(); } catch (e) {} });
    await sleep(1500);
    const OFF = await g8.evaluate(() => {
      let a2ev = null; try { a2ev = NODE_EVENTS.find((e) => e.key === 'a2_crater_ledge'); } catch (e) {}
      let sp = null; try { sp = a2ev ? a2ev.spot(a2ev) : null; } catch (e) {}
      return { a2Spot: sp ? { tx: sp.tx, ty: sp.ty } : null, cur: (typeof currentNodeId !== 'undefined') ? currentNodeId : null };
    });
    await g8.close().catch(() => {});

    /* ── index: n0 → n1 の生スナップ (既定) ── */
    const ip = await newPage();
    await gotoIndex(ip, '?diag=1');
    await ip.evaluate(() => { try { startGame(); } catch (e) {} });
    await sleep(2500);
    const N0 = await ip.evaluate((SNAP, B) => (new Function('return (' + SNAP + ')'))()(B), NODE_SNAP.toString(), BOSS);
    const N1 = await ip.evaluate(async (SNAP, B) => {
      /* n0 の後始末 (知覚判定パネル・出口の矢印) を閉じ、落ち着いてから n1 へ入る */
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
    const md = sd.crater, mdOff = so.crater;
    const p8_0 = (N0.paintings || [])[0] || {}, p8_1 = (N1.paintings || [])[0] || {};
    const lr0 = N0.largeRoom, lr1 = N1.largeRoom;
    const of = sd.outdoor || {};
    R.check('(8a)', 'n0 の絵 = a0big (33×22・outdoor あり) / n1 = a1big (39×23・outdoor 無し)・__largeRoomSize が両ノードで非 null',
      !!md && md.n === 2 && md.nodes[0].paint === 'a0big' && md.nodes[1].paint === 'a1big'
        && /room_crater-shrine_a0_map/.test(p8_0.src || '') && /room_crater-shrine_a1_map/.test(p8_1.src || '')
        && !!lr0 && lr0.w === 33 && lr0.h === 22 && !!lr1 && lr1.w === 39 && lr1.h === 23
        && of.a0big === true && of.a1big === false,
      { paint: md && md.nodes.map((n) => n.paint), lr: [lr0, lr1], src: [p8_0.src, p8_1.src], outdoor: { a0big: of.a0big, a1big: of.a1big } });

    const a0b = sd.a0blocked || [], a1b = sd.a1blocked || [];
    const ledgeFloor = [9, 10, 11].every((r) => a0b[r] && [6, 7, 8, 9].every((c) => a0b[r].charAt(c) === '.'));
    const ledgeWalls = !!a0b[8] && !!a0b[12] && [6, 7, 8, 9].every((c) => a0b[8].charAt(c) === '#' && a0b[12].charAt(c) === '#');
    const bridgeFloor = !!a1b[17] && [13, 14, 15, 16, 17, 18, 19, 20].every((c) => a1b[17].charAt(c) === '.');
    const bridgeReached = !!N1.bfs4 && N1.bfs4.bridgeReached > 0;
    const salReached = !!N1.bfs4 && (N1.bfs4.enemies || []).some((e) => e.t === BOSS && e.ok);
    R.check('(8b)', 'MASK を 4 近傍 BFS: n0 宣言起点 → 出口の手前・各敵、n1 入場 → サラマンダー・各敵に届く (両ノードとも孤立 0)・岩棚 (a0 col6-9/row9-11) が \'.\' で上下 (row8/12) が \'#\'・石橋 (a1 col13-20/row17) が \'.\' で到達',
      !!N0.bfs4 && N0.bfs4.startFloor && N0.bfs4.exitOk === true && N0.bfs4.isolated === 0
        && !!N1.bfs4 && N1.bfs4.startFloor && N1.bfs4.isolated === 0 && salReached
        && ledgeFloor && ledgeWalls && bridgeFloor && bridgeReached,
      { n0: N0.bfs4, n1: N1.bfs4, ledgeFloor, ledgeWalls, bridgeFloor, bridgeReached });

    const dist = (a, b) => Math.hypot(a.tx - b.tx, a.ty - b.ty);
    const n0e = (N0.enemies || []).filter((e) => e.alive), n1e = (N1.enemies || []).filter((e) => e.alive);
    const n0kob = n0e.filter((e) => e.type === 'kobold');
    const n0start = (md && md.nodes[0] && md.nodes[0].start) || N0.player;
    const n1start = (md && md.nodes[1] && md.nodes[1].start) || N1.player;
    const n0near = n0e.length ? Math.min.apply(null, n0e.map((e) => dist(n0start, e))) : null;
    /* n0 の 2 群: 鍛冶場の手前 (col<40) と 東の広場 (col≥44) の 2 塊の最短ペア距離 > 12.5 (別の戦闘) */
    const gL = n0e.filter((e) => e.tx < 40), gR = n0e.filter((e) => e.tx >= 44);
    let groupMin = Infinity; for (const a of gL) for (const b of gR) groupMin = Math.min(groupMin, dist(a, b));
    const sal = n1e.find((e) => e.type === BOSS);
    const n1ToSal = sal ? dist(n1start, sal) : null;
    const n1Near = n1e.length ? Math.min.apply(null, n1e.map((e) => dist(n1start, e))) : null;
    const n1kob = n1e.filter((e) => e.type === 'kobold'), n1sal = n1e.filter((e) => e.type === BOSS);
    const keysOK = n0e.concat(n1e).every((e) => CRATER_TYPES.indexOf(e.type) >= 0);
    R.check('(8c)', 'n0 = kobold×6 (2 群 鍛冶場の手前/東の広場) / n1 = kobold×3 + ' + BOSS + '×1 (1 戦闘・鍵 ⊆ ' + CRATER_TYPES.join('・') + ')・宣言起点→最寄り ≥5・n0 2 群 >12.5・n1 入場→各敵 ≥13・入口 A2 が最初の戦闘より先 (入場で encActive 偽)・A2 spot=岩棚の手前 (24,13)',
      keysOK && n0kob.length === 6 && gL.length === 3 && gR.length === 3
        && n1kob.length === 3 && n1sal.length === 1
        && n0near !== null && n0near >= 5 && isFinite(groupMin) && groupMin > 12.5
        && n1ToSal !== null && n1ToSal >= 13 && n1Near !== null && n1Near >= 13
        && N0.encActive === false && !!N0.a2Spot && N0.a2Spot.tx === 24 && N0.a2Spot.ty === 13,
      { n0near: n0near === null ? null : +n0near.toFixed(2), groupMin: isFinite(groupMin) ? +groupMin.toFixed(2) : null,
        n1ToSal: n1ToSal === null ? null : +n1ToSal.toFixed(2), n1Near: n1Near === null ? null : +n1Near.toFixed(2),
        keysOK, encActiveN0: N0.encActive, a2Spot: N0.a2Spot, starts: [n0start, n1start],
        n0: n0e.map((e) => e.type + '@' + e.tx + ',' + e.ty), n1: n1e.map((e) => e.type + '@' + e.tx + ',' + e.ty) });

    R.check('(8d)', '?cratermap=0 で旧 n0big/n1big (2 ノード) へ反転・A2 spot が (2,0)=(18,13) へ (既定 = a0big/a1big との両腕反転)',
      !!mdOff && mdOff.n === 2 && mdOff.nodes[0].paint === 'n0big' && mdOff.nodes[1].paint === 'n1big'
        && !!md && md.nodes[0].paint === 'a0big' && md.nodes[1].paint === 'a1big'
        && !!OFF.a2Spot && OFF.a2Spot.tx <= 20,
      { def: md && md.nodes.map((n) => n.paint), off: mdOff && mdOff.nodes.map((n) => n.paint), offA2: OFF.a2Spot });

    R.check('(8e)', '起動時 lint error 0 (buildCraterShrineRun の run を DFMapDef.lintRun に掛けて errors 0・[graph] の aspect/gate/dir 警告も 0)',
      !!sd.lint && Array.isArray(sd.lint.e) && sd.lint.e.length === 0
        && (!Array.isArray(sd.lint.w) || !sd.lint.w.some((w) => /graph-painting-aspect|graph-gate-not-floor|graph-dir-mismatch/.test(w))),
      { lint: sd.lint, off: so.lint });

    /* ★[2026-12-16 マスクの直し] (8f) = 本番の a1big.blocked が 実装依頼書 の正本テーブルと全行一致 (再発防止)。 */
    const prodA1 = sd.a1blocked;
    let a1eq = Array.isArray(prodA1) && prodA1.length === FILE_ROWS.length, a1diff = null;
    if (a1eq) { for (let i = 0; i < FILE_ROWS.length; i++) { if (prodA1[i] !== FILE_ROWS[i]) { a1eq = false; a1diff = 'row' + i + ' prod=' + J(prodA1[i]) + ' file=' + J(FILE_ROWS[i]); break; } } }
    else a1diff = 'len prod=' + (prodA1 ? prodA1.length : null) + ' file=' + FILE_ROWS.length;
    R.check('(8f)', 'a1big の本番 blocked が 実装依頼書/crater-shrine-maps/sanctum-v5.mask-fix.txt と全行一致 (マスクの直し・23×39)',
      a1eq, a1diff || ('全 ' + FILE_ROWS.length + ' 行一致 (39 列)'));
  } catch (e) {
    console.log('  ⛔ §8 例外: ' + String((e && e.stack) || e).slice(0, 500));
    for (const id of EIGHT_IDS) if (!R.some((r) => r.id === id)) R.check(id, '(例外で判定できず)', false, String((e && e.message) || e).slice(0, 200));
  } finally { for (const p of pages) await p.close().catch(() => {}); }
  R.sort((a, b) => EIGHT_IDS.indexOf(a.id) - EIGHT_IDS.indexOf(b.id));
  R.hits = ctx.hits; R.errs = ctx.errs;
  return R;
}

function summarize8(R, label) {
  const pass = R.filter((r) => r.ok).length, total = R.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)) + (label ? '   ' + label : ''));
  if (pass !== total) R.filter((r) => !r.ok).forEach((r) => console.log('    ✗ ' + r.id + ' ' + r.name.slice(0, 70) + '  — ' + (r.detail || '').slice(0, 300)));
  return { pass, total };
}

/* §8 の負のコントロール (3 変異・smoke_desert_tomb の --negative と同型)。exit を返さず ok を返す。 */
async function runNeg8(browser) {
  /* 素の §8 基準 (必ず 6/6 緑・印は 0 件)。赤いと変異の赤は意味を持たない。 */
  const srv0 = await startServer8(PORT8, null);
  console.log('\n[vcs] ════ §8 素・基準 (port ' + PORT8 + ') ════');
  const R0 = await run8(browser, PORT8, null);
  const s0 = summarize8(R0, '[§8 素・基準]');
  await new Promise((r) => srv0.close(r));
  const hits0 = Object.keys(R0.hits);
  if (s0.pass !== s0.total || R0.length !== EIGHT_IDS.length || hits0.length) {
    console.error('[vcs] ⛔ §8 の素が緑でない / 判定数が違う / 変異の印が出た (' + J(R0.hits) + ') — 先に直すこと');
    return { ok: false };
  }
  let ok = true;
  const order = ONLY8.length ? MUT8_ORDER.filter((k) => ONLY8.indexOf(k) >= 0) : MUT8_ORDER;
  const report = [];
  for (const key of order) {
    const port = PORT8 + 1 + MUT8_ORDER.indexOf(key);
    const srv = await startServer8(port, key);
    console.log('\n[vcs] ════ 変異 ' + key + ' (port ' + port + ') ════');
    const R = await run8(browser, port, key);
    summarize8(R, '[変異 ' + key + ']');
    await new Promise((r) => srv.close(r));
    const red = R.filter((r) => !r.ok).map((r) => r.id);
    const hit = R.hits[key] || 0;
    const want = NEG_EXPECT8[key], maybe = NEG_MAYBE8[key];
    const miss = want.filter((w) => red.indexOf(w) < 0);
    const leak = red.filter((x) => want.indexOf(x) < 0 && maybe.indexOf(x) < 0);
    const absent = EIGHT_IDS.filter((id) => !R.some((r) => r.id === id));
    const mok = hit > 0 && miss.length === 0 && leak.length === 0 && absent.length === 0;
    console.log('[vcs] --negative ' + key + ': 担当=' + want.join(',') + (maybe.length ? ' (確率で赤 ' + maybe.join(',') + ')' : '')
      + ' / 実際に赤=' + (red.join(',') || '(なし)') + ' / 注入行の実行 ' + hit + ' 回 → ' + (mok ? '✓ OK' : '✗ '
      + (hit ? '' : '注入行が実行されていない ') + (miss.length ? '空振り ' + miss.join(',') + ' ' : '') + (leak.length ? '担当外の赤 ' + leak.join(',') + ' ' : '') + (absent.length ? '判定が出ていない ' + absent.join(',') : '')));
    report.push({ key, want, maybe, red, ok: mok, hit });
    if (!mok) ok = false;
  }
  console.log('\n  §8 負のコントロール ' + report.filter((r) => r.ok).length + ' / ' + report.length + ' が検出成功');
  for (const r of report) console.log('   ' + (r.ok ? '・' : '⛔ ') + r.key.padEnd(14) + ' 担当 ' + r.want.join(',') + (r.maybe.length ? ' (+確率 ' + r.maybe.join(',') + ')' : '') + ' / 赤 ' + (r.red.join(',') || '(なし)') + ' / 印 ' + r.hit);
  return { ok };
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
    executablePath: browserPath, headless: !HEADFUL, protocolTimeout: 900000,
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
    await page.close().catch(() => {}); srv.close();   // ★ §8 のために browser は閉じない
  }

  /* ── §8 (廃坑縮尺化の受入) ── */
  let neg8ok = true;
  if (NEGATIVE) {
    neg8ok = (await runNeg8(browser)).ok;
  } else if (!ONLY_MUT) {
    /* 素: §8 を pristine で 1 回・results へ合流 (23 check) */
    console.log('\n──── §8 受入 (廃坑縮尺化の受入) ────');
    const srv8 = await startServer8(PORT8, null);
    const R8 = await run8(browser, PORT8, null);
    await new Promise((r) => srv8.close(r));
    for (const r of R8) results.push({ name: r.id + ' ' + r.name, ok: r.ok, detail: r.detail });
  }
  await browser.close();

  const pass = results.filter(r => r.ok).length, total = results.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)));
  // --negative / --mutate: §0-§5 の変異が「予告どおりの赤」を出すべき = 1 本でも全部 PASS なら牙が無い
  if (NEGATIVE || ONLY_MUT) {
    const expectRed = new Set();
    const names = ONLY_MUT ? [ONLY_MUT] : Object.keys(MUTATIONS);
    for (const n of names) (MUTATIONS[n].expect || []).forEach(x => expectRed.add(x));
    const redHit = results.filter(r => !r.ok && [...expectRed].some(x => r.name.indexOf(x) === 0)).length;
    console.log('  [negative] §0-§5 で予告した赤 ' + [...expectRed].join(',') + ' のうち ' + redHit + ' 本が実際に赤');
    const baseOk = redHit >= 1;
    if (NEGATIVE) { console.log('  [negative] §8 負のコントロール = ' + (neg8ok ? 'OK' : 'NG')); process.exit((baseOk && neg8ok) ? 0 : 1); }
    process.exit(baseOk ? 0 : 1);
  }
  process.exit(pass === total ? 0 : 1);
})();
