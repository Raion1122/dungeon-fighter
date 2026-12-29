#!/usr/bin/env node
/*
 * measure_smooth_motion.js — 「動きの角ばり」を数字で測る計測 + フェーズ④/① の受入
 * ════════════════════════════════════════════════════════════════════════════════
 *   目的（2026-12-22 坂田さんの会議「全体的に滑らかに動かしたい」の下調べ → フェーズ④/① 受入）:
 *     本番 index.html を実 Chrome（puppeteer-core）・http 配信で開き、
 *       A) 探索フェーズで主人公を**素の速度**（?autoplay 無し）で自動歩行させ、
 *          主人公と仲間1人のワールド座標を 1 フレームごとに記録する。
 *       B) 戦闘移動のプリミティブ allyAdvanceTowardPoint を**素の timing**で直接駆動し、
 *          仲間 1 人のワールド座標を 1 フレームごとに記録する。
 *     そこから「速さが 0 になる瞬間（1 マスごとの止まり）」「直角に曲がる所」を数える。
 *     最後にブラウザ内の canvas へ速度カーブ＋軌跡を描き、PNG で logs に保存する。
 *
 *   ⭐ 2026-12-22 フェーズ④（依頼書 2026-12-22_smooth-motion-ease.md §8）で**受入の目盛り**を追加:
 *       - boundary_jerk … 平滑速さの 2 階差分の、タイル境界近傍の代表値（smootherstep は quad より小）。
 *       - dwell_ms       … 各谷で速さが movingThresh 未満で連続した時間の中央値（*_POST_MS を詰めると縮む）。
 *       - const 直読み    … index.html を Node 側で読み、HERO_POST_SLIDE_MS / MOVE_POST_MS の現値・
 *                          postSlideMs の ON 値・const eased の式を summary に出す（表を写経しない）。
 *       - 2 腕比較        … 既定（?curve ON）と ?curve=0 を 2 回測り、§0/§1/§2 の assert で ON<OFF を確かめる。
 *
 *   ⭐⭐ 2026-12-22 フェーズ①（依頼書 2026-12-22_smooth-motion-glidewalk.md §8）で**glide 腕**を追加:
 *       戦闘の直線走行の「止まりの谷」を消す案。glide ON（既定）vs glide OFF（?glidewalk=0）を
 *       **同じ固定直線レーン**で比べ（§2-6 のレーンぶれ対策＝レーンは幾何だけで選び他ユニットを盤外へ退ける）、
 *         (g1a) 谷が消えた（stop_valleys ≤ 1） (g1b) combat.turn_ms が縮んだ (g1c) 速くなっていない（vmax ≤ OFF×1.1）
 *         (g2a) 記録 moves（from/to/dur・tile 正規化）が ON=OFF（__simulResolving 不破壊）
 *         (g2b) span/turns が ON=OFF（着地タイル列＝論理不変） (g2c) 探索 steps:1 の dwell/valleys が ON=OFF
 *       を確かめる。④の §0/§1/§2 は**消さず**、curve 腕は ?glidewalk=0 で測って glide に食われないようにする。
 *       ⚠ curve 腕も glide 腕も**レーンをピン留め**（幾何選択＋盤外退避）＝§2-6 の偽赤（ON/OFF 別レーン）を根絶。
 *
 *       - --negative      … 本番 index.html を配信時に 1 箇所だけ壊し、担当の節が**赤くなる**ことを確かめる
 *                          （curve: sharpstep=1a / nodwelltrim=1b-const / fastcruise=1c /
 *                            glide: glidekeepstop=g1a / fastglide=g1c / glidesnap=g2a / glidetouchexplore=g2c）。
 *                          赤くならなければ exit 1。
 *       ⚠ 既存の出力（stop_valleys・right_angle_turns・vmax・span）は消さずに残す。
 *
 *   ⭐⭐⭐ 2026-12-23 フェーズ②（依頼書 2026-12-23_smooth-motion-pace.md §8）で**pace 腕**を追加:
 *       戦闘の巡航を上げ（GLIDE_CRUISE_PXMS_PACE）、共通の手番の待ちを paceMs() で縮める案。
 *       pace ON（既定＝glide ON 腕を流用）vs pace OFF（?pace=0）を**同じ固定直線レーン**で比べ、
 *         (p0a) 両腕 span>0・同一レーン (p0b) paceMode / PACE_FACTOR / glideCruisePxMs が実ファイルに在る
 *         (p1a) 6 マス turn_ms ON < OFF かつ目標帯 (p1b) 待ちの合計 ON < OFF（paceMs をページで実読み）
 *         (p2a) ピーク速さ（窓 400ms 平均の最大）ON ≤ 0.47（現行ピーク・早送りでない） (p2b) 最大 1 フレームの跳び < 16px
 *         (p2c) ダイス／ダメージの待ちが床（300 / 200ms）を割らない
 *         (p3a) 記録 moves が ON=OFF (p3b) span/turns が ON=OFF
 *       負のコントロール = nopace=p1b / slowcruise=p1a / fastforward=p2a+p2b。
 *       （paceskip＝呼び出し削除の罠は probe_simul_realtime 側で見る＝この道具の外）
 *
 *   ⚠ これは**計測 + 受入専用**。ゲームの振る舞いは一切変えない（verify_simul_explore.js の起動レシピを流用）。
 *      本体ファイルへは書かない（--negative の変異も「配信時のソースだけ」を壊し、ディスクの index.html は無改変）。
 *
 *   ⭐⭐⭐⭐ 2026-12-24 見た目の位置の 1 回目（設計書 dev-meetings/2026-12-23_realtime-explore-formation.md §6・§8）で **--visexplore 腕**を追加:
 *       ?visexplore（既定 ON）vs ?visexplore=0 を同じ乱数・同じ L 字で比べ、(e3a)(e3b)(e3c) の論理一致と、見た目の跳び・速さ・差を見る。
 *       負のコントロール = --negative visleak（e3a が赤）。B の版の探索 glide 腕の起動レシピ・記録係を持ってきた。
 *
 *   使い方:  node tools/measure_smooth_motion.js [--headful] [--port 9131]
 *            node tools/measure_smooth_motion.js --visexplore          （見た目の位置の腕だけ）
 *            node tools/measure_smooth_motion.js --followvis           （2026-12-25 仲間ごとの追い方 3 回目: ?followvis ON vs =0 で同じ判定）
 *            node tools/measure_smooth_motion.js --clickmove --baseindex <基準の index.html>
 *                                                  （2026-12-26 クリック移動 1 回目: 既定・?clickmove=0・基準の版の 3 つで e3a〜c が一致）
 *                                                  （2026-12-30 3 回目: ?clickmove=1 → おまかせボタンでおまかせ の 4 本目を足した）
 *            node tools/measure_smooth_motion.js --negative visleak    （その負のコントロール）
 *   ⭐⭐⭐⭐⭐ 2026-12-24 止まらずに歩く 2 回目（設計書 §4-3・§6 の 2・§8）で **--glideexplore 腕**を追加:
 *       ?glideexplore（既定 ON）vs ?glideexplore=0 を同じ乱数・同じ L 字（10 マス）・1 マス・出来事のマス入りで比べる。
 *       (e1a) 主人公（見た目）の谷 ON ≤ 1 (e1b) 10 マスの時間 ON < OFF (e1d) 出来事のマスで止まる (e2a) 1 コマ <16px
 *       (e2b) vmax ON ≤ OFF × 1.2 (e2c) 見た目と本当の位置の差 ≤ 1.5 マス (e3a〜c) 論理・出来事・乱数・呼び出し回数が ON=OFF。
 *       負のコントロール = keepstop=e1a / confirmrace=e3a / skipcheck=e3b / callskip=e3c（B の版から持ってきて今の作りに合わせた）。
 *            node tools/measure_smooth_motion.js --glideexplore                   （止まらずに歩くの腕だけ）
 *            node tools/measure_smooth_motion.js --negative keepstop|confirmrace|skipcheck|callskip
 *            node tools/measure_smooth_motion.js --negative [sharpstep|nodwelltrim|fastcruise|
 *                                                            glidekeepstop|fastglide|glidesnap|glidetouchexplore|
 *                                                            nopace|slowcruise|fastforward]
 *              （変異名を省くと 10 変異すべてを順に当てる）
 *   exit 0=すべて緑（negative では予告どおり赤）/ 1=assert 赤（negative では空振り）/
 *        2=環境不足（puppeteer/ブラウザ無し）/ 3=計測を作れなかった
 */
'use strict';

const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg  = (n, d) => { const i = argv.indexOf('--' + n); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : d; };
const flag = (n) => argv.includes('--' + n);
const HEADFUL = flag('headful');
const PORT = parseInt(arg('port', '9131'), 10);
const URL  = 'http://localhost:' + PORT;
const OUTDIR = 'C:/Users/PC_User/AppData/Local/df-duet/logs/20261223-095508';   // フェーズ②の実行の記録先（①の記録は 20261222-150253 に残す）

// ── 負のコントロール（依頼書 §8 の表）────────────────────────────────────────────
//   配信時に index.html を 1 箇所だけ壊す。
//   curve 変異は curve ON 側だけを壊す（OFF 腕を正しい基準に保つ）。
//   glide 変異は glide の枝/定数/記録を壊す（glide ON 腕だけに出る）。
//   anchors はフェーズ④/① 実装後の index.html に実在するユニーク文字列（見つからなければ throw）。
const KNOWN_NEG = ['sharpstep', 'nodwelltrim', 'fastcruise',
                   'glidekeepstop', 'fastglide', 'glidesnap', 'glidetouchexplore',
                   'nopace', 'slowcruise', 'fastforward'];
const MUT = {
  // ── curve（フェーズ④）の負のコントロール（従来どおり）──
  // ease の ON 枝（smootherstep）に 3 周期のさざ波（0.14·sin(6πt)・両端は 0 で着地位置は不変）を
  //   足して「とげとげ」にする = 速さが細かく振れて boundary_jerk が OFF(quad) を**桁違い**に超え、
  //   1a が確実に赤になる。負のコントロールの判定は「担当の節(1a)が赤」= 巻き添えの赤（1c/2a 等）は許容。
  sharpstep:   [['t * t * t * (t * (t * 6 - 15) + 10)', '(t * t * t * (t * (t * 6 - 15) + 10) + 0.14 * Math.sin(t * 18.84955592307))']],
  // 「間」を詰めない（ON でも 80→120） = dwell が縮まず const 直読みも 120 のまま
  nodwelltrim: [['return curveMode() === "on" ? 80 : baseMs;', 'return curveMode() === "on" ? 120 : baseMs;']],
  // ON のときだけ巡航を速く = vmax が OFF×1.05 を超える（巡航据え置き違反）
  fastcruise:  [['(now - startTime) / durationMs', '(now - startTime) / (curveMode() === "on" ? durationMs / 2.8 : durationMs)']],

  // ── glide（フェーズ①）の負のコントロール ──
  // glidekeepstop: glide ON でも「途中の谷を消さない」= glide の速度プロファイルを 0→0 ease(smootherstep)へ
  //   すり替える。間飛ばしは起きても各タイルが速さ 0 へ落ちるので谷が残り、(g1a) が赤。
  glidekeepstop: [['(gi && go) ? t : (go ? t * t : t * (2 - t))', '(t * t * t * (t * (t * 6 - 15) + 10))']],
  // fastglide: 巡航速度を現行ピーク超へ（0.30 → 0.75）= glide ON の vmax が OFF×1.1 を超え、(g1c) が赤。
  //   [フェーズ②以降] 巡航は ?pace で 2 本（OFF=GLIDE_CRUISE_PXMS / ON=GLIDE_CRUISE_PXMS_PACE）＝両方を上げる。
  fastglide:   [['const GLIDE_CRUISE_PXMS = 0.30;', 'const GLIDE_CRUISE_PXMS = 0.75;'],
                ['const GLIDE_CRUISE_PXMS_PACE = 0.44;', 'const GLIDE_CRUISE_PXMS_PACE = 0.75;']],
  // glidesnap（§2-2 の罠）: __simulResolving の記録 dur を glidewalk 依存にする = glide ON と OFF で
  //   記録 moves の dur がズレ、(g2a) が赤（= resolving/記録を触ると simul が崩れることの機械検査）。
  glidesnap:   [['toX: toX, toY: toY, dur: durationMs });', 'toX: toX, toY: toY, dur: (typeof glidewalkMode === "function" && glidewalkMode() === "on" ? durationMs + 13 : durationMs) });']],
  // glidetouchexplore: steps>=2 ガードと末尾ガードを外し、steps:1（探索）でも glide を効かせる =
  //   探索 steps:1 が「間飛ばし」で dwell が縮み、(g2c) が赤（= ①が探索へ漏れることの機械検査）。
  glidetouchexplore: [['steps >= 2', 'steps >= 1'], ['if (!glIsLast) {', 'if (true) {']],

  // ── pace（フェーズ②）の負のコントロール ──
  // nopace: 待ちの係数を 1.0 に（待ちが縮まない）= ページで実読みした待ちの合計が ON=OFF になり、(p1b) が赤。
  nopace:      [['const PACE_FACTOR = 0.65;', 'const PACE_FACTOR = 1.0;']],
  // slowcruise: pace ON の巡航を 0.30 のまま（上げない）= 6 マスの turn_ms が縮まず、(p1a) が赤。
  slowcruise:  [['const GLIDE_CRUISE_PXMS_PACE = 0.44;', 'const GLIDE_CRUISE_PXMS_PACE = 0.30;']],
  // fastforward: pace ON の巡航を 1.2 へ（早送り）= vmax が 0.47 を超え (p2a)、1 フレームで 16px 以上跳び (p2b) が赤。
  fastforward: [['const GLIDE_CRUISE_PXMS_PACE = 0.44;', 'const GLIDE_CRUISE_PXMS_PACE = 1.2;']],
};
const NEG_EXPECT = {
  sharpstep: ['1a'], nodwelltrim: ['1b-const'], fastcruise: ['1c'],
  glidekeepstop: ['g1a'], fastglide: ['g1c'], glidesnap: ['g2a'], glidetouchexplore: ['g2c'],
  nopace: ['p1b'], slowcruise: ['p1a'], fastforward: ['p2a', 'p2b'],
};

const negArgRaw = arg('negative', null);
const NEG     = (negArgRaw && KNOWN_NEG.includes(negArgRaw)) ? negArgRaw : null;
const VIS_NEG = (negArgRaw === 'visleak') ? 'visleak' : null;   // --visexplore 腕の負のコントロール（下の VIS_MUT）
const GLIDE_NEG_NAMES = ['keepstop', 'confirmrace', 'skipcheck', 'callskip'];   // --glideexplore 腕の負のコントロール（下の GLIDE_MUT）
const GLIDE_NEG = (negArgRaw && GLIDE_NEG_NAMES.includes(negArgRaw)) ? negArgRaw : null;
const NEG_ALL = flag('negative') && !NEG && !VIS_NEG && !GLIDE_NEG;   // --negative 単独（or 不明名）= 10 変異すべて

let CURRENT_MUT = null;   // 配信中に適用する変異名（null = 無改変）
// [2026-12-26 クリック移動 1 回目] --clickmove 腕: 基準の版の index.html を別のポートで配る（それ以外のファイルは同じ ROOT）。
let CUR_URL = null;      // null = 既定の URL。基準の版を測る間だけ別のポートの URL にする
const BASE_INDEX = arg('baseindex', null);   // 基準の版の index.html（例: git show 64ba37a:index.html で書き出したもの）

