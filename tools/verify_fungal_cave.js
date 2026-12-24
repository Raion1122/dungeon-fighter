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
/* ★[2026-12-17 項目2] §8 = 地底の菌糸洞の廃坑縮尺化 (a0big 33×22 / a1big 39×23) の受入。お手本 = smoke_sea_wreck.js / verify_crater_shrine.js の §8。
 *   node tools/verify_fungal_cave.js            素 (§0-§4 の 44 + §8 の 6 = 50)
 *   node tools/verify_fungal_cave.js --negative §0-§5 の変異 (全重ね) + §8 の負のコントロール 3 本 (1 変異ずつ) が予告どおり赤を出すこと + 罠E
 *   node tools/verify_fungal_cave.js --negative --only roperwall  §8 の 1 変異だけ */
const PORT8 = parseInt(arg('port8', String(PORT + 10)), 10);   // §8 の素/変異はここから (素 PORT8・変異 PORT8+1〜)
const ONLY8 = (arg('only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const J = (x) => JSON.stringify(x);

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

/* ══════════════════════════════════════════════════════════════════════════════
 * ★[2026-12-17 項目2] §8 = 地底の菌糸洞の廃坑縮尺化 (a0big 33×22 / a1big 39×23) の受入。
 *   index.html だけ凍結し、変異 (--negative) はその文字列をメモリ上で差し替える (⛔ 本番ファイルは 1 バイトも触らない)。
 *   お手本 = smoke_sea_wreck.js / verify_crater_shrine.js の §8 / 負のコントロール 3 本 / 罠E。
 *   (8a) n0=a0big(33×22・outdoor 無し) / n1=a1big(39×23・outdoor 無し)・__largeRoomSize が両ノードで非 null
 *   (8b) 本番 blocked == 実装依頼書/fungal-cave-maps/ の表 2 枚で全行一致 + 4 近傍 BFS (起点→出口/各敵・孤立 0・
 *        n0 は中央の岩の北帯を塞いでも南で/南帯を塞いでも北で出口へ・n1 は北の林を塞いでも岩の道で/岩の道を塞いでも北の林でローパーへ・
 *        ローパー 5×5 '.'・入場→ローパー到達)
 *   (8c) 敵の内訳 (n0 grick3 の 1 群 + shamblingMound1 の東の間 / n1 grick1 + roper1) + §5 距離 + A2 spot (24,11) + 入場で encActive 偽
 *   (8d) ⭐⭐ A2 (揺れる鍾乳石) が最初の戦闘より先に開く (実際に歩かせて tA2 ≤ tCombat を計る)
 *   (8e) ?fungalmap=0 で旧 n0big/n1big へ反転・A2 spot が (2,0)=(18,13) へ (既定 = a0big/a1big との両腕反転)
 *   (8f) 起動時 lint error 0 (buildFungalCaveRun を DFMapDef.lintRun に掛けて errors 0・graph の aspect/gate/dir 0) + pageerror 0
 * ══════════════════════════════════════════════════════════════════════════════ */
const F_INDEX = 'index.html';
const PRISTINE_INDEX = PRISTINE[F_INDEX];
const BOSS = 'roper';
const A2_KEY = 'a2_fungal_cave';
const FUNGAL_TYPES = ['grick', 'shamblingMound', 'roper'];   // 地底の菌糸洞の盤面に載ってよい鍵
const EIGHT_IDS = ['(8a)', '(8b)', '(8c)', '(8d)', '(8e)', '(8f)'];
function vetFail(msg) { console.error('[vet] ⛔ ' + msg); process.exit(2); }
function countOf(hay, needle) { let n = 0, i = 0; while ((i = hay.indexOf(needle, i)) >= 0) { n++; i += needle.length; } return n; }

/* MASK の正本 (実装依頼書の表 2 枚)。本番 a0/a1 の blocked が全行これと一致するか見る (§4 の正本・作り直さない・ゆるめない)。 */
function readMask(rel, rows, cols) {
  let R;
  try { R = fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').map((s) => s.replace(/\r$/, '')); }
  catch (e) { vetFail('mask が読めない: ' + rel); }
  while (R.length && R[R.length - 1] === '') R.pop();
  if (R.length !== rows || R.some((r) => r.length !== cols)) vetFail(rel + ' が ' + rows + '×' + cols + ' でない: rows=' + R.length);
  return R;
}
const FILE_A0 = readMask(path.join('実装依頼書', 'fungal-cave-maps', 'approach-v5.mask.txt'), 22, 33);
const FILE_A1 = readMask(path.join('実装依頼書', 'fungal-cave-maps', 'lake-v3.mask.txt'), 23, 39);

/* ── §8 の変異 (負のコントロール)。anchor = index.html に 1 箇所だけの原本行 (§13 の一意アンカー) を使う ──
 *   forestandrockblock: a1big の列 20 を北の林 (行4,5) と岩の道 (行13-16) で塞ぎ、西 (起点) と東 (ローパー) を切る = (8b) 赤。
 *   fungalmapoff: FUNGAL_MAP_OFF を常に真へ → 既定が旧 n0big/n1big = (8a)(8e) 赤。
 *   roperwall: ローパーのタイル a1big (33,10) を壁へ → 表と不一致 + ボス到達不可 = (8b) 赤。 */
const HIT = (k) => 'console.log("__MUTHIT__' + k + '")';
/* 原本の mask 行 (quoted) を見つけて to へ差し替える小道具。hitKey を渡した行にだけ HIT を仕込む。 */
function maskSwap(oldMask, newMask, hitKey) {
  const from = '"' + oldMask + '"';
  const to = hitKey ? '(' + HIT(hitKey) + ', "' + newMask + '")' : '"' + newMask + '"';
  return { from, to };
}
/* a1big の列 20 を '#' に (39 列固定)。 */
const blockCol20 = (m) => m.slice(0, 20) + '#' + m.slice(21);
/* a1big の列 33 (ローパーのタイル) を '#' に。 */
const blockCol33 = (m) => m.slice(0, 33) + '#' + m.slice(34);
/* a1big 北の林 (row4,5) + 岩の道 (row13,14,15,16) の 6 行 = 列 20 の縦の壁で西/東を完全に切る。原本の各行は index.html に 1 箇所。 */
const A1_FOREST = ['#..............................########', '#............................##########'];   // row 4,5 (北の林)
const A1_ROCK   = ['#####.........................#.......#', '#..##.................................#',
                   '#........................#.........#.##', '#........................#..........###'];   // row 13,14,15,16 (岩の道)
const A1_ROPER_ROW = '........###############...............#';   // a1big row 10 (local (33,10) = ローパーのタイル)
const FUNGAL_URL_READ = 'return new URLSearchParams(window.location.search).get("fungalmap") === "0";';

const MUTATIONS8 = {
  /* 北の林と岩の道を列 20 で両方塞ぐ → 西 (起点) と東 (ローパー) が切れる = (8b) 赤 */
  forestandrockblock: [].concat(
    A1_FOREST.map((m, i) => maskSwap(m, blockCol20(m), i === 0 ? 'forestandrockblock' : null)),
    A1_ROCK.map((m) => maskSwap(m, blockCol20(m), null))),
  /* FUNGAL_MAP_OFF を常に真へ → 既定が旧 n0big/n1big になる = (8a)(8e) 赤 */
  fungalmapoff: [{ from: FUNGAL_URL_READ, to: HIT('fungalmapoff') + '; return new URLSearchParams(window.location.search).get("fungalmap") !== "__never__";' }],
  /* ローパーのタイル a1big (33,10) を壁へ → 表と不一致 + ボス到達不可 = (8b) 赤 */
  roperwall: [maskSwap(A1_ROPER_ROW, blockCol33(A1_ROPER_ROW), 'roperwall')],
};
const NEG_EXPECT8 = { forestandrockblock: ['(8b)'], fungalmapoff: ['(8a)', '(8e)'], roperwall: ['(8b)'] };
const NEG_MAYBE8 = { forestandrockblock: [], fungalmapoff: ['(8b)', '(8c)', '(8d)', '(8f)'], roperwall: [] };
const MUT8_ORDER = Object.keys(MUTATIONS8);

/* 起動時の装置検査 (原本で一意・注入文字列が原本に無い・印が実行される・改行を含まない・罠E) */
for (const m of A1_FOREST.concat(A1_ROCK)) { if (blockCol20(m).charAt(20) !== '#' || m.charAt(20) !== '.') vetFail('列 20 の置き換えが違う: ' + m); if (m.length !== 39 || blockCol20(m).length !== 39) vetFail('a1 マスクの列数が 39 でない: ' + m); }
if (blockCol33(A1_ROPER_ROW).charAt(33) !== '#' || A1_ROPER_ROW.charAt(33) !== '.') vetFail('ローパー 列 33 の置き換えが違う');
if (A1_ROPER_ROW.length !== 39) vetFail('ローパー行の列数が 39 でない');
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

/* 出発前の編成 (crater/sea-wreck の §8 と同型・4 人) */
const PARTY8 = [
  { classKey: 'warrior', isHero: true, zone: 'front', name: null, trait: null, line: null },
  { classKey: 'dwarf', isHero: false, zone: 'front', name: 'ガルド', trait: null, line: null },
  { classKey: 'cleric', isHero: false, zone: 'mid', name: 'リタ', trait: null, line: null },
  { classKey: 'mage', isHero: false, zone: 'rear', name: 'ミラ', trait: null, line: null },
];

/* いまのノードの観測 (n0 / n1 共通)。⚠ page.evaluate へは toString で渡して new Function で戻す。
 *   二本道は rect の幅 (a0big=33 / a1big=39) で n0/n1 を見分け、該当する帯だけを塞いで再 BFS する。 */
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
       *   「絵の中だけ」を 4 近傍 BFS (起点は宣言入場 MAPDEF.start = 変異で動かない固定データ)。二本道とローパー 5×5 もここで測る。 */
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
      const isWall = (x, y) => maskOnly(x, y) || (extra && extra.has(y * Wd + x));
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
    /* 帯を塞ぐ小道具: rect の全列 × 指定 global 行 を壁にする */
    const bandSet = (rows) => { const s = new Set(); if (!bigRect) return s; for (const r of rows) for (let c = bigRect[1]; c <= bigRect[3]; c++) s.add(r * Wd + c); return s; };
    const rowsOf = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
    const rectW = bigRect ? (bigRect[3] - bigRect[1] + 1) : 0;
    let exitViaSouth = null, exitViaNorth = null, bossViaRock = null, bossViaForest = null;
    const sal = o.enemies.find((e) => e.type === BOSS && e.alive);
    let bossReached = null, bossBody5x5 = null;
    if (sal) { bossReached = seen.has(sal.tx + ',' + sal.ty); bossBody5x5 = true;
      for (let yy = sal.ty - 2; yy <= sal.ty + 2; yy++) for (let xx = sal.tx - 2; xx <= sal.tx + 2; xx++) if (maskOnly(xx, yy)) bossBody5x5 = false; }
    if (rectW === 33) {   /* n0 (a0big・道中): 中央の岩を北 (絵ローカル行4-8 = global 7-11) / 南 (絵ローカル行12-14 = global 15-17) で回る */
      exitViaSouth = o.exitInner ? bfsFrom(bandSet(rowsOf(7, 11))).seen.has(o.exitInner[0] + ',' + o.exitInner[1]) : null;   // 北帯を塞いでも南で
      exitViaNorth = o.exitInner ? bfsFrom(bandSet(rowsOf(15, 17))).seen.has(o.exitInner[0] + ',' + o.exitInner[1]) : null;   // 南帯を塞いでも北で
    } else if (rectW === 39 && sal) {   /* n1 (a1big・地底湖): 北の林 (絵ローカル行2-6 = global 4-8) / 岩の道 (絵ローカル行13-16 = global 15-18) */
      bossViaRock = bfsFrom(bandSet(rowsOf(4, 8))).seen.has(sal.tx + ',' + sal.ty);     // 北の林を塞いでも岩の道で
      bossViaForest = bfsFrom(bandSet(rowsOf(15, 18))).seen.has(sal.tx + ',' + sal.ty); // 岩の道を塞いでも北の林で
    }
    o.bfs4 = { startFloor: main.startFloor, start: { tx: st.tx, ty: st.ty }, reached: seen.size, exitOk, enemies: tgt, rect: bigRect, rectW,
      exitViaSouth, exitViaNorth, bossViaRock, bossViaForest, bossBody5x5, bossReached,
      isolated: tgt.filter((e) => !e.ok).length + (o.exitInner && !exitOk ? 1 : 0) };
  }
  o.encActive = !!encounterActive;
  return o;
};
/* 構造読み: buildFungalCaveRun のノードの絵の鍵・rect・start・boss・slots と DFMapDef.lintRun・outdoor・a0/a1 の blocked */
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
  try { o.fungal = read(buildFungalCaveRun()); } catch (e) { o.fungal = null; o.fungalErr = String(e.message); }
  try { const D = ROOM_PAINTINGS_DEF['fungal-cave']; o.outdoor = D ? Object.keys(D).reduce((m, k) => (m[k] = !!D[k].outdoor, m), {}) : null; } catch (e) { o.outdoor = null; }
  try { const D = ROOM_PAINTINGS_DEF['fungal-cave']; o.a0blocked = (D && D.a0big && Array.isArray(D.a0big.blocked)) ? D.a0big.blocked.slice() : null; o.a1blocked = (D && D.a1big && Array.isArray(D.a1big.blocked)) ? D.a1big.blocked.slice() : null; } catch (e) { o.a0blocked = null; o.a1blocked = null; }
  try { const run = buildFungalCaveRun(); const L = window.DFMapDef.lintRun({ entry: run.entry, nodes: run.nodes }); o.lint = { e: L.errors.map((x) => x.code), w: L.warnings.map((x) => x.code) }; } catch (e) { o.lint = null; o.lintErr = String(e.message); }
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
    const p = await __ftPage(await browser.newPage()); pages.push(p);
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
      localStorage.setItem('dragonfighters.xp', '20000');
      sessionStorage.setItem('dragonfighters.currentScenario', 'fungal-cave');
      sessionStorage.setItem('dragonfighters.partyMembers', JSON.stringify(P));
    }, PARTY8).catch(() => {});
    await page.goto(base + F_INDEX + (q || ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction("typeof buildFungalCaveRun === 'function' && typeof DFMapDef !== 'undefined'", { timeout: 30000 });
  }
  try {
    /* ── 構造読み: 既定 (新 a0big/a1big) と ?fungalmap=0 (旧 n0big/n1big) ── */
    const g8 = await newPage();
    await gotoIndex(g8, '?diag=1');
    const STRUCT_DEF = await g8.evaluate(STRUCT8);
    await gotoIndex(g8, '?diag=1&fungalmap=0');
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

    /* ── index: n0/n1 の生スナップ (既定・autoplay 無し = 静止 → (8c) の encActive 偽) ── */
    const ip = await newPage();
    await gotoIndex(ip, '?diag=1');
    await ip.evaluate(() => { try { startGame(); } catch (e) {} });
    await sleep(1200);
    const N0 = await ip.evaluate((SNAP, B, A2KEY) => (new Function('return (' + SNAP + ')'))()(B, A2KEY), NODE_SNAP.toString(), BOSS, A2_KEY);
    const N1 = await ip.evaluate(async (SNAP, B, A2KEY) => {
      /* n0 の後始末 (知覚判定パネル・出口の矢印) を閉じ、落ち着いてから n1 へ入る */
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
     *   skillCheckActive (A2 が開いた) と encounterActive (最初の戦闘) のどちらが先に立つかを時刻/位置つきで記録する。 */
    const lp = await newPage();
    await gotoIndex(lp, '?diag=1&autoplay=30');
    await lp.evaluate(() => { try { startGame(); } catch (e) {} });
    const LIVE = await lp.evaluate(async (A2KEY) => {
      const TILE = (typeof TILE_SIZE !== 'undefined') ? TILE_SIZE : 64;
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
    const md = sd.fungal, mdOff = so.fungal;
    const p8_0 = (N0.paintings || [])[0] || {}, p8_1 = (N1.paintings || [])[0] || {};
    const lr0 = N0.largeRoom, lr1 = N1.largeRoom, of = sd.outdoor || {};
    R.check('(8a)', 'n0 の絵 = a0big (33×22・outdoor 無し) / n1 = a1big (39×23・outdoor 無し)・__largeRoomSize が両ノードで非 null',
      !!md && md.n === 2 && md.nodes[0].paint === 'a0big' && md.nodes[1].paint === 'a1big'
        && /room_fungal-cave_a0_map/.test(p8_0.src || '') && /room_fungal-cave_a1_map/.test(p8_1.src || '')
        && !!lr0 && lr0.w === 33 && lr0.h === 22 && !!lr1 && lr1.w === 39 && lr1.h === 23
        && of.a0big === false && of.a1big === false,
      { paint: md && md.nodes.map((n) => n.paint), lr: [lr0, lr1], src: [p8_0.src, p8_1.src], outdoor: { a0big: of.a0big, a1big: of.a1big } });

    const a0b = sd.a0blocked || [], a1b = sd.a1blocked || [];
    let a0eq = a0b.length === FILE_A0.length && FILE_A0.every((r, i) => a0b[i] === r);
    let a1eq = a1b.length === FILE_A1.length && FILE_A1.every((r, i) => a1b[i] === r);
    let maskDiff = null;
    if (!a0eq) { const i = FILE_A0.findIndex((r, j) => a0b[j] !== r); maskDiff = 'a0 row' + i + ' prod=' + J(a0b[i]) + ' file=' + J(FILE_A0[i]); }
    else if (!a1eq) { const i = FILE_A1.findIndex((r, j) => a1b[j] !== r); maskDiff = 'a1 row' + i + ' prod=' + J(a1b[i]) + ' file=' + J(FILE_A1[i]); }
    R.check('(8b)', '本番 blocked == approach-v5/lake-v3.mask.txt で全行一致 + 4 近傍 BFS (起点→出口/各敵・孤立 0・n0 北帯を塞いでも南で/南帯を塞いでも北で出口へ・n1 北の林を塞いでも岩の道で/岩の道を塞いでも北の林でローパーへ・ローパー 5×5 \'.\'・入場→ローパー到達)',
      a0eq && a1eq
        && !!N0.bfs4 && N0.bfs4.startFloor && N0.bfs4.exitOk === true && N0.bfs4.isolated === 0
        && N0.bfs4.exitViaSouth === true && N0.bfs4.exitViaNorth === true
        && !!N1.bfs4 && N1.bfs4.startFloor && N1.bfs4.isolated === 0 && N1.bfs4.bossReached === true && N1.bfs4.bossBody5x5 === true
        && N1.bfs4.bossViaRock === true && N1.bfs4.bossViaForest === true,
      { maskDiff, n0: N0.bfs4, n1: N1.bfs4 });

    const dist = (a, b) => Math.hypot(a.tx - b.tx, a.ty - b.ty);
    /* 内訳と鍵 = 実機に置かれた敵 (rendered) / 距離 = 宣言スロット (§5・§13-3 と同じ測り方)。 */
    const n0e = (N0.enemies || []).filter((e) => e.alive), n1e = (N1.enemies || []).filter((e) => e.alive);
    const n0grick = n0e.filter((e) => e.type === 'grick'), n0mound = n0e.filter((e) => e.type === 'shamblingMound');
    const n1grick = n1e.filter((e) => e.type === 'grick'), n1boss = n1e.filter((e) => e.type === BOSS);
    const keysOK = n0e.concat(n1e).every((e) => FUNGAL_TYPES.indexOf(e.type) >= 0);
    const d0 = (md && md.nodes[0]) || {}, d1 = (md && md.nodes[1]) || {};
    const s0 = d0.slots || [], s1 = d1.slots || [], bossPos = d1.bossPos;
    const n0near = (d0.start && s0.length) ? Math.min.apply(null, s0.map((s) => dist(d0.start, s))) : null;
    /* n0 の 2 群 (宣言スロット): 中央の岩の手前のグリック (col<40) と 東の間のマウンド (col≥44) の 2 塊の最短ペア距離 > 12.5 (別の戦闘) */
    const gL = s0.filter((s) => s.tx < 40), gR = s0.filter((s) => s.tx >= 44);
    let groupMin = Infinity; for (const a of gL) for (const b of gR) groupMin = Math.min(groupMin, dist(a, b));
    const n1ToBoss = (d1.start && bossPos) ? dist(d1.start, bossPos) : null;
    const n1Near = (d1.start && s1.length) ? Math.min.apply(null, s1.map((s) => dist(d1.start, s))) : null;
    R.check('(8c)', 'n0 = grick×3 (中央の岩の手前) + shamblingMound×1 (東の間) / n1 = grick×1 + ' + BOSS + '×1 (鍵 ⊆ ' + FUNGAL_TYPES.join('・') + ')・宣言起点→最寄り ≥9.2・n0 2 群 >12.5・n1 入場→各敵 ≥13・A2 spot (24,11)・入場で encActive 偽',
      keysOK && n0grick.length === 3 && n0mound.length === 1 && gL.length === 3 && gR.length === 1
        && n1grick.length === 1 && n1boss.length === 1
        && n0near !== null && n0near >= 9.2 && isFinite(groupMin) && groupMin > 12.5
        && n1ToBoss !== null && n1ToBoss >= 13 && n1Near !== null && n1Near >= 13
        && N0.encActive === false && !!N0.a2Spot && N0.a2Spot.tx === 24 && N0.a2Spot.ty === 11,
      { n0near: n0near === null ? null : +n0near.toFixed(2), groupMin: isFinite(groupMin) ? +groupMin.toFixed(2) : null,
        n1ToBoss: n1ToBoss === null ? null : +n1ToBoss.toFixed(2), n1Near: n1Near === null ? null : +n1Near.toFixed(2),
        keysOK, encActiveN0: N0.encActive, a2Spot: N0.a2Spot,
        n0slots: s0.map((s) => s.type + '@' + s.tx + ',' + s.ty), boss: bossPos && (bossPos.type + '@' + bossPos.tx + ',' + bossPos.ty),
        n0rendered: n0e.map((e) => e.type + '@' + e.tx + ',' + e.ty), n1rendered: n1e.map((e) => e.type + '@' + e.tx + ',' + e.ty) });

    /* (8d) ⭐⭐ A2 が最初の戦闘より先に開く = A2 が立ち (fired or open)、かつ (戦闘が未発生 or tA2 ≤ tCombat)。時刻/位置を detail に残す。 */
    const tA2 = LIVE.a2 ? LIVE.a2.t : (LIVE.a2open ? LIVE.a2open.t : null);
    const a2First = tA2 !== null && (LIVE.enc === null || tA2 <= LIVE.enc.t);
    R.check('(8d)', 'A2 (揺れる鍾乳石) が最初の戦闘より先に開く (実歩行で tA2 ≤ tCombat)',
      a2First,
      { tA2ms: tA2, a2fired: LIVE.a2, a2open: LIVE.a2open, combat: LIVE.enc, startTile: LIVE.startTile, endTile: LIVE.endTile });

    R.check('(8e)', '?fungalmap=0 で旧 n0big/n1big (2 ノード) へ反転・A2 spot が (2,0)=(18,13) へ (既定 = a0big/a1big との両腕反転)',
      !!mdOff && mdOff.n === 2 && mdOff.nodes[0].paint === 'n0big' && mdOff.nodes[1].paint === 'n1big'
        && !!md && md.nodes[0].paint === 'a0big' && md.nodes[1].paint === 'a1big'
        && !!OFF.a2Spot && OFF.a2Spot.tx <= 20 && OFF.a2Spot.tx !== 24,
      { def: md && md.nodes.map((n) => n.paint), off: mdOff && mdOff.nodes.map((n) => n.paint), offA2: OFF.a2Spot });

    R.check('(8f)', '起動時 lint error 0 (buildFungalCaveRun を DFMapDef.lintRun に掛けて errors 0・graph の aspect/gate/dir 警告も 0) + pageerror 0',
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

/* §8 の負のコントロール (3 変異・sea-wreck の runNeg8 と同型)。ok を返す。 */
async function runNeg8(browser) {
  const srv0 = await startServer8(PORT8, null);
  console.log('\n[vfc] ════ §8 素・基準 (port ' + PORT8 + ') ════');
  const R0 = await run8(browser, PORT8, null);
  const s0 = summarize8(R0, '[§8 素・基準]');
  await new Promise((r) => srv0.close(r));
  const hitLeak = Object.keys(R0.ctx || {}).filter((k) => k.indexOf('hit_') === 0);
  if (s0.pass !== s0.total || R0.length !== EIGHT_IDS.length || hitLeak.length) {
    console.error('[vfc] ⛔ §8 の素が緑でない / 判定数が違う / 変異の印が出た (' + hitLeak.join(',') + ') — 先に直すこと');
    return { ok: false };
  }
  let ok = true;
  const order = ONLY8.length ? MUT8_ORDER.filter((k) => ONLY8.indexOf(k) >= 0) : MUT8_ORDER;
  const report = [];
  for (const key of order) {
    const port = PORT8 + 1 + MUT8_ORDER.indexOf(key);
    const srv = await startServer8(port, key);
    console.log('\n[vfc] ════ 変異 ' + key + ' (port ' + port + ') ════');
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
    console.log('[vfc] --negative ' + key + ': 担当=' + want.join(',') + (maybe.length ? ' (確率で赤 ' + maybe.join(',') + ')' : '')
      + ' / 実際に赤=' + (red.join(',') || '(なし)') + ' / 注入行の実行 ' + hit + ' 回 → ' + (mok ? '✓ OK' : '✗ '
      + (hit ? '' : '注入行が実行されていない ') + (miss.length ? '空振り ' + miss.join(',') + ' ' : '') + (leak.length ? '担当外の赤 ' + leak.join(',') + ' ' : '') + (absent.length ? '判定が出ていない ' + absent.join(',') : '')));
    report.push({ key, want, maybe, red, ok: mok, hit });
    if (!mok) ok = false;
  }
  console.log('\n  §8 負のコントロール ' + report.filter((r) => r.ok).length + ' / ' + report.length + ' が検出成功');
  for (const r of report) console.log('   ' + (r.ok ? '・' : '⛔ ') + r.key.padEnd(18) + ' 担当 ' + r.want.join(',') + (r.maybe.length ? ' (+確率 ' + r.maybe.join(',') + ')' : '') + ' / 赤 ' + (r.red.join(',') || '(なし)') + ' / 印 ' + r.hit);
  return { ok };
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
    executablePath: browserPath, headless: !HEADFUL, protocolTimeout: 900000,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await __ftPage(await browser.newPage());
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
      const op = await __ftPage(await browser.newPage());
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
    await page.close().catch(() => {}); srv.close();   // ★ §8 のために browser は閉じない
  }

  /* ── §8 (廃坑縮尺化の受入) ── */
  let neg8ok = true;
  if (NEGATIVE) {
    neg8ok = (await runNeg8(browser)).ok;
  } else if (!ONLY_MUT) {
    /* 素: §8 を pristine で 1 回・results へ合流 (§0-§4 の 44 + §8 の 6 = 50) */
    console.log('\n──── §8 受入 (廃坑縮尺化の受入・port ' + PORT8 + ') ────');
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

/* ★2026-12-24 探索の罠なし (既定) の後も、この検証は今までどおり床の罠がある盤で測る。
 *   本体の FIELD_TRAPS_ON は sessionStorage "dragonfighters.fieldTraps" を読む (?fieldtraps=1 の写し)。
 *   酒場・ワールドを経由する遷移でも効くように、ページを開くたびに読み込み前に入れておく。 */
async function __ftPage(p) {
  const fn = () => { try { sessionStorage.setItem('dragonfighters.fieldTraps', '1'); } catch (e) {} };
  /* ⚠ 検証が自分で足す初期化 (localStorage.clear / sessionStorage.clear を含むものがある) の**後**にも入れ直す。
   *   読み込み前の台本は足した順に走るので、毎回うしろへ足し直せば必ず最後に効く。 */
  const key = typeof p.addInitScript === 'function' ? 'addInitScript' : 'evaluateOnNewDocument';   // Playwright / Puppeteer
  const orig = p[key].bind(p);
  await orig(fn);
  p[key] = async (...a) => { const r = await orig(...a); await orig(fn); return r; };
  return p;
}