function transformSource(src, mutName) {
  if (!mutName) return src;
  const rules = MUT[mutName] || VIS_MUT[mutName] || GLIDE_MUT[mutName];
  if (!rules) throw new Error('unknown negative variant: ' + mutName);
  let out = src;
  for (const [from, to] of rules) {
    if (out.indexOf(from) < 0) throw new Error('mutation anchor not found [' + mutName + ']: ' + from);
    out = out.split(from).join(to);
  }
  return out;
}

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  try { return require('/tmp/df_pptr/node_modules/puppeteer-core'); } catch (e) {}
  console.error('[measure] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe'])
    if (fs.existsSync(c)) return c;
  console.error('[measure] ブラウザが見つかりません'); process.exit(2);
}
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer(port, indexOverride) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        let u = decodeURIComponent(req.url.split('?')[0]);
        if (u === '/') u = '/index.html';
        const fp = path.join(ROOT, u);
        if (u === '/index.html' && indexOverride) {   // --clickmove の基準の版（ディスクの index.html は読まない）
          res.setHeader('Content-Type', MIME['.html']); res.setHeader('Cache-Control', 'no-store');
          res.end(fs.readFileSync(indexOverride, 'utf8')); return;
        }
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end('404'); return; }
        // index.html だけは --negative の変異をかけて配る（ディスクは無改変）。
        if (u === '/index.html' && CURRENT_MUT) {
          const src = transformSource(fs.readFileSync(fp, 'utf8'), CURRENT_MUT);
          res.setHeader('Content-Type', MIME['.html']);
          res.setHeader('Cache-Control', 'no-store');
          res.end(src);
          return;
        }
        res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.statusCode = 500; res.end('500 ' + ((e && e.message) || e)); }
    });
    srv.on('error', reject);
    srv.listen(port, () => resolve(srv));
  });
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ── const 直読み（§8 (0b)/(g0b)）: 配信ソース（変異込み）と同じものを Node 側でも読んで拾う ──
function readIndexConsts(mutName) {
  let src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  src = transformSource(src, mutName || null);
  const num = (re) => { const m = src.match(re); return m ? parseInt(m[1], 10) : null; };
  const heroPostBase = num(/const\s+HERO_POST_SLIDE_MS\s*=\s*(\d+)/);
  const movePostBase = num(/const\s+MOVE_POST_MS\s*=\s*(\d+)/);
  const heroSlide    = num(/const\s+HERO_SLIDE_MS\s*=\s*(\d+)/);
  const moveSlide    = num(/const\s+MOVE_SLIDE_MS\s*=\s*(\d+)/);
  const gp = src.match(/function\s+postSlideMs[\s\S]{0,180}?curveMode\(\)\s*===\s*"on"\s*\?\s*(\d+)\s*:/);
  const curveOnPostMs = gp ? parseInt(gp[1], 10) : null;
  const ge = src.match(/const\s+eased\s*=[\s\S]{0,220}?;/);
  const easedExpr = ge ? ge[0].replace(/\s+/g, ' ').trim() : null;
  // [フェーズ①] glide の実ファイル確認（表を写経しない）
  const gc = src.match(/const\s+GLIDE_CRUISE_PXMS\s*=\s*([0-9.]+)/);
  const glideCruise = gc ? parseFloat(gc[1]) : null;
  const hasGlidewalkMode = /function\s+glidewalkMode\s*\(/.test(src);
  const hasGlideBranch = src.indexOf('(gi && go) ? t : (go ? t * t : t * (2 - t))') >= 0;
  // [フェーズ②] pace の実ファイル確認（表を写経しない）
  const hasPaceMode = /function\s+paceMode\s*\(/.test(src);
  const pf = src.match(/const\s+PACE_FACTOR\s*=\s*([0-9.]+)/);
  const paceFactor = pf ? parseFloat(pf[1]) : null;
  const gcp = src.match(/const\s+GLIDE_CRUISE_PXMS_PACE\s*=\s*([0-9.]+)/);
  const glideCruisePace = gcp ? parseFloat(gcp[1]) : null;
  const hasGlideCruiseFn = /function\s+glideCruisePxMs\s*\([\s\S]{0,160}?paceMode\(\)\s*===\s*"on"\s*\?\s*GLIDE_CRUISE_PXMS_PACE\s*:\s*GLIDE_CRUISE_PXMS/.test(src);
  const usesGlideCruiseFn = /dist\s*\/\s*glideCruisePxMs\(\)/.test(src);
  const nFloorDice = (src.match(/sleepMs\(Math\.max\(300, paceMs\(/g) || []).length;
  const nFloorDmg  = (src.match(/sleepMs\(Math\.max\(200, paceMs\(/g) || []).length;
  const nPaceCalls = (src.match(/paceMs\(/g) || []).length;
  return {
    heroPostBase, movePostBase, heroSlide, moveSlide, curveOnPostMs, easedExpr,
    easedUsesCurveMode: easedExpr ? /curveMode\(\)\s*===\s*"on"/.test(easedExpr) : false,
    easedHasSmootherstep: easedExpr ? /t \* t \* t \* \( ?t \* \( ?t \* 6 - 15 ?\) \+ 10 ?\)/.test(easedExpr) : false,
    glideCruise, hasGlidewalkMode, hasGlideBranch,
    hasPaceMode, paceFactor, glideCruisePace, hasGlideCruiseFn, usesGlideCruiseFn, nFloorDice, nFloorDmg, nPaceCalls,
  };
}

async function newPage(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('  PAGEERROR ' + e.message));
  await page.evaluateOnNewDocument(() => {
    try {
      [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); }));
      sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine');
      sessionStorage.removeItem('dragonfighters.generatedScenario');
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '45000');   // Lv10 → 仲間 3 人
    } catch (e) {}
  });
  return page;
}

async function boot(browser, qs) {
  const page = await newPage(browser);
  await page.goto((CUR_URL || URL) + '/index.html?diag=1&intel=0' + (qs ? '&' + qs : ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction("typeof buildNode === 'function' && typeof isTileWall === 'function' && document.getElementById('combatLog')", { timeout: 60000 });
  await page.evaluate(() => { try { if (typeof gameStarted === 'undefined' || !gameStarted) startGame(); } catch (e) {} });
  for (let i = 0; i < 120; i++) {
    const gs = await page.evaluate(() => {
      try {
        const g = (typeof gameStarted !== 'undefined') ? gameStarted : false;
        const d = document.getElementById('choiceDialog');
        const open = !!(d && d.classList.contains('show'));
        if (!g) { if (open) { const b = d.querySelector('.choiceButtons button'); if (b) b.click(); } else document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }
        return g;
      } catch (e) { return false; }
    });
    if (gs) break;
    await sleep(180);
  }
  return page;
}

// ── A) 探索：探索スライドの本番プリミティブ heroSlideOneTileExplore を**素の timing**で
//        L 字パス（右→下）に沿って駆動し、主人公＋仲間1人のワールド座標をフレーム記録する。
async function sampleExplore(page) {
  await page.evaluate(() => { try { window.heroAI = function () {}; window.moveEnemies = function () {}; } catch (e) {} });
  return page.evaluate(async () => {
    const T = TILE_SIZE;
    const best = MAPDEF.rooms.reduce((b, r) => { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a, r } : b; }, null);
    const rc = best.r.rect;   // [r0,c0,r1,c1]
    const occ = new Set();
    if (typeof enemies !== 'undefined') for (const e of enemies) if (e && e.alive) occ.add(Math.floor((e.x + e.def.displaySize / 2) / T) + ',' + Math.floor((e.y + e.def.displaySize / 2) / T));
    const free = (tx, ty) => !isTileWall(tx, ty) && !occ.has(tx + ',' + ty);
    let start = null, goal = null;
    for (let ty = rc[0]; ty <= rc[2] - 4 && !start; ty++) {
      for (let tx = rc[1]; tx <= rc[3] - 6; tx++) {
        let ok = true;
        for (let k = 0; k <= 6 && ok; k++) if (!free(tx + k, ty)) ok = false;            // 右の腕
        for (let k = 0; k <= 4 && ok; k++) if (!free(tx + 6, ty + k)) ok = false;         // 下の腕
        if (ok) { start = { tx, ty }; goal = { tx: tx + 6, ty: ty + 4 }; break; }
      }
    }
    if (!start) return { err: 'L 字パスの置き場が無い' };
    const path = aStar(start.tx, start.ty, goal.tx, goal.ty, null);   // 4 方向パス（必ず直角に折れる）
    if (!path || !path.length) return { err: 'aStar 失敗' };

    try { heroSliding = false; encounterActive = false; } catch (e) {}
    window.waitSkillCheckIdle = () => Promise.resolve();
    window.runRoomSearchCheck = () => {};
    window.runTrapDisarmCheck = () => {};
    window.checkTrapTrigger = () => {};

    playerX = start.tx * T + SNAP_X_OFFSET; playerY = start.ty * T + SNAP_Y_OFFSET;
    const al = allies.filter(a => a && a.alive);
    for (let i = 0; i < al.length; i++) { const a = al[i]; a.x = (start.tx - 1 - i) * T + T / 2 - a.def.displaySize / 2; a.y = start.ty * T + T / 2 - a.def.displaySize / 2; }

    const out = [];
    const t0 = performance.now();
    let running = true;
    function tick(now) {
      const t = now - t0;
      try {
        const a0 = allies.filter(a => a && a.alive)[0];
        out.push({ t, px: playerX, py: playerY, ax: a0 ? a0.x : null, ay: a0 ? a0.y : null,
          camx: (typeof camX !== 'undefined') ? camX : null, camy: (typeof camY !== 'undefined') ? camY : null });
      } catch (e) {}
      if (running) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    let oldTile = { tx: start.tx, ty: start.ty };
    for (const wp of path) {
      try { await heroSlideOneTileExplore(wp, oldTile); } catch (e) {}
      oldTile = { tx: wp.tx, ty: wp.ty };
    }
    await new Promise(r => setTimeout(r, 300));
    running = false;
    return { samples: out, pathLen: path.length };
  });
}

// ── 固定直線レーンを選ぶ（幾何だけ＝敵湧きの座標差でぶれない・§2-6 の偽赤対策）＋他ユニットを盤外へ退ける。
//    ブラウザ内で走る共通セットアップ（戦闘サンプル・探索 steps サンプルで流用）。
const PIN_LANE_SETUP = function (minLen) {
  const T = TILE_SIZE;
  if (typeof MAPDEF === 'undefined' || !MAPDEF || !MAPDEF.rooms) return { err: 'no MAPDEF' };
  const best = MAPDEF.rooms.reduce(function (b, r) { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a: a, r: r } : b; }, null);
  const rc = best.r.rect;
  let lane = null;
  for (let ty = rc[0]; ty <= rc[2]; ty++) {
    let run = 0, start = 0;
    for (let tx = rc[1]; tx <= rc[3]; tx++) {
      const freeTile = !isTileWall(tx, ty);              // ⭐ 敵は見ない（幾何だけ）＝レーンはブート間で不変
      if (freeTile) { if (run === 0) start = tx; run++; if (!lane || run > lane.len) lane = { ty: ty, x0: start, len: run }; } else run = 0;
    }
  }
  if (!lane || lane.len < minLen) return { err: 'lane too short', len: lane ? lane.len : 0 };
  // 盤外退避（測定ページ限り）: 敵・他仲間・主人公・heroPath をレーンから外して直線を完全に空ける。
  if (typeof enemies !== 'undefined') for (const e of enemies) { if (e) { e.x = -99999; e.y = -99999; } }
  const a0 = allies.filter(function (a) { return a && a.alive; })[0];
  if (!a0) return { err: 'no ally' };
  for (const a of allies.filter(function (a) { return a && a.alive; })) { if (a !== a0) { a.x = -99999; a.y = -99999; } }
  try { playerX = -99999; playerY = -99999; } catch (e) {}
  try { if (typeof heroPath !== 'undefined' && heroPath) heroPath.length = 0; } catch (e) {}
  a0.x = lane.x0 * T + T / 2 - a0.def.displaySize / 2;
  a0.y = lane.ty * T + T / 2 - a0.def.displaySize / 2;
  return { ok: true, lane: lane, ds: a0.def.displaySize };
};

// ── B) 戦闘移動：allyAdvanceTowardPoint を素の timing で 6 タイル直接駆動し、仲間のワールド座標を記録 ──
//    opts.resolvingCapture = true のときは __simulResolving で確定パスを 1 本走らせ、記録 moves を返す（§g2a）。
async function sampleCombatMove(page, durMs, opts) {
  opts = opts || {};
  // pin = glide 腕（§2-6 の指示どおり glide 腕だけレーンをピン留め）。resolving 記録は必ず pin。
  //   curve 腕（フェーズ④）は pin しない＝従来どおりの敵占有を見たレーン選択で、④の測り方を 1 バイトも変えない。
  const pin = !!(opts.pin || opts.resolvingCapture);
  const setup = await page.evaluate((pinSrc, pinArg) => {
    try {
      const T = TILE_SIZE;
      if (typeof MAPDEF === 'undefined' || !MAPDEF || !MAPDEF.rooms) return { err: 'no MAPDEF' };
      if (pinArg) {
        // eslint-disable-next-line no-eval
        const p = eval('(' + pinSrc + ')')(8);
        if (p.err) return p;
        window.__mv = { x0: p.lane.x0, ty: p.lane.ty, ds: p.ds,
          targetWX: (p.lane.x0 + 7) * T + T / 2, targetWY: p.lane.ty * T + T / 2 };
        return { ok: true, lane: p.lane };
      }
      // 非 pin（curve 腕＝フェーズ④ 従来）: 敵占有を見てレーンを選ぶ（主人公・敵は動かさない）。
      const best = MAPDEF.rooms.reduce((b, r) => { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a, r } : b; }, null);
      const rc = best.r.rect;
      const occ = new Set();
      if (typeof enemies !== 'undefined') for (const e of enemies) if (e && e.alive) occ.add(Math.floor((e.x + e.def.displaySize / 2) / T) + ',' + Math.floor((e.y + e.def.displaySize / 2) / T));
      let lane = null;
      for (let ty = rc[0]; ty <= rc[2]; ty++) {
        let run = 0, start = 0;
        for (let tx = rc[1]; tx <= rc[3]; tx++) {
          const freeTile = !isTileWall(tx, ty) && !occ.has(tx + ',' + ty);
          if (freeTile) { if (run === 0) start = tx; run++; if (!lane || run > lane.len) lane = { ty, x0: start, len: run }; } else run = 0;
        }
      }
      if (!lane || lane.len < 8) return { err: 'lane too short', len: lane ? lane.len : 0 };
      const a0 = allies.filter(a => a && a.alive)[0];
      if (!a0) return { err: 'no ally' };
      a0.x = lane.x0 * T + T / 2 - a0.def.displaySize / 2;
      a0.y = lane.ty * T + T / 2 - a0.def.displaySize / 2;
      for (const a of allies.filter(a => a && a.alive).slice(1)) { a.x = -9999; a.y = -9999; }
      window.__mv = { x0: lane.x0, ty: lane.ty, ds: a0.def.displaySize,
        targetWX: (lane.x0 + 7) * T + T / 2, targetWY: lane.ty * T + T / 2 };
      return { ok: true, lane };
    } catch (e) { return { err: String((e && e.message) || e) }; }
  }, PIN_LANE_SETUP.toString(), pin);
  if (setup.err) return { err: setup.err };

  if (opts.resolvingCapture) {
    // 記録 moves を tile 正規化で控える（displaySize＝職業がブートで割れても差が出ないように）。
    const moves = await page.evaluate(async () => {
      try {
        const T = TILE_SIZE;
        const ds = window.__mv.ds;
        window.__simulResolving = true;
        window.__simulTurns = [];
        window.__simulCurTurn = { moves: [], fx: [] };
        const a0 = allies.filter(a => a && a.alive)[0];
        await allyAdvanceTowardPoint(a0, window.__mv.targetWX, window.__mv.targetWY, { steps: 6, silent: true });
        const raw = (window.__simulCurTurn.moves || []);
        const mv = raw.map(m => ({
          fromTX: Math.round((m.fromX + ds / 2 - T / 2) / T),
          fromTY: Math.round((m.fromY + ds / 2 - T / 2) / T),
          toTX:   Math.round((m.toX + ds / 2 - T / 2) / T),
          toTY:   Math.round((m.toY + ds / 2 - T / 2) / T),
          dur: m.dur,
        }));
        window.__simulResolving = false; window.__simulCurTurn = null; window.__simulTurns = null;
        return mv;
      } catch (e) { window.__simulResolving = false; return { err: String((e && e.message) || e) }; }
    });
    return { moves, lane: setup.lane };
  }

  const samples = await page.evaluate(async (durMs) => {
    const out = [];
    const t0 = performance.now();
    let running = true;
    function tick(now) {
      const t = now - t0;
      try {
        const a0 = allies.filter(a => a && a.alive)[0];
        out.push({ t, ax: a0 ? a0.x : null, ay: a0 ? a0.y : null });
      } catch (e) {}
      if (running && t < durMs) requestAnimationFrame(tick); else running = false;
    }
    requestAnimationFrame(tick);
    try {
      const a0 = allies.filter(a => a && a.alive)[0];
      await allyAdvanceTowardPoint(a0, window.__mv.targetWX, window.__mv.targetWY, { steps: 6, silent: true });
    } catch (e) {}
    await new Promise(r => setTimeout(r, 400));
    running = false;
    return out;
  }, durMs);
  return { samples, lane: setup.lane };
}

// ── C) 探索 steps:1：allyAdvanceTowardPoint を {steps:1} で**何度も**叩いて直線を歩かせ、仲間の座標を記録。
//    ①は steps:1 では構造的に no-op のはず（§2-3）＝ glide ON/OFF で dwell/valleys が不変（§g2c）。
//    glidetouchexplore（ガードを外す変異）だと steps:1 にも glide が漏れて dwell が縮む＝(g2c) が赤。
async function sampleExploreStep(page) {
  const setup = await page.evaluate((pinSrc) => {
    try {
      // eslint-disable-next-line no-eval
      const pin = eval('(' + pinSrc + ')')(7);
      if (pin.err) return pin;
      const T = TILE_SIZE;
      window.__es = { x0: pin.lane.x0, ty: pin.lane.ty, n: 5,
        goalWX: (pin.lane.x0 + 6) * T + T / 2, goalWY: pin.lane.ty * T + T / 2 };
      return { ok: true, lane: pin.lane };
    } catch (e) { return { err: String((e && e.message) || e) }; }
  }, PIN_LANE_SETUP.toString());
  if (setup.err) return { err: setup.err };
  const samples = await page.evaluate(async () => {
    const out = [];
    const t0 = performance.now();
    let running = true;
    function tick(now) {
      const t = now - t0;
      try { const a0 = allies.filter(a => a && a.alive)[0]; out.push({ t, ax: a0 ? a0.x : null, ay: a0 ? a0.y : null }); } catch (e) {}
      if (running) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    try {
      const a0 = allies.filter(a => a && a.alive)[0];
      for (let i = 0; i < window.__es.n; i++) {
        await allyAdvanceTowardPoint(a0, window.__es.goalWX, window.__es.goalWY, { steps: 1, silent: true });
      }
    } catch (e) {}
    await new Promise(r => setTimeout(r, 300));
    running = false;
    return out;
  });
  return { samples };
}

// ── 数値解析：速さ（px/ms）系列を作り、ゼロ付近の谷と直角ターンを数える ──
const TELEPORT_PX = 120;  // TILE_SIZE(96) を超える単フレーム移動＝ワープ扱い
function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))];
}
function analyze(samples, key) {
  const kx = key + 'x', ky = key + 'y';
  const raw = [];          // {t, v, vx, vy} 生の per-frame 速さ
  let teleports = 0;
  let maxJump = 0;         // [フェーズ②] 最大 1 フレームの跳び px（probe_enc_glide と同じ考え方・早送り検出）
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    if (a[kx] == null || b[kx] == null) { raw.push({ t: b.t, v: 0, vx: 0, vy: 0 }); continue; }
    const dt = Math.max(4, b.t - a.t);           // rAF 下限を 4ms に（1ms クランプ由来の偽スパイク抑制）
    const dx = b[kx] - a[kx], dy = b[ky] - a[ky];
    const disp = Math.hypot(dx, dy);
    if (disp > maxJump) maxJump = disp;
    if (disp > TELEPORT_PX) { teleports++; raw.push({ t: b.t, v: 0, vx: 0, vy: 0 }); continue; }
    raw.push({ t: b.t, v: disp / dt, vx: dx / dt, vy: dy / dt });
  }
  // 4 フレーム移動平均（速さ・成分）
  const W = 2;
  const sp = raw.map((s, i) => {
    let sv = 0, svx = 0, svy = 0, n = 0;
    for (let j = i - W; j <= i + W; j++) if (raw[j]) { sv += raw[j].v; svx += raw[j].vx; svy += raw[j].vy; n++; }
    return { t: s.t, v: n ? sv / n : 0, vx: n ? svx / n : 0, vy: n ? svy / n : 0 };
  });
  const vmax = percentile(sp.map(s => s.v), 0.95) || 1;
  const movingThresh = vmax * 0.15;
  const moving = sp.filter(s => s.v > movingThresh);
  let valleys = 0; let inPeak = false;
  for (let i = 0; i < sp.length; i++) {
    const v = sp[i].v;
    if (v > vmax * 0.6) { inPeak = true; }
    else if (v < vmax * 0.30 && inPeak) {
      let rebound = false;
      for (let j = i + 1; j < Math.min(sp.length, i + 40); j++) { if (sp[j].v > vmax * 0.6) { rebound = true; break; } if (sp[j].v > vmax * 0.30) continue; }
      if (rebound) { valleys++; inPeak = false; }
    }
  }
  let turns = 0; let prevAxis = null;
  for (const s of sp) {
    if (s.v < vmax * 0.3) { continue; }
    const axis = Math.abs(s.vx) >= Math.abs(s.vy) ? 'H' : 'V';
    if (prevAxis && axis !== prevAxis) turns++;
    prevAxis = axis;
  }
  const xs = samples.map(s => s[kx]).filter(v => v != null);
  const ys = samples.map(s => s[ky]).filter(v => v != null);
  const span = (xs.length && ys.length) ? Math.round(Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))) : 0;
  // [フェーズ②] 窓 400ms の平均の速さの最大（= 1 フレームの時刻ゆらぎに強い「ピーク速さ」）。
  //   p95 の vmax は rAF の dt ゆらぎで ±10% 振れる（巡航 0.44 で 0.45〜0.48 が出た）ため、
  //   早送りの上限（§p2a）はこちらで見る。定速の巡航は窓平均＝巡航そのもの、早送りは窓平均でも速い。
  //   ⚠ 誤差の元 = 標本の rAF と slideAnim の rAF の順番がタイルごとに入れ替わり、位置が 1 フレーム古く読める
  //     （→ 100ms 窓では +8〜15% の偽ピーク）。窓を 400ms にして誤差を 1 フレーム/400ms ≈ 4% 以内に抑える。
  let vmaxWin = 0;
  for (let i = 0, j = 0; i < samples.length; i++) {
    if (samples[i][kx] == null) continue;
    while (j < samples.length && (samples[j].t - samples[i].t) < 400) j++;
    if (j >= samples.length) break;
    if (samples[j][kx] == null) continue;
    const dtw = samples[j].t - samples[i].t;
    const dw = Math.hypot(samples[j][kx] - samples[i][kx], samples[j][ky] - samples[i][ky]);
    if (dtw > 0 && dw / dtw > vmaxWin) vmaxWin = dw / dtw;   // ワープ混じりの標本は measureArm がブートからやり直す
  }
  return { sp, vmax, movingFrac: sp.length ? moving.length / sp.length : 0, valleys, turns, teleports, span, maxJump, vmaxWin };
}

// ── [フェーズ④ 受入の目盛り] boundary_jerk・dwell_ms ─────────────────────────────
function boundaryJerk(sp, nBoundaries) {
  if (!sp || sp.length < 4) return 0;
  const j = [];
  for (let i = 1; i < sp.length - 1; i++) j.push(Math.abs(sp[i + 1].v - 2 * sp[i].v + sp[i - 1].v));
  j.sort((a, b) => b - a);
  const k = Math.max(4, 2 * Math.max(1, nBoundaries || 1));
  const top = j.slice(0, Math.min(j.length, k));
  return top.reduce((s, v) => s + v, 0) / top.length;
}
function dwellMs(sp, vmax) {
  if (!sp || !sp.length) return 0;
  const thresh = (vmax || 1) * 0.15;
  let firstMove = -1, lastMove = -1;
  for (let i = 0; i < sp.length; i++) { if (sp[i].v > thresh) { if (firstMove < 0) firstMove = i; lastMove = i; } }
  if (firstMove < 0 || lastMove <= firstMove) return 0;
  const durs = []; let runStart = -1;
  for (let i = firstMove; i <= lastMove; i++) {
    if (sp[i].v < thresh) { if (runStart < 0) runStart = i; }
    else { if (runStart >= 0) { durs.push(sp[i].t - sp[runStart].t); runStart = -1; } }
  }
  if (!durs.length) return 0;
  durs.sort((a, b) => a - b);
  return durs[Math.floor(durs.length / 2)];
}
// [フェーズ①] turn_ms = 最初に動き出したフレームから最後に動いていたフレームまでの実時間。
//   ①で途中の「間」と速さ 0 の谷が消えると縮む（§g1b）。
function movingSpanMs(sp) {
  if (!sp || !sp.length) return 0;
  const vmax = percentile(sp.map(s => s.v), 0.95) || 1;
  const th = vmax * 0.15;
  let first = -1, last = -1;
  for (let i = 0; i < sp.length; i++) { if (sp[i].v > th) { if (first < 0) first = i; last = i; } }
  if (first < 0 || last <= first) return 0;
  return Math.round(sp[last].t - sp[first].t);
}

// 1 腕（curve / glide の ON or OFF）を測って metrics を返す。
//   opts.curveOff / opts.glideOff … ?curve=0 / ?glidewalk=0 を付ける。
//   opts.wantExplore … 探索 L 字（PNG / §0a 用）。opts.wantMoves … 記録 moves（§g2a）。
//   opts.wantExploreStep … 探索 steps:1（§g2c）。
async function measureArm(browser, opts) {
  const parts = [];
  if (opts.curveOff) parts.push('curve=0');
  if (opts.glideOff) parts.push('glidewalk=0');
  if (opts.paceOff) parts.push('pace=0');
  const qs = parts.join('&');
  const result = { curveOff: !!opts.curveOff, glideOff: !!opts.glideOff, paceOff: !!opts.paceOff };
  // B) 戦闘移動（受入の主サンプル）。glide 腕（wantMoves）だけレーンをピン留め、curve 腕は④従来の選び方。
  // [フェーズ②] ブート直後に盤外から仲間を置き直す処理が測定中に割り込み、1 フレームで数百 px 跳ぶ（ワープ＝
  //   teleports>0）ことがある（12-23 に nopace 腕で 2/3 回観測・巡航の値とは無関係の起動のゆらぎ）。
  //   ワープが混ざった標本は速さも跳びも測れないので、ブートからやり直す（最大 2 回）。ワープが残れば
  //   そのまま返す（§p0a/§g0a の span 一致が赤で知らせる）。
  let pageB = null, cm = null, cA = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (pageB) await pageB.close();
    pageB = await boot(browser, qs);
    await sleep(400);
    cm = await sampleCombatMove(pageB, 6000, { pin: !!opts.wantMoves });
    if (cm.err) { await pageB.close(); throw new Error('combat sample failed: ' + cm.err); }
    cA = analyze(cm.samples, 'a');
    if (!cA.teleports) break;
    console.log('  [measure] 起動直後のワープが標本に混ざった（teleports=' + cA.teleports + '）→ ブートからやり直し ' + (attempt + 1) + '/2');
  }

  result.combat = { jerk: boundaryJerk(cA.sp, 6), dwell: dwellMs(cA.sp, cA.vmax), vmax: cA.vmax,
    valleys: cA.valleys, turns: cA.turns, span: cA.span, movingFrac: cA.movingFrac,
    turnMs: movingSpanMs(cA.sp), samples: cm.samples.length, sp: cA.sp, maxJump: cA.maxJump, vmaxWin: cA.vmaxWin };
  // [フェーズ②] 待ちの実読み（ページの paceMs を呼ぶ＝表を写経しない・index.html の床の式と同じ形で）
  if (opts.wantWaits) {
    result.waits = await pageB.evaluate(() => {
      try {
        if (typeof paceMs !== 'function') return { err: 'no paceMs' };
        return {
          turn: paceMs(220), round: paceMs(650), swing: paceMs(900), defeat: paceMs(400),
          crit: paceMs(650), init: paceMs(380), order: paceMs(600),
          dice: Math.max(300, paceMs(550)), dmg: Math.max(200, paceMs(400)),
          eDice: Math.max(300, paceMs(500)), eDmg: Math.max(200, paceMs(500)),
          cruise: (typeof glideCruisePxMs === 'function') ? glideCruisePxMs() : null,
          mode: (typeof paceMode === 'function') ? paceMode() : null,
        };
      } catch (e) { return { err: String((e && e.message) || e) }; }
    });
  }
  // 記録 moves（§g2a・同じピン留めレーンで確定パスを 1 本）
  if (opts.wantMoves) {
    const rc = await sampleCombatMove(pageB, 0, { resolvingCapture: true });
    result.moves = (rc && Array.isArray(rc.moves)) ? rc.moves : null;
  }
  // 探索 steps:1（§g2c）
  if (opts.wantExploreStep) {
    const es = await sampleExploreStep(pageB);
    if (!es.err && es.samples) { const eA = analyze(es.samples, 'a');
      result.exploreStep = { valleys: eA.valleys, dwell: dwellMs(eA.sp, eA.vmax), vmax: eA.vmax, span: eA.span }; }
  }
  await pageB.close();
  // A) 探索（positive の PNG / §0a 用）
  if (opts.wantExplore) {
    const pageA = await boot(browser, qs);
    await sleep(800);
    const ex = await sampleExplore(pageA);
    await pageA.close();
    if (ex.err) throw new Error('explore sample failed: ' + ex.err);
    const hero = analyze(ex.samples, 'p');
    const ally = analyze(ex.samples, 'a');
    result.exploreHero = { jerk: boundaryJerk(hero.sp, ex.pathLen), dwell: dwellMs(hero.sp, hero.vmax), vmax: hero.vmax,
      valleys: hero.valleys, turns: hero.turns, span: hero.span, sp: hero.sp };
    result.exploreAlly = { jerk: boundaryJerk(ally.sp, ex.pathLen), dwell: dwellMs(ally.sp, ally.vmax), vmax: ally.vmax,
      valleys: ally.valleys, turns: ally.turns, span: ally.span, sp: ally.sp };
    result.exploreSamples = ex.samples;
    result.pathLen = ex.pathLen;
  }
  return result;
}

// §0/§1/§2 の assert（curve・フェーズ④。戦闘移動を主サンプルに curve ON vs OFF を比べる）。
function runAsserts(A) {
  const R = [];
  const add = (sec, name, pass, detail) => R.push({ sec, name, pass: !!pass, detail });
  const c = A.on.consts, oc = A.on.combat, fc = A.off.combat;
  // §0 装置
  add('0a', 'combat（＋explore）サンプルが取れている',
    (oc.span > 0 && (!A.on.exploreHero || A.on.exploreHero.span > 0)),
    `combat.span=${oc.span} exploreHero.span=${A.on.exploreHero ? A.on.exploreHero.span : '-'}`);
  add('0b', 'const eased / *_POST_MS / postSlideMs を実ファイルから拾えている',
    (!!c.easedExpr && c.heroPostBase != null && c.movePostBase != null && c.curveOnPostMs != null && c.easedUsesCurveMode && c.easedHasSmootherstep),
    `eased=${c.easedExpr ? '拾えた' : 'MISSING'} usesCurveMode=${c.easedUsesCurveMode} smootherstep=${c.easedHasSmootherstep} heroPost=${c.heroPostBase} movePost=${c.movePostBase} curveOnPost=${c.curveOnPostMs}`);
  // §1 ④の効き（ON＝既定）
  add('1a', 'boundary_jerk ON < OFF（曲線がやわらかい）',
    (oc.jerk < fc.jerk), `jerk ON=${oc.jerk.toFixed(5)} OFF=${fc.jerk.toFixed(5)}`);
  add('1b-const', 'const: curve ON の *_POST_MS = 80（< 基準 120）',
    (c.curveOnPostMs === 80 && c.heroPostBase != null && c.curveOnPostMs < c.heroPostBase && c.curveOnPostMs < c.movePostBase),
    `curveOnPostMs=${c.curveOnPostMs} base=${c.heroPostBase}/${c.movePostBase}`);
  add('1b-dwell', 'dwell_ms ON < OFF（間が縮んだ）',
    (oc.dwell < fc.dwell), `dwell ON=${oc.dwell.toFixed(0)} OFF=${fc.dwell.toFixed(0)}`);
  add('1c', 'vmax ON ≤ OFF × 1.05（速くなっていない）',
    (oc.vmax <= fc.vmax * 1.05), `vmax ON=${oc.vmax.toFixed(4)} OFF=${fc.vmax.toFixed(4)} (OFF×1.05=${(fc.vmax * 1.05).toFixed(4)})`);
  // §2 恒等（非退行）
  add('2a', 'stop_valleys ON ≒ OFF（谷の数はほぼ不変）',
    (Math.abs(oc.valleys - fc.valleys) <= 1), `valleys ON=${oc.valleys} OFF=${fc.valleys}`);
  add('2b', 'span / right_angle_turns ON = OFF（経路不変）',
    (Math.abs(oc.span - fc.span) <= 2 && oc.turns === fc.turns),
    `span ON=${oc.span} OFF=${fc.span} turns ON=${oc.turns} OFF=${fc.turns}`);
  return R;
}

// §g0/§g1/§g2 の assert（glide・フェーズ①。固定直線レーンで glide ON vs OFF を比べる）。
function runGlideAsserts(A) {
  const R = [];
  const add = (sec, name, pass, detail) => R.push({ sec, name, pass: !!pass, detail });
  const on = A.on, off = A.off, c = A.consts;
  const oc = on.combat, fc = off.combat;
  // §g0 装置
  add('g0a', 'glide combat サンプルが取れている（両腕とも span>0・同一ピン留めレーン）',
    (oc.span > 0 && fc.span > 0 && Math.abs(oc.span - fc.span) <= 2 && oc.turns === fc.turns),
    `on.span=${oc.span} off.span=${fc.span} on.turns=${oc.turns} off.turns=${fc.turns}`);
  add('g0b', 'glidewalkMode / GLIDE_CRUISE_PXMS / glide 分岐が実ファイルに在る',
    (c.hasGlidewalkMode && c.glideCruise != null && c.hasGlideBranch),
    `glidewalkMode=${c.hasGlidewalkMode} GLIDE_CRUISE_PXMS=${c.glideCruise} glideBranch=${c.hasGlideBranch}`);
  // §g1 ①の効き（glide ON＝既定）
  add('g1a', 'stop_valleys glide ON ≤ 1（OFF＝直線の谷が並ぶ）',
    (oc.valleys <= 1 && fc.valleys >= 2), `valleys ON=${oc.valleys} OFF=${fc.valleys}`);
  add('g1b', 'combat.turn_ms glide ON < OFF（途中の間と速さの脈動が消えて縮む）',
    (oc.turnMs > 0 && fc.turnMs > 0 && oc.turnMs < fc.turnMs), `turn_ms ON=${oc.turnMs} OFF=${fc.turnMs}`);
  add('g1c', 'vmax glide ON ≤ OFF × 1.1（巡航が現行ピークを超えない＝速くなっていない）',
    (oc.vmax <= fc.vmax * 1.1), `vmax ON=${oc.vmax.toFixed(4)} OFF=${fc.vmax.toFixed(4)} (OFF×1.1=${(fc.vmax * 1.1).toFixed(4)})`);
  // §g2 恒等（非退行）
  const movesEq = !!(on.moves && off.moves && on.moves.length > 0 && JSON.stringify(on.moves) === JSON.stringify(off.moves));
  add('g2a', '記録 moves（from/to/dur・tile 正規化）が glide ON=OFF（__simulResolving を触っていない）',
    movesEq, `on=${on.moves ? on.moves.length : '-'}件 off=${off.moves ? off.moves.length : '-'}件 equal=${movesEq}`);
  add('g2b', 'span / right_angle_turns が glide ON=OFF（着地タイル列＝論理が不変）',
    (Math.abs(oc.span - fc.span) <= 2 && oc.turns === fc.turns),
    `span ON=${oc.span} OFF=${fc.span} turns ON=${oc.turns} OFF=${fc.turns}`);
  const e1 = on.exploreStep, e0 = off.exploreStep;
  const escOk = !!(e1 && e0 && Math.abs(e1.dwell - e0.dwell) <= 25 && Math.abs(e1.valleys - e0.valleys) <= 1);
  add('g2c', '探索 steps:1 の dwell/valleys が glide ON=OFF（①が探索へ漏れていない＝§2-3）',
    escOk, `dwell ON=${e1 ? e1.dwell.toFixed(0) : '-'} OFF=${e0 ? e0.dwell.toFixed(0) : '-'} valleys ON=${e1 ? e1.valleys : '-'} OFF=${e0 ? e0.valleys : '-'}`);
  return R;
}

// §p0/§p1/§p2/§p3 の assert（pace・フェーズ②。固定直線レーンで pace ON（既定）vs OFF（?pace=0）を比べる）。
const PACE_VMAX_LIMIT = 0.47;       // 現行 OFF ピーク（glide OFF の smootherstep の山）× 1.0（判断点1あ）
const PACE_JUMP_LIMIT = 16;         // 1 フレームの跳び（probe_enc_glide と同じ上限）
const PACE_TURN_BAND = [1450, 1950];  // 判断点1あ（巡航 0.44・ランプ 2 倍）の 6 マス turn_ms のおおよその帯
function waitSum(w) { return w ? (w.turn + w.round + w.swing + w.defeat + w.crit + w.init + w.dice + w.dmg + w.eDice + w.eDmg) : NaN; }
function runPaceAsserts(A) {
  const R = [];
  const add = (sec, name, pass, detail) => R.push({ sec, name, pass: !!pass, detail });
  const on = A.on, off = A.off, c = A.consts;
  const oc = on.combat, fc = off.combat;
  // §p0 装置
  add('p0a', 'pace combat サンプルが取れている（両腕 span>0・同一ピン留めレーン・turns 一致）',
    (oc.span > 0 && fc.span > 0 && Math.abs(oc.span - fc.span) <= 2 && oc.turns === fc.turns),
    `on.span=${oc.span} off.span=${fc.span} on.turns=${oc.turns} off.turns=${fc.turns}`);
  add('p0b', 'paceMode / PACE_FACTOR / glideCruisePxMs（ON=GLIDE_CRUISE_PXMS_PACE）が実ファイルに在る',
    (c.hasPaceMode && c.paceFactor != null && c.glideCruisePace != null && c.hasGlideCruiseFn && c.usesGlideCruiseFn &&
     on.waits && !on.waits.err && off.waits && !off.waits.err && on.waits.mode === 'on' && off.waits.mode === 'off'),
    `paceMode=${c.hasPaceMode} PACE_FACTOR=${c.paceFactor} GLIDE_CRUISE_PXMS_PACE=${c.glideCruisePace} fn=${c.hasGlideCruiseFn} useInSlide=${c.usesGlideCruiseFn} paceMs呼び=${c.nPaceCalls} mode ON/OFF=${on.waits && on.waits.mode}/${off.waits && off.waits.mode} cruise ON/OFF=${on.waits && on.waits.cruise}/${off.waits && off.waits.cruise}`);
  // §p1 ②の効き（pace ON＝既定）
  add('p1a', `6 マス turn_ms pace ON < OFF かつ ON が目標帯 ${PACE_TURN_BAND[0]}〜${PACE_TURN_BAND[1]}ms`,
    (oc.turnMs > 0 && fc.turnMs > 0 && oc.turnMs < fc.turnMs && oc.turnMs >= PACE_TURN_BAND[0] && oc.turnMs <= PACE_TURN_BAND[1]),
    `turn_ms ON=${oc.turnMs} OFF=${fc.turnMs}`);
  const sOn = waitSum(on.waits), sOff = waitSum(off.waits);
  add('p1b', '攻撃手番の待ちの合計 pace ON < OFF（paceMs の実読み・PACE_FACTOR < 1）',
    (c.paceFactor != null && c.paceFactor < 1 && sOn < sOff && on.waits.swing < off.waits.swing && on.waits.turn < off.waits.turn),
    `PACE_FACTOR=${c.paceFactor} 合計 ON=${sOn} OFF=${sOff} (斬撃 ${on.waits && on.waits.swing}/${off.waits && off.waits.swing}・手番切替 ${on.waits && on.waits.turn}/${off.waits && off.waits.turn}・ダイス ${on.waits && on.waits.dice}/${off.waits && off.waits.dice}・ダメージ ${on.waits && on.waits.dmg}/${off.waits && off.waits.dmg})`);
  // §p2 早送りに見えない（上限）
  add('p2a', `ピーク速さ（窓 400ms）pace ON ≤ ${PACE_VMAX_LIMIT}（現行ピーク×1.0＝どの瞬間も今までより速くない）`,
    (oc.vmaxWin > 0 && oc.vmaxWin <= PACE_VMAX_LIMIT),
    `vmax400 ON=${oc.vmaxWin.toFixed(4)} OFF=${fc.vmaxWin.toFixed(4)} （参考 p95 vmax ON=${oc.vmax.toFixed(4)} OFF=${fc.vmax.toFixed(4)}）`);
  add('p2b', `最大 1 フレームの跳び pace ON < ${PACE_JUMP_LIMIT}px（ワープ・コマ飛びが無い）`,
    (oc.maxJump > 0 && oc.maxJump < PACE_JUMP_LIMIT), `maxJump ON=${oc.maxJump.toFixed(2)}px OFF=${fc.maxJump.toFixed(2)}px`);
  const w = on.waits || {};
  add('p2c', 'ダイス／ダメージの待ちが床（ダイス 300ms・ダメージ 200ms）を割らない',
    (c.nFloorDice > 0 && c.nFloorDmg > 0 && w.dice >= 300 && w.eDice >= 300 && w.dmg >= 200 && w.eDmg >= 200),
    `床の式 ダイス=${c.nFloorDice}か所 ダメージ=${c.nFloorDmg}か所 / ON ダイス=${w.dice}・${w.eDice} ダメージ=${w.dmg}・${w.eDmg}`);
  // §p3 恒等（非退行）
  const movesEq = !!(on.moves && off.moves && on.moves.length > 0 && JSON.stringify(on.moves) === JSON.stringify(off.moves));
  add('p3a', '記録 moves（from/to/dur・tile 正規化）が pace ON=OFF（__simulResolving を触っていない）',
    movesEq, `on=${on.moves ? on.moves.length : '-'}件 off=${off.moves ? off.moves.length : '-'}件 equal=${movesEq}`);
  add('p3b', 'span / right_angle_turns が pace ON=OFF（着地タイル列＝論理が不変）',
    (Math.abs(oc.span - fc.span) <= 2 && oc.turns === fc.turns),
    `span ON=${oc.span} OFF=${fc.span} turns ON=${oc.turns} OFF=${fc.turns}`);
  return R;
}

function printAsserts(R) {
  for (const r of R) console.log(`    ${r.pass ? '🟢' : '🔴'} §${r.sec} ${r.name} :: ${r.detail}`);
}

// ── canvas 描画（ブラウザ内）→ PNG スクショ ──
async function plot(browser, data) {
  const page = await browser.newPage();
  await page.setViewport({ width: 960, height: 1040, deviceScaleFactor: 1 });
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#15110c}</style></head><body><canvas id="c" width="960" height="1040"></canvas></body></html>');
  await page.evaluate((d) => {
    const cv = document.getElementById('c'), g = cv.getContext('2d');
    g.fillStyle = '#15110c'; g.fillRect(0, 0, cv.width, cv.height);
    g.font = '16px sans-serif';
    function panelFrame(x, y, w, h, title) {
      g.strokeStyle = '#6b5a3e'; g.lineWidth = 1; g.strokeRect(x, y, w, h);
      g.fillStyle = '#e8dcc0'; g.font = 'bold 16px sans-serif'; g.fillText(title, x + 8, y - 8);
    }
    function speedPanel(x, y, w, h, title, sp, vmax, color, note) {
      panelFrame(x, y, w, h, title);
      const tmax = sp.length ? sp[sp.length - 1].t : 1;
      g.strokeStyle = '#3a3324'; g.beginPath(); g.moveTo(x, y + h - 20); g.lineTo(x + w, y + h - 20); g.stroke();
      g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath();
      sp.forEach((s, i) => {
        const px = x + (s.t / tmax) * w;
        const py = y + h - 20 - (s.v / (vmax || 1)) * (h - 36);
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      });
      g.stroke();
      g.fillStyle = '#b9ab88'; g.font = '12px sans-serif';
      g.fillText('速さ(px/ms) 縦=0〜' + vmax.toFixed(2) + ' / 横=0〜' + Math.round(tmax) + 'ms', x + 8, y + 16);
      g.fillStyle = '#e8dcc0'; g.fillText(note, x + 8, y + h - 4);
    }
    function trajPanel(x, y, w, h, title, series) {
      panelFrame(x, y, w, h, title);
      let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
      series.forEach(s => s.pts.forEach(p => { if (p[0] == null) return; minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }));
      const sx = (maxx - minx) || 1, sy = (maxy - miny) || 1;
      const sc = Math.min((w - 40) / sx, (h - 40) / sy);
      const ox = x + 20 - minx * sc, oy = y + 20 - miny * sc;
      series.forEach(s => {
        g.strokeStyle = s.color; g.lineWidth = 2; g.beginPath();
        let started = false;
        s.pts.forEach(p => { if (p[0] == null) return; const px = ox + p[0] * sc, py = oy + p[1] * sc; if (!started) { g.moveTo(px, py); started = true; } else g.lineTo(px, py); });
        g.stroke();
        const first = s.pts.find(p => p[0] != null), last = [...s.pts].reverse().find(p => p[0] != null);
        if (first) { g.fillStyle = s.color; g.beginPath(); g.arc(ox + first[0] * sc, oy + first[1] * sc, 4, 0, 7); g.fill(); }
        if (last) { g.fillStyle = '#fff'; g.beginPath(); g.arc(ox + last[0] * sc, oy + last[1] * sc, 3, 0, 7); g.fill(); }
      });
      g.fillStyle = '#b9ab88'; g.font = '12px sans-serif';
      let ly = y + 16;
      series.forEach(s => { g.fillStyle = s.color; g.fillText('■ ' + s.label, x + 8, ly); ly += 16; });
    }
    g.fillStyle = '#f2e9d0'; g.font = 'bold 20px sans-serif';
    g.fillText('ダンジョンファイターズ — 動きの「角ばり」計測 (2026-12-22・素の速度)', 24, 30);

    speedPanel(40, 70, 880, 170, '① 探索フェーズ 主人公のワールド速さ（谷=1マスごとの止まり・?glidewalk=0）', d.explore.hero.sp, d.explore.hero.vmax, '#79c0ff',
      '止まりの谷=' + d.explore.hero.valleys + '回 / 直角ターン=' + d.explore.hero.turns + '回');
    speedPanel(40, 270, 880, 150, '② 探索フェーズ 仲間のワールド速さ', d.explore.ally.sp, d.explore.ally.vmax, '#7ee787',
      '止まりの谷=' + d.explore.ally.valleys + '回 / 直角ターン=' + d.explore.ally.turns + '回');
    if (d.combatOff) {
      speedPanel(40, 450, 880, 160, '③ 戦闘移動 glide OFF（?glidewalk=0）— 6タイル直線（谷＝タイル境界ごとに速さ0へ）', d.combatOff.sp, d.combatOff.vmax, '#ffa657',
        '止まりの谷=' + d.combatOff.valleys + '回 / turn_ms=' + d.combatOff.turnMs + 'ms');
    }
    if (d.combatOn) {
      speedPanel(40, 640, 880, 160, '④ 戦闘移動 glide ON（既定・フェーズ①）— 同じ直線を巡航で連結（谷が消える）', d.combatOn.sp, d.combatOn.vmax, '#ffd479',
        '止まりの谷=' + d.combatOn.valleys + '回 / turn_ms=' + d.combatOn.turnMs + 'ms');
    }
    trajPanel(40, 830, 880, 180, '⑤ 探索の軌跡（直角に折れる＝4方向パスの角）', [
      { label: '主人公', color: '#79c0ff', pts: d.explore.heroPts },
      { label: '仲間', color: '#7ee787', pts: d.explore.allyPts },
    ]);
  }, data);
  const buf = await page.screenshot({ type: 'png' });
  await page.close();
  return buf;
}

// ══════════════════════════════════════════════════════════════════════════════════════
// [2026-12-24 見た目の位置の 1 回目（設計書 dev-meetings/2026-12-23_realtime-explore-formation.md §6・§8）] --visexplore 腕
//   ?visexplore（既定 ON = 画面に映す位置を別に持つ）と ?visexplore=0（今の描き方）を、同じ乱数・同じ L 字の道で比べる。
//   (v0) 標本が取れた・visExploreMode が ON/OFF を返す・見た目の口 (__exploreVisualPos) がある
//   (e3a) 論理の記録（判定のときの主人公のマス・仲間の着地・各マスの終わり）が ON=OFF
//   (e3b) 出来事の順・回数・乱数・HP（判定パネル・罠の当たり）が ON=OFF
//   (e3c) sleepMs / waitSkillCheckIdle / 仲間・敵の手番の呼び出し回数が ON=OFF
//   (v2a) 見た目の最大 1 フレームの跳び ON < 16px（4 人とも）(v2b) 主人公の見た目の速さ p95 ON ≤ OFF × 1.2
//   (v2c) 見た目と本当の位置の差 ON ≤ 1.5 マス
//   起動レシピと記録係は B の版（duet/20261223-130240 の measure_smooth_motion.js の探索 glide 腕）から持ってきた。
//   負のコントロール: --negative visleak（差し替えのあと論理の位置へ戻さない）= e3a が赤になること。
// ══════════════════════════════════════════════════════════════════════════════════════
const EXPLORE_TICK_MS = 30;          // heroAI（moveEnemies の setInterval 30ms）の 1 tick
const VIS_JUMP_LIMIT = 16, VIS_GAP_LIMIT = 144;
const VIS_MUT = {
  // visleak: 描画・カメラの差し替えのあと、論理の位置へ戻さない = 見た目が論理へ漏れる → (e3a) が赤。
  visleak: [['if (!u) { playerX = x; playerY = y; } else { u.x = x; u.y = y; }', 'if (false) {}']],
};
const EXPLORE_SETUP = function (want) {
  const T = TILE_SIZE;
  try { window.heroAI = function () {}; window.moveEnemies = function () {}; window.tickIdleChatter = function () {}; } catch (e) {}
  // ⚠ setInterval(moveEnemies, 30) や 400ms の見回り tick は起動時の関数を握っている = window の差し替えでは止まらない。
  //   この測定ページでは一度すべて止める（測るのは heroSlideOneTileExplore の 1 本の流れだけ・ON/OFF とも同じ条件）。
  if (!window.__exploreTimersCleared) {
    const top = setTimeout(function () {}, 0);
    for (let id = 1; id <= top + 50; id++) { clearTimeout(id); clearInterval(id); }
    window.__exploreTimersCleared = true;
  }
  if (typeof enemies !== 'undefined') for (const e of enemies) { if (e) { e.x = -99999; e.y = -99999; } }   // 敵は盤外（敵の手番を空に）
  const al = allies.filter(function (a) { return a && a.alive; });
  const best = MAPDEF.rooms.reduce(function (b, r) { const a = (r.rect[2] - r.rect[0] + 1) * (r.rect[3] - r.rect[1] + 1); return (!b || a > b.a) ? { a: a, r: r } : b; }, null);
  const rc = best.r.rect;
  const free = function (tx, ty) { return !isTileWall(tx, ty); };
  const nTail = al.length;
  let start = null;
  for (let ty = rc[0]; ty <= rc[2] && !start; ty++) {
    for (let tx = rc[1] + nTail; tx <= rc[3]; tx++) {
      let ok = true;
      for (let k = 1; k <= nTail && ok; k++) if (!free(tx - k, ty)) ok = false;      // 仲間の列（左）
      if (want === 'one') { if (!free(tx + 1, ty)) ok = false; }                     // [2 回目] 1 マスだけ
      else {
        for (let k = 0; k <= 6 && ok; k++) if (!free(tx + k, ty)) ok = false;         // 右の腕
        for (let k = 0; k <= 4 && ok; k++) if (!free(tx + 6, ty + k)) ok = false;      // 下の腕
      }
      if (ok) { start = { tx: tx, ty: ty }; break; }
    }
  }
  if (!start) return { err: '道の置き場が無い (' + want + ')' };
  const goal = (want === 'one') ? { tx: start.tx + 1, ty: start.ty } : { tx: start.tx + 6, ty: start.ty + 4 };
  const path = aStar(start.tx, start.ty, goal.tx, goal.ty, null);
  if (!path || !path.length) return { err: 'aStar 失敗' };
  try { heroSliding = false; encounterActive = false; heroTurnPause = 0; if (heroPath) heroPath.length = 0; } catch (e) {}
  playerX = start.tx * T + SNAP_X_OFFSET; playerY = start.ty * T + SNAP_Y_OFFSET;
  for (let i = 0; i < al.length; i++) { const a = al[i]; a.x = (start.tx - 1 - i) * T + T / 2 - a.def.displaySize / 2; a.y = start.ty * T + T / 2 - a.def.displaySize / 2; a.slideTargetTile = null; }
  return { start: start, path: path, n: al.length };
};
// ブート直後のノード入場の選択・判定パネルを閉じ、探索が静まるまで待つ。
async function settleExplore(page) {
  let quiet = 0, last = null;
  for (let i = 0; i < 80 && quiet < 3; i++) {
    last = await page.evaluate(() => {
      try {
        const d = document.getElementById('choiceDialog');
        const open = !!(d && d.classList.contains('show'));
        if (open) { const b = d.querySelector('.choiceButtons button'); if (b) b.click(); }
        else if (skillCheckActive || dialogPaused || narrationHold) document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        return { open, sca: !!skillCheckActive, dp: !!dialogPaused, nh: !!narrationHold, enc: !!(encounterActive || encounterRunning) };
      } catch (e) { return { err: String(e) }; }
    });
    quiet = (last && !last.open && !last.sca && !last.dp && !last.nh && !last.enc) ? quiet + 1 : 0;
    await sleep(250);
  }
  if (quiet < 3) throw new Error('探索が静まらない: ' + JSON.stringify(last));
}
// 見た目の位置を 1 本測る（L 字 10 マス・素の速度）。1 フレームごとに見た目と論理の位置を控える。
async function sampleVisWalk(page) {
  return page.evaluate(async (setupSrc, tickMs) => {
    // eslint-disable-next-line no-eval
    const st = eval('(' + setupSrc + ')')('L');
    if (st.err) return st;
    window.runTrapDisarmCheck = () => {}; window.checkTrapTrigger = () => {}; window.runRoomSearchCheck = () => {};
    const vis = () => {
      try { if (typeof window.__exploreVisualPos === 'function') return window.__exploreVisualPos(); } catch (e) {}
      const al = allies.filter(a => a && a.alive);
      return { px: playerX, py: playerY, ax: al.map(a => a.x), ay: al.map(a => a.y) };
    };
    // 道具が隊を道の始まりへ置き直した分 (論理だけが一瞬で動く) を、見た目が追いつくまで待ってから測る (最大 3 秒)。
    for (let k = 0; k < 100; k++) {
      const v = vis(); const al = allies.filter(a => a && a.alive);
      let g = Math.hypot(v.px - playerX, v.py - playerY);
      for (let u = 0; u < al.length; u++) g = Math.max(g, Math.hypot(v.ax[u] - al[u].x, v.ay[u] - al[u].y));
      if (g < 0.5) break;
      await new Promise(r => setTimeout(r, 30));
    }
    const out = [];
    const t0 = performance.now();
    let running = true;
    function tick(now) {
      try {
        const v = vis(); const al = allies.filter(a => a && a.alive);
        let cu = null; try { if (typeof window.__followVisState === 'function') cu = window.__followVisState().catchup; } catch (e) {}
        out.push({ t: now - t0, px: v.px, py: v.py, ax: v.ax.slice(), ay: v.ay.slice(), lpx: playerX, lpy: playerY, lax: al.map(a => a.x), lay: al.map(a => a.y), cu });
      } catch (e) {}
      if (running) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    await new Promise(r => setTimeout(r, 120));
    let oldTile = { tx: st.start.tx, ty: st.start.ty };
    for (let i = 0; i < st.path.length; i++) {
      const wp = st.path[i];
      try { heroPath = st.path.slice(i); } catch (e) {}
      const stuck = await Promise.race([
        heroSlideOneTileExplore(wp, oldTile).then(() => null, () => null),
        new Promise(r => setTimeout(() => r({ step: i, heroSliding, skillCheckActive, exploreAllyTurnRunning }), 12000))]);
      if (stuck) { running = false; return { err: '1 マスが 12 秒で終わらない: ' + JSON.stringify(stuck) }; }
      oldTile = { tx: wp.tx, ty: wp.ty };
      let pt = 0; try { pt = heroTurnPause | 0; heroTurnPause = 0; } catch (e) {}
      await new Promise(r => setTimeout(r, pt * tickMs + tickMs / 2));
    }
    await new Promise(r => setTimeout(r, 900));
    running = false;
    return { samples: out, pathLen: st.path.length, n: st.n };
  }, EXPLORE_SETUP.toString(), EXPLORE_TICK_MS);
}
// 同じ乱数・同じ道のりで、論理の記録を取る（ON/OFF で比べる・§e3）。4 マス目で判定パネル（300ms）・7 マス目で罠の当たり（HP 減）。
async function sampleExploreLogic(page) {
  return page.evaluate(async (setupSrc, tickMs) => {
    // eslint-disable-next-line no-eval
    const st = eval('(' + setupSrc + ')')('L');
    if (st.err) return st;
    const T = TILE_SIZE;
    let seed = 0x2F6E2B1 | 0;
    const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let draws = 0;
    const realRandom = Math.random;
    Math.random = function () { draws++; return rnd(); };
    const log = []; let step = -1;
    const ptile = () => [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
    const atiles = () => allies.filter(a => a && a.alive).map(a => [Math.floor((a.x + a.def.displaySize / 2) / T), Math.floor((a.y + a.def.displaySize / 2) / T)]);
    const ppx = () => [Math.round(playerX * 100) / 100, Math.round(playerY * 100) / 100];
    window.runRoomSearchCheck = () => {
      log.push(['search', step, ptile(), ppx()]);
      if (step === 3) {
        const roll = 1 + Math.floor(Math.random() * 20);
        log.push(['panel-open', step, roll]);
        skillCheckActive = true;
        setTimeout(() => { log.push(['panel-close', step]); skillCheckActive = false; }, 300);
      }
    };
    window.runTrapDisarmCheck = () => { log.push(['disarm', step, ptile()]); };
    let trapCalls = 0;
    window.checkTrapTrigger = () => {
      trapCalls++;
      log.push(['trap', step, ptile(), atiles()]);
      if (step === 6 && (trapCalls % 2) === 1) { const d = 1 + Math.floor(Math.random() * 6); hp = Math.max(1, hp - d); log.push(['trap-hit', step, d, hp]); }
    };
    const origAlly = window.exploreAllyTurn, origEnemy = window.exploreEnemyTurn;
    const origWait = window.waitSkillCheckIdle;
    const origSleep = window.sleepMs;
    const cnt = { sleep: 0, wait: 0, ally: 0, enemy: 0 };
    window.exploreAllyTurn = async function () { cnt.ally++; log.push(['ally-begin', step, ptile()]); const r = await origAlly.apply(this, arguments); log.push(['ally-end', step, atiles()]); return r; };
    window.exploreEnemyTurn = async function () { cnt.enemy++; log.push(['enemy', step]); return origEnemy.apply(this, arguments); };
    window.waitSkillCheckIdle = async function () { cnt.wait++; const r = await origWait.apply(this, arguments); log.push(['wait-end', step, !!skillCheckActive]); return r; };
    window.sleepMs = function () { cnt.sleep++; return origSleep.apply(this, arguments); };
    let oldTile = { tx: st.start.tx, ty: st.start.ty };
    const hp0 = hp;
    try {
      for (let i = 0; i < st.path.length; i++) {
        const wp = st.path[i];
        step = i;
        try { heroPath = st.path.slice(i); } catch (e) {}
        const stuck = await Promise.race([
          heroSlideOneTileExplore(wp, oldTile).then(() => null, (e) => { log.push(['throw', step, String(e && e.message)]); return null; }),
          new Promise(r => setTimeout(() => r({ step: i, heroSliding, skillCheckActive, dialogPaused, narrationHold, encounterActive, exploreAllyTurnRunning }), 12000))]);
        if (stuck) return { err: '1 マスが 12 秒で終わらない: ' + JSON.stringify(stuck) };
        oldTile = { tx: wp.tx, ty: wp.ty };
        log.push(['end', step, ptile(), ppx(), atiles(), hp, draws]);
        let pt = 0; try { pt = heroTurnPause | 0; heroTurnPause = 0; } catch (e) {}
        await new Promise(r => setTimeout(r, pt * tickMs + tickMs / 2));
      }
      await new Promise(r => setTimeout(r, 900));
    } finally {
      Math.random = realRandom;
      window.exploreAllyTurn = origAlly; window.exploreEnemyTurn = origEnemy; window.waitSkillCheckIdle = origWait; window.sleepMs = origSleep;
      hp = hp0;
    }
    return { log, cnt, draws, pathLen: st.path.length };
  }, EXPLORE_SETUP.toString(), EXPLORE_TICK_MS);
}
function visWalkStats(w) {
  const S = w.samples;
  let maxJump = 0, gapMax = 0, gapOver = 0;
  const sp = [];
  for (let i = 1; i < S.length; i++) {
    const a = S[i - 1], b = S[i], dt = b.t - a.t;
    const ds = [Math.hypot(b.px - a.px, b.py - a.py)];
    for (let u = 0; u < b.ax.length; u++) if (a.ax[u] != null) ds.push(Math.hypot(b.ax[u] - a.ax[u], b.ay[u] - a.ay[u]));
    maxJump = Math.max(maxJump, ...ds);
    if (dt > 0) sp.push(ds[0] / dt);
  }
  const gapBy = [];   // [2 回目] 人ごとの差の最大 (0 = 主人公・1〜 = 仲間)
  // [2026-12-25 3 回目 案か] 遅れて動き出した仲間の「追いつき中」(?followvis の catchup の印) のコマは、
  //   差を別に数える (catchGapMax・catchFrames)。1.5 マスの判定 (gapOver) は追いつき中を除いた「追いついたあと」だけ。
  let catchGapMax = 0, catchFrames = 0;
  for (const s of S) {
    const gs = [Math.hypot(s.px - s.lpx, s.py - s.lpy)];
    let anyCatch = false;
    for (let u = 0; u < s.ax.length; u++) {
      const g = Math.hypot(s.ax[u] - s.lax[u], s.ay[u] - s.lay[u]);
      if (s.cu && s.cu[u] === 1) { anyCatch = true; catchGapMax = Math.max(catchGapMax, g); gs.push(0); continue; }
      gs.push(g);
    }
    if (anyCatch) catchFrames++;
    gs.forEach((g, k) => { gapBy[k] = Math.max(gapBy[k] || 0, +g.toFixed(1)); });
    const g = Math.max(...gs);
    gapMax = Math.max(gapMax, g); if (g > VIS_GAP_LIMIT) gapOver++;
  }
  const spS = sp.slice().sort((x, y) => x - y);
  const p95 = spS.length ? spS[Math.floor(spS.length * 0.95)] : 0;
  const vmax = spS.length ? spS[spS.length - 1] : 0;
  return { n: S.length, maxJump: +maxJump.toFixed(2), gapMax: +gapMax.toFixed(1), gapOver, gapBy, catchGapMax: +catchGapMax.toFixed(1), catchFrames, p95: +p95.toFixed(4), vmax: +vmax.toFixed(4), pathLen: w.pathLen, nAllies: w.n };
}
// [2026-12-25 仲間ごとの追い方 3 回目] sw = 'followvis' のときは ?followvis=0 を OFF にし、mode も followVisMode() を読む
//   (見た目の位置は ON/OFF とも使う = 仲間の追い方だけを比べる)。
// opt（2026-12-30 クリック移動 3 回目で足した）: { qs: 開くときのクエリ（off より優先）, after: async (page) => 開いて静まったあとに 1 回する操作 }
async function measureVisArm(browser, off, sw, opt) {
  sw = sw || 'visexplore';
  opt = opt || {};
  const qs = (opt.qs != null) ? opt.qs : (off ? (sw + '=0') : '');
  const r = { off: !!off };
  const page = await boot(browser, qs);
  await sleep(800);
  await settleExplore(page);
  if (opt.after) r.after = await opt.after(page);
  try {
    r.mode = await page.evaluate((sw) => { try { const f = sw === 'followvis' ? (typeof followVisMode === 'function' ? followVisMode : null) : (typeof visExploreMode === 'function' ? visExploreMode : null); return f ? f() : null; } catch (e) { return null; } }, sw);
    r.seam = await page.evaluate(() => typeof window.__exploreVisualPos === 'function');
    const w = await sampleVisWalk(page);
    if (w.err) throw new Error('vis walk failed: ' + w.err);
    r.walk = visWalkStats(w);
  } finally { await page.close(); }
  const pageL = await boot(browser, qs);
  await sleep(800);
  await settleExplore(pageL);
  if (opt.after) r.afterL = await opt.after(pageL);
  try {
    const lg = await sampleExploreLogic(pageL);
    if (lg.err) throw new Error('explore logic failed: ' + lg.err);
    r.logic = lg;
  } finally { await pageL.close(); }
  return r;
}
function logicKey(lg, kinds) { return JSON.stringify((lg && lg.log || []).filter(e => !kinds || kinds.includes(e[0]))); }
function firstDiff(a, b, kinds) {
  const fa = (a.log || []).filter(e => !kinds || kinds.includes(e[0])), fb = (b.log || []).filter(e => !kinds || kinds.includes(e[0]));
  for (let i = 0; i < Math.max(fa.length, fb.length); i++) {
    if (JSON.stringify(fa[i]) !== JSON.stringify(fb[i])) return `不一致 #${i}: ON=${JSON.stringify(fa[i])} OFF=${JSON.stringify(fb[i])}`;
  }
  return '不一致（件数 ON=' + fa.length + ' OFF=' + fb.length + '）';
}
function runVisAsserts(on, off) {
  const R = [];
  const add = (sec, name, pass, detail) => R.push({ sec, name, pass: !!pass, detail });
  add('v0', '標本が取れた（L 字・仲間 3 人・ON/OFF とも）・visExploreMode ON/OFF・見た目の口がある',
    on.walk.n > 50 && off.walk.n > 50 && on.walk.pathLen >= 8 && on.walk.pathLen === off.walk.pathLen && on.walk.nAllies >= 3 && on.mode === 'on' && off.mode === 'off' && on.seam,
    `コマ ON/OFF=${on.walk.n}/${off.walk.n} 道=${on.walk.pathLen}/${off.walk.pathLen} 仲間=${on.walk.nAllies} mode=${on.mode}/${off.mode} seam=${on.seam}`);
  const lgOn = on.logic, lgOff = off.logic;
  const posKinds = ['search', 'disarm', 'trap', 'ally-begin', 'ally-end', 'end'];
  const aEq = logicKey(lgOn, posKinds) === logicKey(lgOff, posKinds);
  add('e3a', '★論理の記録（判定のときの主人公のマスと px・仲間の着地・各マスの終わり）が ON=OFF',
    aEq && lgOn.log.length > 0, aEq ? (`一致（${lgOn.log.filter(e => posKinds.includes(e[0])).length} 件）`) : firstDiff(lgOn, lgOff, posKinds));
  const bEq = logicKey(lgOn, null) === logicKey(lgOff, null) && lgOn.draws === lgOff.draws;
  add('e3b', '★出来事の順・回数・乱数・HP（判定パネル・罠の当たり）が ON=OFF',
    bEq && lgOn.log.some(e => e[0] === 'panel-close') && lgOn.log.some(e => e[0] === 'trap-hit'),
    bEq ? (`一致（全 ${lgOn.log.length} 件・乱数 ${lgOn.draws} 回）`) : firstDiff(lgOn, lgOff, null) + ` 乱数 ON=${lgOn.draws} OFF=${lgOff.draws}`);
  const cEq = JSON.stringify(lgOn.cnt) === JSON.stringify(lgOff.cnt);
  add('e3c', 'sleepMs / waitSkillCheckIdle / 仲間・敵の手番の呼び出し回数が ON=OFF', cEq, `ON=${JSON.stringify(lgOn.cnt)} OFF=${JSON.stringify(lgOff.cnt)}`);
  add('v2a', `見た目の最大 1 フレームの跳び ON < ${VIS_JUMP_LIMIT}px（4 人とも）`, on.walk.maxJump > 0 && on.walk.maxJump < VIS_JUMP_LIMIT,
    `ON=${on.walk.maxJump}px OFF=${off.walk.maxJump}px`);
  add('v2b', '主人公の見た目の速さ p95 ON ≤ OFF × 1.2（早送りに見えない）', on.walk.p95 <= off.walk.p95 * 1.2,
    `p95 ON=${on.walk.p95} OFF=${off.walk.p95} (×1.2=${(off.walk.p95 * 1.2).toFixed(4)}) / 最大 ON=${on.walk.vmax} OFF=${off.walk.vmax} px/ms`);
  add('v2c', `見た目と本当の位置の差 ON ≤ ${VIS_GAP_LIMIT}px（1.5 マス）`, on.walk.gapOver === 0,
    `最大 ON=${on.walk.gapMax}px（${(on.walk.gapMax / 96).toFixed(2)} マス）超えたコマ=${on.walk.gapOver} / OFF=${off.walk.gapMax}px`);
  return R;
}

// ══════════════════════════════════════════════════════════════════════════════════════
// [2026-12-24 止まらずに歩く 2 回目（設計書 §4-3・§6 の 2・§8）] --glideexplore 腕
//   ?glideexplore（既定 ON）と ?glideexplore=0（1 回目までの「1 マスごとに止まる」）を、同じ L 字・同じ乱数で比べる。
//   B の版（duet/20261223-130240）の探索 glide 腕を持ってきて、今の作り（見た目の位置 visExp が追う）に合わせた。
//   ⚠ B の (e1c)「4 人の動き出しがそろう」は判断 3・6 のあ（1 人ずつ遅れて動く）と逆なので持ってこない。
// ══════════════════════════════════════════════════════════════════════════════════════
const GLIDE_MUT = {
  // keepstop: 静かなマスでも見た目が着くまで待ってから休止を取る（重ねない）= 1 マスごとに止まり、(e1a) が赤。
  keepstop:    [['/*GLIDE_EXPLORE_OVERLAP*/', 'if (__g) await glideExpWaitHero(0.25);']],
  // confirmrace（§2-3 の罠）: 主人公の論理を先に着けず、滑り（slideAnim）を待たずに判定・仲間の確定と重ねる =
  //   判定と仲間の確定が滑り途中の主人公を読み、(e3a) が赤。
  confirmrace: [['playerX = toX; playerY = toY;   /*GLIDE_EXPLORE_SNAP*/', 'slideAnim((x, y) => { playerX = x; playerY = y; }, fromX, fromY, toX, toY, HERO_SLIDE_MS);']],
  // skipcheck（§2-4 の罠）: 出来事のマスでも静かなマスとして重ね、判定の待ちを飛ばす（判定中も歩く）=
  //   パネルが閉じる前に仲間が動き、(e3b) が赤。
  //   ⚠ 待ちは関数の中身で空にする（呼び出しの行の文字列は verify_corner_check の変異 noawait の錨と同じなので、
  //     ここに書くと向こうの「錨が他ドライバに出る」検査 (罠E) が止まる）。
  skipcheck:   [['function glideExpTileHasEvent(sig0) {\n      return !!(', 'function glideExpTileHasEvent(sig0) {\n      return false && !!('],
                ['while (skillCheckActive && !gameOver) await new Promise(r => setTimeout(r, 40));',
                 'while (skillCheckActive && !gameOver && !glideExploreEngaged()) await new Promise(r => setTimeout(r, 40));']],
  // callskip（①§12 と同根）: 待ちを値でなく呼び出しごと消す（静かなマスだけ）= 呼び出し回数がずれ、(e3c) が赤。
  callskip:    [['        await sleepMs(__g ? 0 : postSlideMs(HERO_POST_SLIDE_MS));', '        if (!__g) await sleepMs(postSlideMs(HERO_POST_SLIDE_MS));']],
};
const GLIDE_NEG_EXPECT = { keepstop: ['e1a'], confirmrace: ['e3a'], skipcheck: ['e3b'], callskip: ['e3c'] };
// 見た目の滑りを 1 本測る（want = 'L' 10 マス / 'one' 1 マス / 'event' = L の 4 マス目で判定パネル 300ms）。
async function sampleGlideWalk(page, want) {
  return page.evaluate(async (setupSrc, want, tickMs) => {
    // eslint-disable-next-line no-eval
    const st = eval('(' + setupSrc + ')')(want === 'one' ? 'one' : 'L');
    if (st.err) return st;
    let step = -1;
    const marks = [];
    const t0 = performance.now();
    window.runTrapDisarmCheck = () => {}; window.checkTrapTrigger = () => {};
    window.runRoomSearchCheck = () => {
      if (want === 'event' && step === 3) {
        skillCheckActive = true; marks.push(['open', performance.now() - t0]);
        setTimeout(() => { marks.push(['close', performance.now() - t0]); skillCheckActive = false; }, 300);
      }
    };
    const vis = () => {
      try { if (typeof window.__exploreVisualPos === 'function') return window.__exploreVisualPos(); } catch (e) {}
      const al = allies.filter(a => a && a.alive);
      return { px: playerX, py: playerY, ax: al.map(a => a.x), ay: al.map(a => a.y) };
    };
    for (let k = 0; k < 100; k++) {   // 道具が隊を置き直した分を、見た目が追いつくまで待つ (最大 3 秒)
      const v = vis(); const al = allies.filter(a => a && a.alive);
      let g = Math.hypot(v.px - playerX, v.py - playerY);
      for (let u = 0; u < al.length; u++) g = Math.max(g, Math.hypot(v.ax[u] - al[u].x, v.ay[u] - al[u].y));
      if (g < 0.5) break;
      await new Promise(r => setTimeout(r, 30));
    }
    const out = [];
    let running = true;
    function tick(now) {
      try {
        const v = vis(); const al = allies.filter(a => a && a.alive);
        let cu = null; try { if (typeof window.__followVisState === 'function') cu = window.__followVisState().catchup; } catch (e) {}
        out.push({ t: now - t0, px: v.px, py: v.py, ax: v.ax.slice(), ay: v.ay.slice(), lpx: playerX, lpy: playerY, lax: al.map(a => a.x), lay: al.map(a => a.y), cu });
      } catch (e) {}
      if (running) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    await new Promise(r => setTimeout(r, 120));
    let oldTile = { tx: st.start.tx, ty: st.start.ty };
    for (let i = 0; i < st.path.length; i++) {
      const wp = st.path[i];
      step = i;
      try { heroPath = st.path.slice(i); } catch (e) {}   // heroAI の道を本番どおりに持たせる
      const stuck = await Promise.race([
        heroSlideOneTileExplore(wp, oldTile).then(() => null, () => null),
        new Promise(r => setTimeout(() => r({ step: i, heroSliding, skillCheckActive, exploreAllyTurnRunning }), 12000))]);
      if (stuck) { running = false; return { err: '1 マスが 12 秒で終わらない: ' + JSON.stringify(stuck) }; }
      oldTile = { tx: wp.tx, ty: wp.ty };
      // heroAI の休止を再現: heroTurnPause tick 分を待ってから次の 1 マス（tick の位相は平均の半 tick）。
      let pt = 0; try { pt = heroTurnPause | 0; heroTurnPause = 0; } catch (e) {}
      await new Promise(r => setTimeout(r, pt * tickMs + tickMs / 2));
    }
    await new Promise(r => setTimeout(r, 900));
    running = false;
    return { samples: out, pathLen: st.path.length, n: st.n, marks };
  }, EXPLORE_SETUP.toString(), want, EXPLORE_TICK_MS);
}
function glideWalkStats(w) {
  const S = w.samples;
  const h = analyze(S, 'p');
  const vw = visWalkStats(w);
  let rawMax = 0;
  for (let i = 1; i < S.length; i++) { const dt = S[i].t - S[i - 1].t; if (dt > 0) rawMax = Math.max(rawMax, Math.hypot(S[i].px - S[i - 1].px, S[i].py - S[i - 1].py) / dt); }
  return { valleys: h.valleys, dips: dipCount(h.sp, h.vmax), turnMs: movingSpanMs(h.sp), dwell: dwellMs(h.sp, h.vmax), vmax: h.vmax, vmaxWin: h.vmaxWin,
    rawMax, span: h.span, maxJump: vw.maxJump, gapMax: vw.gapMax, gapOver: vw.gapOver, gapBy: vw.gapBy, catchGapMax: vw.catchGapMax, catchFrames: vw.catchFrames, pathLen: w.pathLen, n: w.n, frames: S.length };
}
// 2 経路目の谷: 平滑速さが vmax×0.3 を下回る区間の数（動いている範囲の中だけ）。
function dipCount(sp, vmax) {
  const th = vmax * 0.3;
  let first = -1, last = -1;
  for (let i = 0; i < sp.length; i++) if (sp[i].v > vmax * 0.6) { if (first < 0) first = i; last = i; }
  if (first < 0) return 0;
  let dips = 0, below = false;
  for (let i = first; i <= last; i++) {
    if (sp[i].v < th) { if (!below) { dips++; below = true; } } else below = false;
  }
  return dips;
}
// 出来事のマス: パネルが開いている間、仲間の論理は動かない。主人公の見た目はそのマスまで来て止まり（パネルが開いてから
//   EVSTOP_ARRIVE_MS 以内・行き過ぎない）、仲間が動き出すまで止まったまま。
//   ⚠ 論理は見た目より最大 1 マスと少し先なので、パネルが開いた瞬間の見た目はまだ手前（最大 ≈0.3 秒で着く）。
const EVSTOP_ARRIVE_MS = 400;
function eventStopStats(w) {
  const open = (w.marks.find(m => m[0] === 'open') || [])[1], close = (w.marks.find(m => m[0] === 'close') || [])[1];
  if (open == null || close == null) return { ok: false, why: 'パネルの印が無い' };
  const S = w.samples;
  const inPanel = S.filter(s => s.t >= open && s.t <= close);
  if (inPanel.length < 5) return { ok: false, why: 'パネル中のコマが少ない' };
  const a0 = inPanel[0];
  let allyMovedInPanel = 0;
  for (const s of inPanel) for (let u = 0; u < s.lax.length; u++) allyMovedInPanel = Math.max(allyMovedInPanel, Math.hypot(s.lax[u] - a0.lax[u], s.lay[u] - a0.lay[u]));
  const tx = a0.lpx, ty = a0.lpy;   // 出来事のマス（主人公の論理はもう着いている）
  const after = S.filter(s => s.t >= open);
  const arr = after.find(s => Math.hypot(s.px - tx, s.py - ty) < 0.5);
  if (!arr) return { ok: false, why: '主人公の見た目が出来事のマスに着かない' };
  const allyGo = after.find(s => s.lax.some((x, u) => Math.hypot(x - a0.lax[u], s.lay[u] - a0.lay[u]) > 0.5));
  const tEnd = allyGo ? allyGo.t : arr.t + 200;
  let heroMoveAfter = 0, distPrev = Infinity, overshoot = false;
  for (const s of after) {
    if (s.t > tEnd) break;
    const d = Math.hypot(s.px - tx, s.py - ty);
    if (d > distPrev + 0.5) overshoot = true;
    distPrev = d;
    if (s.t >= arr.t) heroMoveAfter = Math.max(heroMoveAfter, d);
  }
  const arriveMs = Math.round(arr.t - open);
  return { ok: allyMovedInPanel < 0.5 && arriveMs <= EVSTOP_ARRIVE_MS && heroMoveAfter < 0.5 && !overshoot,
    allyMovedInPanel: +allyMovedInPanel.toFixed(2), arriveMs, heroMoveAfter: +heroMoveAfter.toFixed(2), overshoot,
    allyGoAfterArriveMs: allyGo ? Math.round(allyGo.t - arr.t) : null, panelMs: Math.round(close - open) };
}
async function measureGlideArm(browser, off) {
  const qs = off ? 'glideexplore=0' : '';
  const r = { off: !!off };
  const page = await boot(browser, qs);
  await sleep(800);
  await settleExplore(page);
  try {
    r.mode = await page.evaluate(() => { try { return typeof glideExploreMode === 'function' ? glideExploreMode() : null; } catch (e) { return null; } });
    const L = await sampleGlideWalk(page, 'L');
    if (L.err) throw new Error('glide L failed: ' + L.err);
    r.L = glideWalkStats(L); r.Lsp = analyze(L.samples, 'p').sp;
    const one = await sampleGlideWalk(page, 'one');
    if (one.err) throw new Error('glide one failed: ' + one.err);
    r.one = glideWalkStats(one);
    const ev = await sampleGlideWalk(page, 'event');
    if (ev.err) throw new Error('glide event failed: ' + ev.err);
    r.ev = glideWalkStats(ev); r.evStop = eventStopStats(ev);
  } finally { await page.close(); }
  const pageL = await boot(browser, qs);
  await sleep(800);
  await settleExplore(pageL);
  try {
    const lg = await sampleExploreLogic(pageL);
    if (lg.err) throw new Error('explore logic failed: ' + lg.err);
    r.logic = lg;
  } finally { await pageL.close(); }
  return r;
}
function runGlideExpAsserts(on, off) {
  const R = [];
  const add = (sec, name, pass, detail) => R.push({ sec, name, pass: !!pass, detail });
  add('e0a', '標本が取れた（L 字 10 マス・1 マス・出来事入り・同じ道）・glideExploreMode ON/OFF',
    on.L.pathLen >= 8 && on.L.pathLen === off.L.pathLen && on.one.pathLen === 1 && on.L.n >= 3 && on.L.frames > 50 && on.mode === 'on' && off.mode === 'off',
    `道 ON/OFF=${on.L.pathLen}/${off.L.pathLen} 1マス=${on.one.pathLen} 仲間=${on.L.n} コマ=${on.L.frames}/${off.L.frames} mode=${on.mode}/${off.mode}`);
  add('e1a', '探索・主人公（見た目）の止まりの谷 ON ≤ 1（OFF ≥ 5）— 2 経路（谷の数 / vmax×0.3 を下回る区間の数）',
    on.L.valleys <= 1 && on.L.dips <= 1 && off.L.valleys >= 5 && off.L.dips >= 5,
    `谷 ON=${on.L.valleys} OFF=${off.L.valleys} / 0.3 割れ ON=${on.L.dips} OFF=${off.L.dips}`);
  add('e1b', '10 マスを歩く時間 turn_ms が ON < OFF', on.L.turnMs > 0 && off.L.turnMs > 0 && on.L.turnMs < off.L.turnMs,
    `turn_ms ON=${on.L.turnMs} OFF=${off.L.turnMs}ms / 止まりの長さの中央値 ON=${Math.round(on.L.dwell)} OFF=${Math.round(off.L.dwell)}ms`);
  add('e1d', `出来事のマス（判定パネル）: パネルの間は仲間が動かず、主人公の見た目はそのマスまで来て止まる（${EVSTOP_ARRIVE_MS}ms 以内・行き過ぎない・仲間が動くまで止まったまま）（ON）`,
    on.evStop.ok, JSON.stringify(on.evStop));
  const mjOn = Math.max(on.L.maxJump, on.one.maxJump, on.ev.maxJump), mjOff = Math.max(off.L.maxJump, off.one.maxJump, off.ev.maxJump);
  add('e2a', `最大 1 フレームの跳び ON < ${VIS_JUMP_LIMIT}px（4 人とも・見た目の位置）`, mjOn > 0 && mjOn < VIS_JUMP_LIMIT,
    `ON=${mjOn.toFixed(2)}px（L=${on.L.maxJump} 1マス=${on.one.maxJump} 出来事=${on.ev.maxJump}）OFF=${mjOff.toFixed(2)}px`);
  // ⚠ OFF は 1 マスごとに止まるので、全コマの p95 は止まりと加減速に引っぱられて小さく出る（OFF の最速そのものは 0.45）。
  //   「前の最速」との比較は、1 コマごとの速さの最大（見た目は作りで 0.45 が上限）で見る。p95 は今の探索の最速 0.47 以下も見る。
  add('e2b', '最速 ON ≤ OFF × 1.2（1 コマごとの速さの最大）・p95 ON ≤ 0.47（今の探索の最速・早送りに見えない）', on.L.rawMax <= off.L.rawMax * 1.2 && on.L.vmax <= 0.47,
    `vmax ON=${on.L.vmax.toFixed(4)} OFF=${off.L.vmax.toFixed(4)} (×1.2=${(off.L.vmax * 1.2).toFixed(4)}) 窓400ms ON=${on.L.vmaxWin.toFixed(4)} OFF=${off.L.vmaxWin.toFixed(4)} 1コマの最大 ON=${on.L.rawMax.toFixed(3)} OFF=${off.L.rawMax.toFixed(3)}`);
  const gOver = on.L.gapOver + on.one.gapOver + on.ev.gapOver, gMax = Math.max(on.L.gapMax, on.one.gapMax, on.ev.gapMax);
  const cMax = Math.max(on.L.catchGapMax || 0, on.one.catchGapMax || 0, on.ev.catchGapMax || 0), cFr = (on.L.catchFrames || 0) + (on.one.catchFrames || 0) + (on.ev.catchFrames || 0);
  add('e2c', `見た目と本当の位置の差 ON ≤ ${VIS_GAP_LIMIT}px（1.5 マス・遅れた仲間の追いつき中を除く）`, gOver === 0, `追いつき中 最大 ${cMax}px（${(cMax / 96).toFixed(2)} マス・${cFr} コマ）／追いついたあと 最大 ${gMax}px（${(gMax / 96).toFixed(2)} マス）超えたコマ=${gOver} 人ごと L=${JSON.stringify(on.L.gapBy)} 1マス=${JSON.stringify(on.one.gapBy)} 出来事=${JSON.stringify(on.ev.gapBy)}`);
  const lgOn = on.logic, lgOff = off.logic;
  const posKinds = ['search', 'disarm', 'trap', 'ally-begin', 'ally-end', 'end'];
  const aEq = logicKey(lgOn, posKinds) === logicKey(lgOff, posKinds);
  add('e3a', '★論理の記録（判定のときの主人公のマスと px・仲間の着地・各マスの終わり）が ON=OFF',
    aEq && lgOn.log.length > 0, aEq ? (`一致（${lgOn.log.filter(e => posKinds.includes(e[0])).length} 件）`) : firstDiff(lgOn, lgOff, posKinds));
  const bEq = logicKey(lgOn, null) === logicKey(lgOff, null) && lgOn.draws === lgOff.draws;
  add('e3b', '★出来事の順・回数・乱数・HP（判定パネル・罠の当たり・パネルが閉じる前に仲間が動かない）が ON=OFF',
    bEq && lgOn.log.some(e => e[0] === 'panel-close') && lgOn.log.some(e => e[0] === 'trap-hit'),
    bEq ? (`一致（全 ${lgOn.log.length} 件・乱数 ${lgOn.draws} 回）`) : firstDiff(lgOn, lgOff, null) + ` 乱数 ON=${lgOn.draws} OFF=${lgOff.draws}`);
  const cEq = JSON.stringify(lgOn.cnt) === JSON.stringify(lgOff.cnt);
  add('e3c', 'sleepMs / waitSkillCheckIdle / 仲間・敵の手番の呼び出し回数が ON=OFF（待ちの呼び出しを消していない）', cEq,
    `ON=${JSON.stringify(lgOn.cnt)} OFF=${JSON.stringify(lgOff.cnt)}`);
  return R;
}

(async () => {
  if (!fs.existsSync(OUTDIR)) fs.mkdirSync(OUTDIR, { recursive: true });
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  const srv = await startServer(PORT);
  const browser = await puppeteer.launch({ executablePath: browserPath, headless: !HEADFUL, args: ['--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });

  // ── --clickmove: クリック移動 1 回目（設計書 2026-12-26_click-to-move.md §3）。おまかせが変わっていないかを
  //    新しい版の既定・新しい版の ?clickmove=0・基準の版（--baseindex）の 3 つで、e3a〜c が全部一致するかで見る ──
  if (flag('clickmove')) {
    try {
      if (!BASE_INDEX || !fs.existsSync(BASE_INDEX)) throw new Error('--baseindex <基準の index.html> が要る');
      const srvB = await startServer(PORT + 1, BASE_INDEX);
      const arms = {};
      console.log('[measure] clickmove: 新しい版の既定（おまかせ）を測定…');
      arms.def = await measureVisArm(browser, false, 'clickmove');
      console.log('[measure] clickmove: 新しい版の ?clickmove=0 を測定…');
      arms.off = await measureVisArm(browser, true, 'clickmove');
      // [2026-12-30 クリック移動 3 回目] 4 本目: ?clickmove=1 で開き、おまかせボタンを本物のクリックで押しておまかせにした版
      //   （設計書 §4 の (14)「おまかせボタンで今の自動探索に替わり、§e3a〜c が main と一致」）
      console.log('[measure] clickmove: 新しい版の ?clickmove=1 → おまかせボタンでおまかせ を測定…');
      const pressOmakase = async (page) => {
        const b = await page.evaluate(() => { const el = document.getElementById('cmToggle'); if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2), CLICKMOVE_ON]; });
        if (!b) throw new Error('おまかせボタン (#cmToggle) が無い');
        await page.mouse.click(b[0], b[1]);
        await sleep(300);
        const after = await page.evaluate(() => ({ on: CLICKMOVE_ON, pref: localStorage.getItem('dragonfighters.clickMovePref') }));
        if (!(b[2] === true && after.on === false && after.pref === '0')) throw new Error('ボタンでおまかせにならない: ' + JSON.stringify({ before: b[2], after }));
        return { before: b[2], after };
      };
      arms.btn = await measureVisArm(browser, false, 'clickmove', { qs: 'clickmove=1', after: pressOmakase });
      console.log('[measure] clickmove: 基準の版（' + BASE_INDEX + '）を測定…');
      CUR_URL = 'http://localhost:' + (PORT + 1);
      arms.base = await measureVisArm(browser, false, 'clickmove');
      CUR_URL = null;
      srvB.close();
      const posKinds = ['search', 'disarm', 'trap', 'ally-begin', 'ally-end', 'end'];
      const R = [];
      const add = (sec, name, pass, detail) => R.push({ sec, name, pass: !!pass, detail });
      for (const [k, other] of [['clickmove=0', arms.off], ['ボタンでおまかせ', arms.btn], ['基準 ' + path.basename(BASE_INDEX), arms.base]]) {
        const a = arms.def.logic, b = other.logic;
        const aEq = logicKey(a, posKinds) === logicKey(b, posKinds);
        add('e3a', `★論理の記録（判定のときの主人公のマスと px・仲間の着地・各マスの終わり）が 既定=${k}`, aEq && a.log.length > 0,
          aEq ? (`一致（${a.log.filter(e => posKinds.includes(e[0])).length} 件）`) : firstDiff(a, b, posKinds));
        const bEq = logicKey(a, null) === logicKey(b, null) && a.draws === b.draws;
        add('e3b', `★出来事の順・回数・乱数・HP が 既定=${k}`, bEq && a.log.some(e => e[0] === 'panel-close') && a.log.some(e => e[0] === 'trap-hit'),
          bEq ? (`一致（全 ${a.log.length} 件・乱数 ${a.draws} 回）`) : firstDiff(a, b, null) + ` 乱数 既定=${a.draws} 相手=${b.draws}`);
        const cEq = JSON.stringify(a.cnt) === JSON.stringify(b.cnt);
        add('e3c', `sleepMs / waitSkillCheckIdle / 仲間・敵の手番の呼び出し回数が 既定=${k}`, cEq, `既定=${JSON.stringify(a.cnt)} 相手=${JSON.stringify(b.cnt)}`);
      }
      console.log(JSON.stringify({ cnt: { def: arms.def.logic.cnt, off: arms.off.logic.cnt, btn: arms.btn.logic.cnt, base: arms.base.logic.cnt }, draws: { def: arms.def.logic.draws, off: arms.off.logic.draws, btn: arms.btn.logic.draws, base: arms.base.logic.draws }, logN: arms.def.logic.log.length, btnPress: [arms.btn.after, arms.btn.afterL] }));
      printAsserts(R);
      const ok = R.filter(r => r.pass).length;
      await browser.close(); srv.close();
      console.log('[measure] clickmove ' + ok + '/' + R.length + ' 緑');
      process.exit(ok === R.length ? 0 : 1);
    } catch (e) {
      console.error('[measure] 失敗: ' + (e && e.stack || e));
      try { await browser.close(); } catch (_) {} srv.close(); process.exit(3);
    }
  }

  // ── --followvis: 仲間ごとの追い方 3 回目（?followvis ON vs =0）。e3a〜c の ON=OFF 一致と見た目の跳び・差を見る ──
  if (flag('followvis')) {
    try {
      console.log('[measure] followvis ON 腕（既定）を測定…');
      const on = await measureVisArm(browser, false, 'followvis');
      console.log('[measure] followvis OFF 腕（?followvis=0・全員同じ追い方）を測定…');
      const off = await measureVisArm(browser, true, 'followvis');
      const R = runVisAsserts(on, off);
      console.log(JSON.stringify({ on: on.walk, off: off.walk, cntOn: on.logic.cnt, cntOff: off.logic.cnt, drawsOn: on.logic.draws, drawsOff: off.logic.draws, logN: on.logic.log.length }));
      printAsserts(R);
      const ok = R.filter(r => r.pass).length;
      await browser.close(); srv.close();
      console.log('[measure] followvis ' + ok + '/' + R.length + ' 緑');
      process.exit(ok === R.length ? 0 : 1);
    } catch (e) {
      console.error('[measure] 失敗: ' + (e && e.stack || e));
      try { await browser.close(); } catch (_) {} srv.close(); process.exit(3);
    }
  }

  // ── --visexplore: 見た目の位置の 1 回目（?visexplore ON vs =0）だけを測る（--negative visleak で負のコントロール）──
  if (flag('visexplore') || VIS_NEG) {
    try {
      CURRENT_MUT = VIS_NEG;
      console.log('[measure] visexplore ON 腕（既定）を測定…' + (VIS_NEG ? '（負のコントロール ' + VIS_NEG + '）' : ''));
      const on = await measureVisArm(browser, false);
      console.log('[measure] visexplore OFF 腕（?visexplore=0）を測定…');
      const off = await measureVisArm(browser, true);
      CURRENT_MUT = null;
      const R = runVisAsserts(on, off);
      console.log(JSON.stringify({ on: on.walk, off: off.walk, cntOn: on.logic.cnt, cntOff: off.logic.cnt, drawsOn: on.logic.draws, drawsOff: off.logic.draws, logN: on.logic.log.length }));
      printAsserts(R);
      const ok = R.filter(r => r.pass).length;
      await browser.close(); srv.close();
      if (VIS_NEG) {
        const caught = R.some(r => r.sec === 'e3a' && !r.pass);
        console.log('[measure] negative ' + VIS_NEG + ': ' + (caught ? '予告どおり e3a が赤 ✅' : '赤くならない ❌'));
        process.exit(caught ? 0 : 1);
      }
      console.log('[measure] visexplore ' + ok + '/' + R.length + ' 緑');
      process.exit(ok === R.length ? 0 : 1);
    } catch (e) {
      console.error('[measure] 失敗: ' + (e && e.stack || e));
      try { await browser.close(); } catch (_) {} srv.close(); process.exit(3);
    }
  }

  // ── --glideexplore: 止まらずに歩く 2 回目（?glideexplore ON vs =0）だけを測る（--negative keepstop 等で負のコントロール）──
  if (flag('glideexplore') || GLIDE_NEG) {
    try {
      CURRENT_MUT = GLIDE_NEG;
      console.log('[measure] glideexplore ON 腕（既定）を測定…' + (GLIDE_NEG ? '（負のコントロール ' + GLIDE_NEG + '）' : ''));
      const on = await measureGlideArm(browser, false);
      CURRENT_MUT = null;   // OFF 腕は正しい基準のまま（変異は ON 腕にだけ）
      console.log('[measure] glideexplore OFF 腕（?glideexplore=0・1 マスごとに止まる）を測定…');
      const off = await measureGlideArm(browser, true);
      const R = runGlideExpAsserts(on, off);
      const arm = (x) => ({ stops_10tiles: x.L.valleys, dips: x.L.dips, turn_ms_10tiles: x.L.turnMs, dwell_ms: Math.round(x.L.dwell), vmax_p95: +x.L.vmax.toFixed(4),
        vmax400: +x.L.vmaxWin.toFixed(4), raw_max: +x.L.rawMax.toFixed(4), max_jump: Math.max(x.L.maxJump, x.one.maxJump, x.ev.maxJump),
        gap_max: Math.max(x.L.gapMax, x.one.gapMax, x.ev.gapMax), ev_stop: x.evStop, cnt: x.logic.cnt, draws: x.logic.draws, log_n: x.logic.log.length });
      const summary = { on: arm(on), off: arm(off), asserts: R.map(r => ({ sec: r.sec, pass: r.pass, detail: r.detail })) };
      try { fs.writeFileSync(path.join(OUTDIR, 'glideexplore_summary' + (GLIDE_NEG ? '_' + GLIDE_NEG : '') + '.json'), JSON.stringify(Object.assign({ spOn: on.Lsp, spOff: off.Lsp }, summary), null, 1)); } catch (e) {}
      console.log(JSON.stringify({ on: summary.on, off: summary.off }));
      printAsserts(R);
      const ok = R.filter(r => r.pass).length;
      await browser.close(); srv.close();
      if (GLIDE_NEG) {
        const want = GLIDE_NEG_EXPECT[GLIDE_NEG];
        const caught = want.every(sec => R.some(r => r.sec === sec && !r.pass));
        console.log('[measure] negative ' + GLIDE_NEG + ': ' + (caught ? '予告どおり ' + want.join(',') + ' が赤 ✅' : '赤くならない ❌'));
        process.exit(caught ? 0 : 1);
      }
      console.log('[measure] glideexplore ' + ok + '/' + R.length + ' 緑');
      process.exit(ok === R.length ? 0 : 1);
    } catch (e) {
      console.error('[measure] 失敗: ' + (e && e.stack || e));
      try { await browser.close(); } catch (_) {} srv.close(); process.exit(3);
    }
  }

  // ── 負のコントロール（--negative）: 担当の節が赤くなることを確かめる ──
  if (NEG || NEG_ALL) {
    const variants = NEG ? [NEG] : KNOWN_NEG;
    let allCaught = true;
    try {
      for (const v of variants) {
        CURRENT_MUT = v;
        const expect = NEG_EXPECT[v] || [];
        const isGlide = expect.length && expect[0].charAt(0) === 'g';
        const isPace  = expect.length && expect[0].charAt(0) === 'p';
        console.log('\n[measure] === 負のコントロール: ' + v + (isPace ? ' (pace)' : isGlide ? ' (glide)' : ' (curve)') + ' ===');
        const consts = readIndexConsts(v);
        let R;
        if (isPace) {
          const on  = await measureArm(browser, { wantMoves: true, wantWaits: true });
          const off = await measureArm(browser, { paceOff: true, wantMoves: true, wantWaits: true });
          R = runPaceAsserts({ on, off, consts });
        } else if (isGlide) {
          const on  = await measureArm(browser, { glideOff: false, wantMoves: true, wantExploreStep: true });
          const off = await measureArm(browser, { glideOff: true,  wantMoves: true, wantExploreStep: true });
          R = runGlideAsserts({ on, off, consts });
        } else {
          const on  = await measureArm(browser, { curveOff: false, glideOff: true });
          const off = await measureArm(browser, { curveOff: true,  glideOff: true });
          on.consts = consts;
          R = runAsserts({ on, off });
        }
        const reds = R.filter(r => !r.pass).map(r => r.sec);
        const caught = expect.every(sec => reds.includes(sec));
        printAsserts(R);
        console.log('  期待赤=' + expect.join(',') + ' / 実赤=' + (reds.join(',') || '(なし)') + ' → ' + (caught ? 'OK(予告どおり赤)' : 'NG(赤くならない)'));
        if (!caught) allCaught = false;
      }
    } catch (e) {
      console.error('[measure] negative 失敗: ' + (e && e.stack || e));
      try { await browser.close(); } catch (_) {} srv.close(); process.exit(3);
    }
    CURRENT_MUT = null;
    await browser.close(); srv.close();
    console.log('\n[measure] negative: ' + (allCaught ? 'すべて予告どおり赤 ✅' : '空振りあり ❌'));
    process.exit(allCaught ? 0 : 1);
  }

  // ── 本番（positive）: curve(④) と glide(①) を測って PNG + summary + assert ──
  try {
    CURRENT_MUT = null;
    const consts = readIndexConsts(null);
    // curve 腕（フェーズ④）: glide に食われないよう **?glidewalk=0** で per-tile ease を見る。
    console.log('[measure] curve ON 腕（既定 ease・?glidewalk=0）を測定…');
    const curveOn  = await measureArm(browser, { curveOff: false, glideOff: true, wantExplore: true });
    console.log('[measure] curve OFF 腕（?curve=0 & ?glidewalk=0）を測定…');
    const curveOff = await measureArm(browser, { curveOff: true,  glideOff: true });
    curveOn.consts = consts;
    const Rcurve = runAsserts({ on: curveOn, off: curveOff });
    // glide 腕（フェーズ①）: 固定直線レーンで glide ON（既定）vs OFF（?glidewalk=0）。
    console.log('[measure] glide ON 腕（既定・直線グライド）を測定…');
    const glideOn  = await measureArm(browser, { glideOff: false, wantMoves: true, wantExploreStep: true, wantWaits: true });
    console.log('[measure] glide OFF 腕（?glidewalk=0）を測定…');
    const glideOff = await measureArm(browser, { glideOff: true,  wantMoves: true, wantExploreStep: true });
    const Rglide = runGlideAsserts({ on: glideOn, off: glideOff, consts });
    // pace 腕（フェーズ②）: pace ON＝既定＝上の glide ON 腕を流用 / pace OFF＝?pace=0（同じピン留めレーン）。
    console.log('[measure] pace OFF 腕（?pace=0・①の巡航 0.30 と現行の待ち）を測定…');
    const paceOff = await measureArm(browser, { paceOff: true, wantMoves: true, wantWaits: true });
    const Rpace = runPaceAsserts({ on: glideOn, off: paceOff, consts });

    const data = {
      explore: {
        hero: { sp: curveOn.exploreHero.sp, vmax: curveOn.exploreHero.vmax, valleys: curveOn.exploreHero.valleys, turns: curveOn.exploreHero.turns },
        ally: { sp: curveOn.exploreAlly.sp, vmax: curveOn.exploreAlly.vmax, valleys: curveOn.exploreAlly.valleys, turns: curveOn.exploreAlly.turns },
        heroPts: curveOn.exploreSamples.map(s => [s.px, s.py]),
        allyPts: curveOn.exploreSamples.map(s => [s.ax, s.ay]),
      },
      combatOff: { sp: glideOff.combat.sp, vmax: glideOff.combat.vmax, valleys: glideOff.combat.valleys, turnMs: glideOff.combat.turnMs },
      combatOn:  { sp: glideOn.combat.sp,  vmax: glideOn.combat.vmax,  valleys: glideOn.combat.valleys,  turnMs: glideOn.combat.turnMs },
    };
    const png = await plot(browser, data);
    const outPng = path.join(OUTDIR, 'smooth_motion_overview.png');
    fs.writeFileSync(outPng, png);

    const R = Rcurve.concat(Rglide).concat(Rpace);

    const summary = {
      consts: consts,
      curve: {
        on: { jerk: +curveOn.combat.jerk.toFixed(5), dwell_ms: Math.round(curveOn.combat.dwell), vmax: +curveOn.combat.vmax.toFixed(4), stop_valleys: curveOn.combat.valleys, right_angle_turns: curveOn.combat.turns, span: curveOn.combat.span },
        off: { jerk: +curveOff.combat.jerk.toFixed(5), dwell_ms: Math.round(curveOff.combat.dwell), vmax: +curveOff.combat.vmax.toFixed(4), stop_valleys: curveOff.combat.valleys, right_angle_turns: curveOff.combat.turns, span: curveOff.combat.span },
        explore_hero: { jerk: +curveOn.exploreHero.jerk.toFixed(5), dwell_ms: Math.round(curveOn.exploreHero.dwell), vmax: +curveOn.exploreHero.vmax.toFixed(4), stop_valleys: curveOn.exploreHero.valleys, right_angle_turns: curveOn.exploreHero.turns, span: curveOn.exploreHero.span },
      },
      glide: {
        on:  { turn_ms: glideOn.combat.turnMs,  vmax: +glideOn.combat.vmax.toFixed(4),  stop_valleys: glideOn.combat.valleys,  right_angle_turns: glideOn.combat.turns,  span: glideOn.combat.span,  moves: glideOn.moves ? glideOn.moves.length : null, explore_step: glideOn.exploreStep || null },
        off: { turn_ms: glideOff.combat.turnMs, vmax: +glideOff.combat.vmax.toFixed(4), stop_valleys: glideOff.combat.valleys, right_angle_turns: glideOff.combat.turns, span: glideOff.combat.span, moves: glideOff.moves ? glideOff.moves.length : null, explore_step: glideOff.exploreStep || null },
      },
      pace: {
        on:  { turn_ms: glideOn.combat.turnMs, vmax: +glideOn.combat.vmax.toFixed(4), vmax400: +glideOn.combat.vmaxWin.toFixed(4), max_frame_jump_px: +glideOn.combat.maxJump.toFixed(2), span: glideOn.combat.span, right_angle_turns: glideOn.combat.turns, moves: glideOn.moves ? glideOn.moves.length : null, waits: glideOn.waits || null },
        off: { turn_ms: paceOff.combat.turnMs, vmax: +paceOff.combat.vmax.toFixed(4), vmax400: +paceOff.combat.vmaxWin.toFixed(4), max_frame_jump_px: +paceOff.combat.maxJump.toFixed(2), span: paceOff.combat.span, right_angle_turns: paceOff.combat.turns, moves: paceOff.moves ? paceOff.moves.length : null, waits: paceOff.waits || null },
      },
      asserts: R.map(r => ({ sec: r.sec, pass: r.pass, detail: r.detail })),
      png: outPng,
    };
    fs.writeFileSync(path.join(OUTDIR, 'smooth_motion_summary.json'), JSON.stringify(summary, null, 2));
    console.log('\n[measure] === 数値サマリ ===');
    console.log(JSON.stringify(summary, null, 2));
    console.log('\n[measure] === 受入 assert（§0/§1/§2＝curve④ / §g0/§g1/§g2＝glide① / §p0〜§p3＝pace②）===');
    printAsserts(R);
    const anyFail = R.some(r => !r.pass);
    const n = R.length, ok = R.filter(r => r.pass).length;
    console.log('[measure] ' + ok + '/' + n + ' 緑' + (anyFail ? ' ❌' : ' ✅'));
    console.log('[measure] PNG: ' + outPng);
    await browser.close(); srv.close();
    process.exit(anyFail ? 1 : 0);
  } catch (e) {
    console.error('[measure] 失敗: ' + (e && e.stack || e));
    try { await browser.close(); } catch (_) {}
    srv.close();
    process.exit(3);
  }
})();
