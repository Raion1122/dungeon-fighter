#!/usr/bin/env node
/*
 * verify_haigane_ch1.js — 長編「灰鐘の修道院」第1話「狼煙の村」(haigane-ch1) の受入ドライバ。
 *   計画 20261210-164506/plan.md 段2+段3 / 依頼書 実装依頼書/2026-12-10_haigane-ch1.md §8 (項目5)。
 *   写し元 = verify_fungal_cave.js (port 10711)。配信は内蔵 http・本番は起動時 1 回読んで凍結・変異はメモリ上で差し替え
 *   (⛔ 本番は 1 バイトも触らない)。
 *
 * ★ この話は scenarios[] に足さず、宿 (眠れる猪亭) の村長カードの「依頼を受ける」から
 *    openPrep(synthetic) → departToScenario で index.html へ直行する (罠L)。御者 = 廃坑クリアで酒場に出る別配列。
 *    カードの器 = 共有 js/handout-cards.js (window.DFHandout)。既定 HAIGANE_DEFAULT_ON=true (?haigane=0 で無効)。
 *
 * ★ [2026-12-13 項目3] 第1話マップが廃坑縮尺の **2 大部屋**へ畳まれた (依頼書 2026-12-13_haigane-ch1-maps §8)。
 *    既定 (?haiganemap 未指定) = n0「森の道」(a0big 33×22・start) → n1「牙の洞窟」(a1big 39×23・boss)。敵 8 体
 *    (goblin 6・forestWolf 1・bugbearGrash 1) を 2 区画へ分けて置く。旧 3 ノード (燃える納屋 / ゴブリンの巣 /
 *    頭目の間・24×16) は **?haiganemap=0** で 1 バイトも変えずに戻る (廃坑 ?minefold=0 と同型の退避口)。
 *    ・カード13 (牙の洞窟) は **n1 入場** で出す (変更なし・n1 = 洞窟)。
 *    ・入口の隠密 A2 は **n0** (A2_EVENTS は RUN.graph.entry 固定)。既定では spot を村の門の前 nodeEventSpot(5,1) へ寄せる。
 *    ・カード24 (トビー救出) = 既定は檻の前の接近イベント registerNodeEvent("haigane_cage"・n1)。?haiganemap=0 は commitExit n1→n2。
 *    ・カード26 (グラッシュ) = 既定は玉座接近でボス扱いになった瞬間 latchBossApproachIfReached。?haiganemap=0 は toId==="n2" 到着。
 *    ・グラッシュ (bugbearGrash) は HP45 (台本 27 にボス補正)。
 *
 * 節:
 *   §0 装置   … DFHandout / __haiganeTV / 宿の onNpcTap フックが 1 回以上捉えている (空振り永久緑を防ぐ) /
 *               カタログ 27 件は本番の実体から引く (写経でない) / 既定 2 ノードが組み上がり敵 > 0 / pageerror 0 /
 *               全変異のアンカーが本体に 1 箇所ずつ当たる起動時検算 (ANCHOR:*) / 罠E = 自分のアンカーが
 *               他の tools/*.js に出てこない自己検査
 *   §1 カードの器 … show で裏→めくり→表 / 2 回目は裏を飛ばす / reduced-motion は最初から表 /
 *                   続きセリフ (マレン = 噂 4) が「噂 N/4」で進む / ?handout=0 で素通り
 *   §2 札帖   … 27 枠・集めた枚数だけ表・進みぐあい (第何話まで)
 *   §3 宿     … 宿 overlay の map-walk に onNpcTap フックが在る / 闇市 (#plazaViewport) には渡していない (罠H の非退行) /
 *               村人タップでカードが出る
 *   §3b 御者  … goblin-mine クリアで御者が出る / 未クリアでは出ない (フラグの反転)
 *   §3c 依頼受け … buildHaiganeCh1Synthetic の id が haigane-ch1 (罠L の配線が届く)
 *   §3d ダンジョン内カード … 戦闘中/autoplay は札帖に記録のみ (出さない) / 1 枚 1 回
 *   §8 マップ受入 (項目3 で追加) … (A1) n0=a0big(33×22) / n1=a1big(39×23) で largeRoomSize 非 null (引きのズーム) /
 *                 (A2) MASK を 4 近傍 BFS = 起点→出口・入場→玉座/敵/スネク/檻へ到達・孤立 0 /
 *                 (A3) 敵 8 体 (goblin 6・forestWolf 1・bugbearGrash 1)・どの敵も起点から 6 タイル以上 /
 *                 (A4) カード24 = 檻イベント (haigane_cage・n1)・カード26 = 玉座接近ラッチ (latchBossApproachIfReached) /
 *                 (A5) ?haiganemap=0 で 3 ノード・旧 n0big/n1big/n2big・旧カードの出方へ戻る (両腕の反転) /
 *                 (A6) 起動時 [graph] lint error 0 (graph-painting-aspect / graph-gate-not-floor / graph-dir-mismatch を名指し)
 *   §4 語り・撤退・保存 … 開幕 4 行 / クリア締め固有文 / A2 = stealth DC12 rogue 無罰 / 鳴き声 (cry) 2 体 /
 *                        ?haigane=0 で御者も宿も無い / 勝ちで campaign+cleared / 負けで campaign 書かない /
 *                        帰還が宿へ戻る (dfReturnPage)
 *   §6 恒等   … カードの器・宿で Math.random を引かない (引けば #108 の宝箱の乱数列が割れる = 罠 B と同じ精神)
 *
 * 使い方:
 *   node tools/verify_haigane_ch1.js                 素
 *   node tools/verify_haigane_ch1.js --negative      変異を 1 本ずつ別のブラウザ起動で流し、
 *                                                    1 本でも予告の赤が欠けたら exit 1 (下の ★否定テストの作法)
 *   node tools/verify_haigane_ch1.js --mutate <name> 1 本だけ変異 (予告の赤が全部出れば exit 0)
 *   node tools/verify_haigane_ch1.js --negative --subset a,b,c   否定テストを一部の変異だけで回す (時間短縮の下見用)
 * port 10796 (素)。変異の予約レンジ = 10796〜10808 (12 本)。
 *
 * ★否定テストの作法 (2026-12-11 直し・依頼書 §12-5 A):
 *   旧 --negative は 12 本の変異を 1 回にまとめて配信し 1 回だけ流していた。これは
 *     (1) 変異どうしが症状を隠し合い (例: nohandout が show を no-op にすると rngleak の
 *         Math.random が実行されず (6) が赤くならない) 牙が抜ける、
 *     (2) redHit >= 1 で exit 0 = 1 本でも赤が出れば予告の他の赤が欠けていても通る、
 *   の 2 つの穴があった。直した --negative は **変異を 1 本ずつ (--mutate と同じ経路で) 別起動**し、
 *   各変異について予告した赤が **全部** 出たかを見て、**1 本でも欠けたら exit 1**。
 *   罠E/ANCHOR の自己検査 (本番非依存の静的検査) は 1 回でよい。
 *   ⚠ 依頼書 §8 の推奨 10791 は probe_wreck_longname の 10795 と衝突するため、
 *     着手時に tools/ の最大 port を実測し、10795 の上の空きブロック 10796〜10809 を取った (§12-5 判断9')。
 *   ⛔ 8765 は使わない。全数走査は直列。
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
const NEGATIVE = has('negative');
const ONLY_MUT = arg('mutate', '');
const SUBSET = arg('subset', '').split(',').map(s => s.trim()).filter(Boolean);   // --negative を一部の変異だけで回す下見用
const PORT = parseInt(arg('port', '10796'), 10);
// 配信中の変異 (1 本だけ or 素=null)。--negative は 1 本ずつこれを差し替えて別起動で流す。
let CURRENT_MUT = ONLY_MUT || null;

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[vh] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) {
    if (fs.existsSync(c)) return c;
  }
  console.error('[vh] ブラウザが見つかりません'); process.exit(2);
}

/* ══ 配信バイトの凍結 (本番は 1 バイトも触らない) ══
 *   index.html / tavern.html / js/handout-cards.js / js/df-mapdef.js の 4 本を凍結して、変異はこの 4 本にだけ乗る。
 *   ★[項目3] js/df-mapdef.js を足したのは負のコントロール noaspect (LINT_PAINTING_ASPECTS の 39:23 を外す) のため。 */
const FROZEN = ['index.html', 'tavern.html', 'js/handout-cards.js', 'js/df-mapdef.js'];
const PRISTINE = {};
for (const rel of FROZEN) {
  const fp = path.join(ROOT, rel);
  if (!fs.existsSync(fp)) { console.error('[vh] ' + rel + ' が読めません'); process.exit(2); }
  PRISTINE[rel] = fs.readFileSync(fp, 'utf8');
}

/* ══ 変異 (負のコントロール)。anchor は対象ファイルの配信バイトにちょうど 1 箇所・互いに重ならない ══ */
const MUTATIONS = {
  // (1)(3-tap) カードを出す口 (DFHandout.show) を no-op に (カードが出ない)
  nohandout: { files: ['js/handout-cards.js'], expect: ['(1)', '(3-tap)'], why: 'DFHandout.show を no-op に (カードが出ない)',
    anchor: '  function show(id, opts) {',
    patch:  '  function show(id, opts) { return false;   /* ★変異nohandout */' },
  // (1-flip) 裏→表のめくりを殺す (goFront が flipped を付けない = 裏のまま)
  noflip: { files: ['js/handout-cards.js'], expect: ['(1-flip)'], why: 'めくり (goFront の flipped) を殺す (裏のまま)',
    anchor: "    function goFront() { state.front = true; card.classList.add('flipped'); setHint(); }",
    patch:  '    function goFront() { state.front = true; setHint(); }   /* ★変異noflip */' },
  // (2) 札帖の got を collected 不問にする (集めていないカードも表で出る)
  bookall: { files: ['js/handout-cards.js'], expect: ['(2)'], why: '札帖の got が集めた印を見ない (未取得も表)',
    anchor: '      var got = ENABLED && !!set[c.n] && !!c.art;      /* 表にできるのは「集めた」かつ「絵がある」= 第1話の 9 枚 */',
    patch:  '      var got = ENABLED && !!c.art;   /* ★変異bookall: 集めた印を見ない */' },
  // (3-innhook) 宿の map-walk 呼び口から onNpcTap を外す (村人タップが吹き出しだけ)
  innhookmiss: { files: ['tavern.html'], expect: ['(3-innhook)', '(3-tap)'], why: '宿の create から onNpcTap を外す (吹き出しだけ)',
    anchor: '      crowd: (window.NPC_CROWD && NPC_CROWD.HAIGANE_INN) || null,\n      onNpcTap: haiganeInnOnNpcTap',
    patch:  '      crowd: (window.NPC_CROWD && NPC_CROWD.HAIGANE_INN) || null   /* ★変異innhookmiss: onNpcTap を外した */' },
  // (3-innbig-390/1280) 宿の create から insets を外す → 宿の zoom が 12/14 の広い倍率に戻り銀の鹿亭と一致しなくなる
  innnoinsets: { files: ['tavern.html'], expect: ['(3-innbig-390)', '(3-innbig-1280)'], why: '宿の create から insets を外す (宿が広い倍率に戻り銀の鹿亭と不一致)',
    anchor: '      insets: haiganeInnInsets,   /* ★[2026-12-15] 銀の鹿亭と同じ帯を引いて同じ倍率に (fit のときだけ中身がある) */',
    patch:  '      /* ★変異innnoinsets: insets を渡さない (= 宿が 12/14 の広い倍率に戻る → 一致 check が赤) */' },
  // (3-plazahook) 闇市の呼び口にも onNpcTap を混ぜる (罠H 違反 = 闇市でカードが出る口ができる)
  plazahook: { files: ['tavern.html'], expect: ['(3-plazahook)'], why: '闇市の create にも onNpcTap を混ぜる (罠H 違反)',
    anchor: '      image: "assets/plaza_undercity.jpg",',
    patch:  '      image: "assets/plaza_undercity.jpg", onNpcTap: haiganeInnOnNpcTap,   /* ★変異plazahook */' },
  // (3b) 御者を cleared 不問で出す (廃坑未クリアでも立つ)
  coachalways: { files: ['tavern.html'], expect: ['(3b)'], why: '御者を goblin-mine 不問で出す',
    anchor: '    try { return progress.cleared.has("goblin-mine"); } catch (e) { return false; }',
    patch:  '    try { return true; } catch (e) { return false; }   /* ★変異coachalways */' },
  // (3c) 依頼受けの synthetic id を壊す (第1話が組まない)
  departwrong: { files: ['tavern.html'], expect: ['(3c)'], why: '依頼受けの synthetic id を壊す (第1話が組まない)',
    anchor: 'return { id: ch.id, place: ch.place, title: ch.title, source: "haigane",',
    patch:  'return { id: "haigane-BROKEN", place: ch.place, title: ch.title, source: "haigane",   /* ★変異departwrong */' },
  // (3d-combat) 戦闘中/autoplay でもカードを出す (罠N 違反)
  cardincombat: { files: ['index.html'], expect: ['(3d-combat)'], why: '戦闘中/autoplay でもカードを出す (罠N 違反)',
    anchor: '        if (encounterActive || encounterRunning || window.__autoplay || !DFHandout.isEnabled()) {',
    patch:  '        if (false && (encounterActive || encounterRunning || window.__autoplay || !DFHandout.isEnabled())) {   /* ★変異cardincombat */' },
  // (4-save) 勝ちでも campaign に書かない
  savewin0: { files: ['tavern.html'], expect: ['(4-save)'], why: '勝ちでも campaign (選択の結果) を書かない',
    anchor: '          if (haiganeEnabled() && r.campaign === "haigane" && String(r.scenarioId).indexOf("haigane") === 0) {',
    patch:  '          if (false && haiganeEnabled() && r.campaign === "haigane" && String(r.scenarioId).indexOf("haigane") === 0) {   /* ★変異savewin0 */' },
  // (4-loss) 負け/撤退でも campaign に書く (勝ち限定を外す = 敗北の選択が残る)
  saveonloss: { files: ['tavern.html'], expect: ['(4-loss)'], why: '負け/撤退でも campaign に書く (勝ち限定を外す)',
    anchor: '      } else if (r && (r.defeated || r.retreated)) {',
    patch:  '      } else if (r && (r.defeated || r.retreated)) {\n        try { if (haiganeEnabled() && r.campaign === "haigane" && String(r.scenarioId).indexOf("haigane") === 0) { var _cl = loadCampaignHaigane(); _cl.version = _cl.version || 1; if (r.choices) { _cl.choices = _cl.choices || {}; _cl.choices[r.scenarioId] = Object.assign({}, _cl.choices[r.scenarioId], r.choices); } saveCampaignHaigane(_cl); } } catch (e) {}   /* ★変異saveonloss */' },
  // (4d-cry) 森狼の鳴き声キーを別名へ (enemy.cry.forestWolf が引けなくなる)
  nocry: { files: ['index.html'], expect: ['(4d-cry)'], why: '森狼の enemy.cry のキーを別名へ (cry が引けない)',
    anchor: '      "enemy.cry.forestWolf":     [',
    patch:  '      "enemy.cry.forestWolfX":     [   /* ★変異nocry */' },
  // (6) カードの器で Math.random を 1 つ引く (恒等が割れる)
  rngleak: { files: ['js/handout-cards.js'], expect: ['(6)'], why: 'カードの器で Math.random を 1 つ引く (恒等が割れる)',
    anchor: '    var state = { front: false, sayIdx: 0 };',
    patch:  '    Math.random();   /* ★変異rngleak */\n    var state = { front: false, sayIdx: 0 };' },
  /* ══ ★[項目3・§8 負のコントロール] 新 2 ノードの受入 (A1〜A6) を証明する 4 本 ══ */
  // (A6) LINT_PAINTING_ASPECTS から 39:23 を外す → a1big (39×23) が起動時 lint の graph-painting-aspect を鳴らす
  noaspect: { files: ['js/df-mapdef.js'], expect: ['(A6-lint)'], why: 'LINT_PAINTING_ASPECTS の 39:23 を外す (a1big が graph-painting-aspect を鳴らす)',
    anchor: '    { w: 39, h: 23, label: "ノード大部屋 39×23 (39:23)" },',
    patch:  '    /* ★変異noaspect: 39:23 を外した */' },
  // (A2) a1big の MASK で入場の列 (col0-5) を塞ぐ → 起点が孤立し BFS が玉座/敵へ届かない
  blockentry: { files: ['index.html'], expect: ['(A2-bfs-n1)'], why: 'a1big の入場の列を塞ぐ (BFS が届かない)',
    anchor: '               "................##...############..###.",',
    patch:  '               "######..........##...############..###.",   /* ★変異blockentry */' },
  // (A4) latchBossApproachIfReached のカード26 呼び口を消す → 玉座接近でカード26 が出ない
  card26off: { files: ['index.html'], expect: ['(A4-card26)'], why: '玉座接近ラッチのカード26 呼び口を消す',
    anchor: '      if (scenarioId === "haigane-ch1" && !HAIGANE_MAP_OFF) haiganeShowCard(26);',
    patch:  '      if (false && scenarioId === "haigane-ch1" && !HAIGANE_MAP_OFF) haiganeShowCard(26);   /* ★変異card26off */' },
  // (0b/A1) HAIGANE_MAP_OFF を常に真に → 既定の腕でも旧 3 ノードが出る (2 ノード前提が崩れる)
  mapoff: { files: ['index.html'], expect: ['(0b)', '(A1-paint)'], why: 'HAIGANE_MAP_OFF を常に真に (既定でも旧 3 ノードが出る)',
    anchor: '      try { return new URLSearchParams(window.location.search).get("haiganemap") === "0"; }',
    patch:  '      try { return true;   /* ★変異mapoff */ }' },
};

/* ── 配信バイトを組む (素 or 変異)。CRLF は配信から判定 (anchor/patch は LF で書く) ── */
function servedBytes(rel) {
  let s = PRISTINE[rel];
  // ⭐ 変異は「いま配信している 1 本」だけ (CURRENT_MUT)。--negative は 1 本ずつ差し替えて別起動で流す。
  //    旧実装は NEGATIVE で全変異を重ねていたため、変異どうしが症状を隠し合っていた (§12-5 A)。
  const names = CURRENT_MUT ? [CURRENT_MUT] : [];
  for (const name of names) {
    const m = MUTATIONS[name];
    if (!m || (m.files || ['index.html']).indexOf(rel) < 0) continue;
    const eol = s.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
    const anchor = m.anchor.split('\n').join(eol);
    const patch = m.patch.split('\n').join(eol);
    const n = s.split(anchor).length - 1;
    if (n !== 1) { console.error('[vh] 変異 ' + name + ' の anchor が ' + rel + ' に ' + n + ' 箇所 (1 でない)'); process.exit(2); }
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
        if (FROZEN.indexOf(rel) >= 0) {
          res.setHeader('Content-Type', MIME[path.extname(rel).toLowerCase()] || 'text/html;charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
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
// ⭐ 可変: staticChecks()/runPass() が頭で新しい配列へ差し替える。check はこの束縛を閉じ込むので
//    差し替え後は新配列へ push される (--negative が変異ごとに結果を分けて見るため)。
let results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? '  PASS' : '  FAIL') + ' ' + name + (detail ? '  — ' + detail : ''));
}

/* ★[2026-12-15・宿の縮尺] 宿 (眠れる猪亭) と銀の鹿亭を **同じ画面サイズで並べて**縮尺を測る (項目1 の受入)。
 *   silver = 銀の鹿亭 (__TAVERN_TV.zoom() + 静的 #tavernHero の実寸 getBoundingClientRect) /
 *   inn    = 宿 (map-walk の .mwStage の transform scale + .mwHero の実寸)。
 *   ⚠ 両者は同じ #title / #questBoard / body.compact を読む (= 同じ insets) ので、insets が揃えば zoom も揃う。
 *   ⚠ compact の枝は setViewport の isMobile/hasTouch が決める (hasTouch=true → hover:none → compact)。
 *      390×844 は compact (= 計画窓と同条件)、1280×800 は desktop (= 非 compact = insets が zoom を左右する枝)。
 *   開いた宿へ resize を 1 発送って銀の鹿亭→宿 の順に layout を走らせ、body.compact を揃えてから読む。 */
async function measureScaleAt(page, W, Hh, mobile) {
  await page.setViewport({ width: W, height: Hh, isMobile: !!mobile, hasTouch: !!mobile });
  await sleep(150);
  return await page.evaluate(async () => {
    const sleep2 = (ms) => new Promise(r => setTimeout(r, ms));
    try { window.__haiganeTV.openInn(); } catch (e) {}
    await sleep2(90);
    window.dispatchEvent(new Event('resize'));
    await sleep2(140);
    const silverZoom = (window.__TAVERN_TV && typeof window.__TAVERN_TV.zoom === 'function') ? window.__TAVERN_TV.zoom() : null;
    const compact = (window.__TAVERN_TV && typeof window.__TAVERN_TV.compact === 'function') ? window.__TAVERN_TV.compact() : null;
    const sh = document.getElementById('tavernHero');
    const silverHeroW = sh ? Math.round(sh.getBoundingClientRect().width * 1000) / 1000 : null;
    const stage = document.querySelector('#haiganeInnViewport .mwStage');
    let innZoom = null;
    if (stage) { const m = /scale\(([-\d.]+)\)/.exec(stage.style.transform || ''); innZoom = m ? parseFloat(m[1]) : null; }
    const ih = document.querySelector('#haiganeInnViewport .mwHero');
    const innHeroW = ih ? Math.round(ih.getBoundingClientRect().width * 1000) / 1000 : null;
    const spriteScale = ih ? (parseFloat(ih.style.width) / 96) : null;
    try { window.__haiganeTV.closeInn(); } catch (e) {}
    return { silverZoom, innZoom, silverHeroW, innHeroW, spriteScale, compact };
  });
}

/* 廃坑クリア済み + 闇市解放 + 夜固定 (御者が出る・プラザのフック検算が開ける) のセーブ。Lv3 (xp 3000)。 */
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfHaiganeV')) return;
    [localStorage, sessionStorage].forEach(function (s) {
      Object.keys(s).forEach(function (k) { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); });
    });
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    localStorage.setItem('dragonfighters.plazaState', JSON.stringify({ unlocked: true, everEntered: true, gatekeeperEventSeen: true }));
    sessionStorage.setItem('dragonfighters.plazaClock', '21');
    sessionStorage.setItem('__dfHaiganeV', '1');
  } catch (e) {}
}

const TAV = (q) => 'tavern.html?dev=1&recruittalk=0&handout=1' + (q || '');

/* §0 静的検査 (本番非依存・1 回でよい):
 *   ・全変異のアンカーが対象の本体 (pristine) に 1 箇所ずつ当たる (ANCHOR:*)
 *   ・罠E = 自分の変異アンカーが他の tools/*.js に 1 本も出てこない (= 本番固有・部分注入で走らない) */
function staticChecks() {
  results = [];
  for (const name of Object.keys(MUTATIONS)) {
    const m = MUTATIONS[name];
    const rel = (m.files || ['index.html'])[0];
    const src = PRISTINE[rel];
    const eol = src.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
    const anchor = m.anchor.split('\n').join(eol);
    const n = src.split(anchor).length - 1;
    check('(ANCHOR:' + name + ') 変異アンカーが ' + rel + ' に 1 箇所', n === 1, 'count=' + n + ' expect=' + (m.expect || []).join(','));
  }
  (function trapE() {
    const selfName = path.basename(__filename);
    const files = fs.readdirSync(path.join(ROOT, 'tools')).filter(f => f.endsWith('.js') && f !== selfName);
    const srcs = {};
    for (const f of files) { try { srcs[f] = fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8'); } catch (e) {} }
    const clash = [];
    for (const name of Object.keys(MUTATIONS)) {
      const anchor = MUTATIONS[name].anchor;
      for (const f of files) { if (srcs[f] && srcs[f].indexOf(anchor) >= 0) clash.push(name + '→' + f); }
    }
    check('(罠E) 変異アンカーが他の tools/*.js に出てこない (本番固有)', clash.length === 0, clash.length ? clash.join(',') : 'clean');
  })();
  return results;
}

/* 1 回ぶんのブラウザ走行 (素 or 変異 1 本 = CURRENT_MUT が配信を決める)。結果の配列を返す。
 *   ⭐ --negative はこの runPass を変異ごとに別起動で呼ぶ (--mutate と同じ経路)。 */
async function runPass(puppeteer, browserPath) {
  results = [];
  const pageerr = [];
  const profile = makeProfile('df_haiganev_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
           '--user-data-dir=' + profile] });
  const page = await browser.newPage();
  const graphWarns = [];   // ★[A6] 起動時 lint の console.warn("[graph] <code>: …") を拾う
  page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
  page.on('console', (m) => { try { const t = m.text(); if (/^\[graph\]/.test(t)) graphWarns.push(t); } catch (e) {} });
  await page.setViewport({ width: 420, height: 820 });   // 縦画面 (計画 §2 決定3 = 小画面で本文が読めるか)
  await page.evaluateOnNewDocument(SEED, { cleared: ['goblin-mine'], xp: 3000 });

  try {
    /* ══════════ Phase 1: 眠れる猪亭 (tavern・既定オン・廃坑クリア済み) ══════════ */
    await page.goto('http://localhost:' + PORT + '/' + TAV(), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("typeof scenarios !== 'undefined' && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function' && window.__haiganeTV && window.DFHandout", { timeout: 30000 });
    await sleep(300);

    // §0 装置 + カタログ (本番の実体から)
    const g0 = await page.evaluate(() => {
      const H = window.DFHandout;
      const cat = H ? H.catalog : null;
      const withArt = cat ? cat.filter(c => !!c.art).length : -1;
      /* ★[2027-01-02] 第2話で 8 枚 (2・3・4・5・6・14・18・19) に絵が付いた。1 話の 9 枚はそれを除いて数える = 1 話の絵が欠けても、2 話の絵に紛れて緑にならない */
      const CH2_ART = [2, 3, 4, 5, 6, 14, 18, 19];
      const artCh1 = cat ? cat.filter(c => !!c.art && CH2_ART.indexOf(c.n) < 0).length : -1;
      const artCh2 = cat ? cat.filter(c => !!c.art && CH2_ART.indexOf(c.n) >= 0).length : -1;
      const c23 = H ? H.get(23) : null;
      return {
        hasH: !!H, hasTV: !!window.__haiganeTV, enabled: H ? H.isEnabled() : null,
        catN: cat ? cat.length : -1, withArt, artCh1, artCh2,
        say23: (c23 && Array.isArray(c23.say)) ? c23.say.length : -1,
        tvEnabled: window.__haiganeTV ? window.__haiganeTV.enabled() : null,
      };
    });
    check('(0a) DFHandout / __haiganeTV が露出・器が有効', g0.hasH && g0.hasTV && g0.enabled === true && g0.tvEnabled === true, JSON.stringify(g0));
    check('(0c) カタログ 27 件 (本番の実体) / 絵つき = 1 話の 9 枚 + 2 話の 8 枚 / マレン (23) の噂 4 本', g0.catN === 27 && g0.artCh1 === 9 && g0.artCh2 === 8 && g0.withArt === 17 && g0.say23 === 4, 'catN=' + g0.catN + ' art=' + g0.withArt + ' (1話 ' + g0.artCh1 + '・2話 ' + g0.artCh2 + ') say23=' + g0.say23);

    // §1 カードの器: 裏→めくり→表 / 噂 N/4
    const c1 = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const H = window.DFHandout;
      H._resetSeen();
      const shown = H.show(23);
      await sleep(60);
      const bd = document.querySelector('.dfhoBackdrop');
      const card = document.querySelector('.dfhoCard');
      const flippedBefore = card ? card.classList.contains('flipped') : null;
      if (card) card.click();                       // 1 回目のタップ = めくる
      await sleep(60);
      const flippedAfter = card ? card.classList.contains('flipped') : null;
      if (card) card.click();                       // 2 回目 = 続きセリフ (噂 1/4)
      await sleep(40);
      const sc = document.querySelector('.dfhoSayCount');
      const sayTxt = sc ? sc.textContent : null;
      H.close();
      return { shown, hasBackdrop: !!bd, flippedBefore, flippedAfter, sayTxt };
    });
    check('(1) show で裏面→めくりで表 (背景が出る・初手は裏・タップで表)', c1.shown === true && c1.hasBackdrop === true && c1.flippedBefore === false, JSON.stringify(c1));
    check('(1-flip) タップで裏→表にめくれる (flipped が付く)', c1.flippedAfter === true, 'flippedAfter=' + c1.flippedAfter);
    check('(1-say) 続きセリフが「噂 1/4」で進む', typeof c1.sayTxt === 'string' && /噂\s*1\/4/.test(c1.sayTxt), 'say=' + JSON.stringify(c1.sayTxt));

    // §1 2 回目は裏を飛ばす (表から)
    const c1b = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const H = window.DFHandout;
      H._resetSeen();
      H.show(17); H.close();                         // 1 回目 (_flipped[17]=true)
      H.show(17);                                    // 2 回目 = skipBack
      await sleep(60);
      const card = document.querySelector('.dfhoCard');
      const flipped = card ? card.classList.contains('flipped') : null;
      H.close();
      return { flipped };
    });
    check('(1-skip2) 2 回目のカードは裏を飛ばして表から出る', c1b.flipped === true, 'flipped2=' + c1b.flipped);

    // §1 reduced-motion は最初から表
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    const c1c = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const H = window.DFHandout;
      H._resetSeen();
      H.show(22);
      await sleep(60);
      const card = document.querySelector('.dfhoCard');
      const flipped = card ? card.classList.contains('flipped') : null;
      H.close();
      return { flipped };
    });
    check('(1-reduced) prefers-reduced-motion はめくらず最初から表', c1c.flipped === true, 'flippedReduced=' + c1c.flipped);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);

    // §2 札帖: 27 枠・集めた枚数だけ表・進みぐあい。集める枚数を 3 枚に制御。
    const c2 = await page.evaluate(() => {
      const H = window.DFHandout;
      try { localStorage.removeItem('dragonfighters.handout.collected'); } catch (e) {}
      H.record(1); H.record(12); H.record(17);       // 絵つき 3 枚だけ集める
      H.openBook();
      const slots = document.querySelectorAll('.dfhoBook .dfhoSlot');
      const got = document.querySelectorAll('.dfhoBook .dfhoSlot.got');
      const prog = document.querySelector('.dfhoBookProg');
      const progTxt = prog ? prog.textContent : null;
      H.close();
      return { slotN: slots.length, gotN: got.length, progTxt, collectedN: H.collected().length, reached: H.chapterReached() };
    });
    check('(2) 札帖 27 枠・集めた 3 枚だけ表・進みぐあい (第1話まで)', c2.slotN === 27 && c2.gotN === 3 && c2.collectedN === 3 && c2.reached === 1 && /第1話/.test(String(c2.progTxt)), JSON.stringify(c2));

    // §3 宿の map-walk フック検算 + 闇市は渡していない (罠H 非退行)。MAP_WALK.create をスパイ。
    const c3 = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      window.__mwCreateSpy = [];
      const orig = window.MAP_WALK.create;
      window.MAP_WALK.create = function (opts) {
        try {
          var vid = (opts && opts.viewport && opts.viewport.id) || null;
          window.__mwCreateSpy.push({ id: vid, hasTap: typeof (opts && opts.onNpcTap) === 'function', spriteScale: (opts && opts.spriteScale) });
        } catch (e) {}
        return orig.apply(this, arguments);
      };
      // 宿を開く (宿の create が走る)
      let innOpened = false;
      try { innOpened = !!window.__haiganeTV.openInn(); } catch (e) {}
      await sleep(250);
      // ★[2026-12-14・項目5] 既定 v2 の宿は人を 2 倍で描く。インライン style.width (= SP = SPRITE×倍率) を読む。
      let heroW = null, npcW = null;
      try { const h = document.querySelector('#haiganeInnViewport .mwHero'); heroW = h ? parseFloat(h.style.width) : null; } catch (e) {}
      try { const nn = document.querySelector('#haiganeInnViewport .mwNpc'); npcW = nn ? parseFloat(nn.style.width) : null; } catch (e) {}
      // 村人マレンを実クリック (map-walk の .mwNpc 経由で onNpcTap → カード)
      const tap0 = window.__haiganeTV.tapCount();
      const maren = document.querySelector('.mwNpc[data-mw-npc="maren"]');
      if (maren) maren.click();
      await sleep(120);
      const cardBd = document.querySelector('.dfhoBackdrop');
      const tap1 = window.__haiganeTV.tapCount();
      try { window.DFHandout.close(); } catch (e) {}
      try { window.__haiganeTV.closeInn(); } catch (e) {}
      // 闇市を開く (闇市の create が走る)
      let plazaOpened = false;
      try { if (window.__plazaTV && window.__plazaTV.onTapPlazaDoor) { window.__plazaTV.onTapPlazaDoor(); plazaOpened = true; } } catch (e) {}
      await sleep(300);
      window.MAP_WALK.create = orig;
      const innEntry = (window.__mwCreateSpy || []).find(e => e.id === 'haiganeInnViewport') || null;
      const plazaEntry = (window.__mwCreateSpy || []).find(e => e.id === 'plazaViewport') || null;
      // ★[2026-12-13・項目4] 宿 v2 (15x10・TILE96) の受入: 寸法 / MASK の 4 近傍 BFS 孤立 0 / 村人が歩ける床に隣接
      const innMap = window.__haiganeTV ? window.__haiganeTV.map : null;
      const mapDims = innMap ? { COLS: innMap.COLS, ROWS: innMap.ROWS, TILE: innMap.TILE } : null;
      let innVal = null;
      try { innVal = window.NPC_CROWD.validate(window.NPC_CROWD.HAIGANE_INN, innMap, []); }
      catch (e) { innVal = { ok: false, problems: [{ why: 'ex', detail: String(e) }] }; }
      let innBfs = null;
      try {
        const M = innMap, W = M.COLS, H = M.ROWS, cells = [];
        for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (M.isWalkable(c, r)) cells.push([c, r]);
        const seen = new Set(), st = [cells[0]]; seen.add(cells[0][0] + ',' + cells[0][1]);
        while (st.length) { const [c, r] = st.pop();
          for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nc = c + dc, nr = r + dr;
            if (M.isWalkable(nc, nr) && !seen.has(nc + ',' + nr)) { seen.add(nc + ',' + nr); st.push([nc, nr]); } } }
        innBfs = { total: cells.length, reached: seen.size, isolated: cells.length - seen.size };
      } catch (e) { innBfs = { total: -1, isolated: -1 }; }
      return { innOpened, plazaOpened, innEntry, plazaEntry, marenFound: !!maren, cardAfterTap: !!cardBd, tap0, tap1,
               mapDims, innVal, innBfs, heroW, npcW,
               npcKeys: Array.from(document.querySelectorAll('#haiganeInnViewport .mwNpc')).map(e => e.getAttribute('data-mw-npc')) };
    });
    check('(3-innhook) 宿の map-walk に onNpcTap フックが在る', !!c3.innEntry && c3.innEntry.hasTap === true, 'innEntry=' + JSON.stringify(c3.innEntry));
    check('(3-plazahook) 闇市の呼び口には onNpcTap を渡していない (罠H 非退行)', !!c3.plazaEntry && c3.plazaEntry.hasTap === false, 'plazaEntry=' + JSON.stringify(c3.plazaEntry) + ' opened=' + c3.plazaOpened);
    check('(3-tap) 宿で村人 (マレン) をタップするとカードが出る + 検証シームが捉える', c3.cardAfterTap === true && c3.tap1 > c3.tap0, 'card=' + c3.cardAfterTap + ' tap=' + c3.tap0 + '→' + c3.tap1 + ' keys=' + JSON.stringify(c3.npcKeys));
    // ★[2026-12-13・項目4] 宿 v2 = 銀の鹿亭と同縮尺 (15x10・TILE96)。既定の腕で測る (?innmap=0 は旧のまま)。
    check('(3-innmap) 宿 map-walk が v2 縮尺 (COLS 15 / ROWS 10 / TILE 96 = 1 マス=人 1 人)', !!c3.mapDims && c3.mapDims.COLS === 15 && c3.mapDims.ROWS === 10 && c3.mapDims.TILE === 96, JSON.stringify(c3.mapDims));
    check('(3-innbfs) 宿 MASK v2 を 4 近傍 BFS = 歩ける床が全連結 (孤立 0)', !!c3.innBfs && c3.innBfs.total > 0 && c3.innBfs.isolated === 0, JSON.stringify(c3.innBfs));
    check('(3-innnpc) 村人 3 人がすべて歩ける床に隣接 (NPC_CROWD.validate I1/I2/I3 合格)', !!c3.innVal && c3.innVal.ok === true && c3.npcKeys.length === 3, 'ok=' + (c3.innVal && c3.innVal.ok) + ' problems=' + JSON.stringify(c3.innVal && c3.innVal.problems) + ' keys=' + JSON.stringify(c3.npcKeys));
    // ★[2026-12-15・宿の縮尺] 既定で宿 (眠れる猪亭) を銀の鹿亭と「完全に同じ縮尺」に。2 つの画面サイズで
    //   「人の倍率 1」「宿 zoom と銀の鹿亭 zoom の差 < 0.001」「主人公の描画の差 ≤ 1px」を測る。
    //   ⚠ 計画窓の実測と同条件: 390×844 (isMobile・hasTouch = compact) と 1280×800 (desktop = 非 compact)。
    //   ⚠ 測り終えたら縦画面 420×820 (他フェーズの前提) へ戻す。
    const sc390 = await measureScaleAt(page, 390, 844, true);
    check('(3-innbig-390) 既定で宿が銀の鹿亭と同縮尺 (390×844 compact): 人 1 倍 / zoom 差<0.001 / 主人公の描画差≤1px',
      sc390.spriteScale === 1 && sc390.silverZoom != null && sc390.innZoom != null &&
      Math.abs(sc390.innZoom - sc390.silverZoom) < 0.001 &&
      sc390.silverHeroW != null && sc390.innHeroW != null && Math.abs(sc390.innHeroW - sc390.silverHeroW) <= 1,
      JSON.stringify(sc390));
    const sc1280 = await measureScaleAt(page, 1280, 800, false);
    check('(3-innbig-1280) 既定で宿が銀の鹿亭と同縮尺 (1280×800 desktop): 人 1 倍 / zoom 差<0.001 / 主人公の描画差≤1px',
      sc1280.spriteScale === 1 && sc1280.silverZoom != null && sc1280.innZoom != null &&
      Math.abs(sc1280.innZoom - sc1280.silverZoom) < 0.001 &&
      sc1280.silverHeroW != null && sc1280.innHeroW != null && Math.abs(sc1280.innHeroW - sc1280.silverHeroW) <= 1,
      JSON.stringify(sc1280));
    await page.setViewport({ width: 420, height: 820 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);

    // §3b 御者: goblin-mine クリアで出る / 未クリアで出ない (フラグの反転)
    const c3b = await page.evaluate(() => {
      try { progress.cleared.delete('goblin-mine'); } catch (e) {}
      const off = window.__haiganeTV.coachShown();
      try { progress.cleared.add('goblin-mine'); } catch (e) {}
      const on = window.__haiganeTV.coachShown();
      return { off, on };
    });
    check('(3b) 御者は goblin-mine クリアで出る / 未クリアでは出ない', c3b.off === false && c3b.on === true, 'off=' + c3b.off + ' on=' + c3b.on);

    // §3c 依頼受け: synthetic の id が haigane-ch1 (罠L の配線)
    const c3c = await page.evaluate(() => {
      const s = window.__haiganeTV.buildSynthetic();
      return { id: s.id, target: s.target, recruit: s.recruit, campaign: s.__campaign };
    });
    check('(3c) 依頼受けの synthetic が id=haigane-ch1 / target=index.html / __campaign=haigane', c3c.id === 'haigane-ch1' && c3c.target === 'index.html' && c3c.campaign === 'haigane', JSON.stringify(c3c));

    /* ══════════ Phase 2: 第1話ダンジョン (index・synthetic で直行・既定 = 新 2 ノード) ══════════ */
    const graphBefore = graphWarns.length;   // ★[A6] 既定の腕の起動時 lint だけを切り出す
    const kick = await page.evaluate(() => {
      try { prepScenario = window.__haiganeTV.buildSynthetic(); regeneratePartyMembers(); departToScenario(); return { ok: true }; }
      catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    });
    check('(3c-depart) 宿の依頼受けから出発できた', kick.ok === true, 'err=' + (kick.err || ''));
    let landed = 'NONE';
    try { await page.waitForFunction("/index\\.html/.test(location.href) && typeof RUN !== 'undefined' && RUN && RUN.graph && typeof ENEMY_TYPES !== 'undefined' && typeof A2_EVENTS !== 'undefined'", { timeout: 40000 }); landed = page.url(); }
    catch (e) { landed = 'TIMEOUT ' + page.url(); }
    await sleep(400);

    const gE = await page.evaluate(() => {
      const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
      let nodeCount = -1, entry = null, bossNode = null, bossKind = null, slotTotal = 0;
      try {
        nodeCount = Object.keys(RUN.byId).length; entry = RUN.graph.entry; bossNode = RUN.bossNodeId;
        for (const id of Object.keys(RUN.byId)) {
          const md = RUN.byId[id].mapDef, rooms = (md && md.rooms) || [];
          for (const r of rooms) { slotTotal += (r.enemySlots || []).length; if (r.bossSlot) slotTotal += 1; }
          const bs = md && (md.bossSlot || (rooms.map(r => r.bossSlot).find(Boolean)));
          if (id === RUN.bossNodeId && bs) bossKind = bs.kind || bs[2] || null;
        }
      } catch (e) {}
      const wolf = ENEMY_TYPES.forestWolf, grash = ENEMY_TYPES.bugbearGrash;
      const a2 = A2_EVENTS['haigane-ch1'];
      return {
        scen: g(() => scenarioId, null), title: g(() => currentScenario.title, null),
        nodeCount, entry, bossNode, bossKind, slotTotal,
        wolf: wolf ? { ac: wolf.ac, hp: wolf.hp, disp: wolf.displaySize, boss: !!wolf.isBoss, ratio: !!wolf.bodyRatioX } : null,
        grash: grash ? { ac: grash.ac, hp: grash.hp, disp: grash.displaySize, boss: !!grash.isBoss, ratio: !!grash.bodyRatioX } : null,
        narr: g(() => (SCENARIO_NARRATIONS['haigane-ch1'] || []).length, 0),
        clearNar: g(() => (typeof currentScenario.clearNarration === 'string' && currentScenario.clearNarration.length > 20), false),
        a2: a2 ? { check: a2.check, dc: a2.dc, classes: String(a2.classes), fumble: !!a2.damageOnFumble } : null,
        cry: g(() => (Array.isArray(SPEECH_LINES['enemy.cry.forestWolf']) && Array.isArray(SPEECH_LINES['enemy.cry.bugbearGrash'])), false),
        tex: g(() => !!SCENARIO_TEX['haigane-ch1'], false),
      };
    });
    check('(0b) index 着地 / 既定 2 ノード / entry n0 / boss n1=bugbearGrash / 敵スロット > 0', /\/index\.html/.test(String(landed)) && gE.scen === 'haigane-ch1' && gE.nodeCount === 2 && gE.entry === 'n0' && gE.bossNode === 'n1' && gE.bossKind === 'bugbearGrash' && gE.slotTotal > 0, 'landed=' + landed + ' nodes=' + gE.nodeCount + ' entry=' + gE.entry + ' boss=' + gE.bossKind + ' slots=' + gE.slotTotal);

    /* ══ ★[項目3・§8 追加 A1〜A4/A6] 廃坑縮尺の 2 大部屋マップの受入 (既定 = 新 2 ノード) ══ */
    // A1: n0=a0big(33×22) / n1=a1big(39×23)・largeRoomSize() が両方で非 null (引きのズーム)
    const gA1 = await page.evaluate(() => {
      const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
      const pr = (typeof ROOM_PAINTINGS_DEF !== 'undefined') ? ROOM_PAINTINGS_DEF['haigane-ch1'] : null;
      const dim = (tb) => (Array.isArray(tb) ? { w: tb[3] - tb[1] + 1, h: tb[2] - tb[0] + 1 } : null);
      const a0 = pr ? pr.a0big : null, a1 = pr ? pr.a1big : null;
      const d0 = a0 ? dim(a0.tileBounds) : null, d1 = a1 ? dim(a1.tileBounds) : null;
      const pk = (id) => { try { return RUN.byId[id].mapDef.rooms[0].painting; } catch (e) { return null; } };
      const big = (d) => !!d && (d.w > 26 || d.h > 20);                    // ZOOM_LARGE_W=26 / ZOOM_LARGE_H=20
      return {
        n0key: (pk('n0') || {}).key, n1key: (pk('n1') || {}).key,
        d0, d1, big0: big(d0), big1: big(d1),
        liveLarge: g(() => isLargeRoomNow(), null),                        // 着地は n0 なので n0 の実測
      };
    });
    check('(A1-paint) n0=a0big(33×22) / n1=a1big(39×23)・両方が大部屋ズームの対象 / 着地 n0 で isLargeRoomNow()',
      gA1.n0key === 'a0big' && gA1.n1key === 'a1big' &&
      gA1.d0 && gA1.d0.w === 33 && gA1.d0.h === 22 && gA1.d1 && gA1.d1.w === 39 && gA1.d1.h === 23 &&
      gA1.big0 === true && gA1.big1 === true && gA1.liveLarge === true, JSON.stringify(gA1));

    // A2: MASK を 4 近傍 BFS (ROOM_PAINTINGS_DEF の blocked を直読み・sealRing の外周は除外)
    const gA2 = await page.evaluate(() => {
      const pr = (typeof ROOM_PAINTINGS_DEF !== 'undefined') ? ROOM_PAINTINGS_DEF['haigane-ch1'] : null;
      function bfs(def, startL, targets) {
        if (!def || !Array.isArray(def.blocked) || !def.blocked.length) return { ok: false, reason: 'no-blocked' };
        const g = def.blocked, H = g.length, W = g[0].length;
        const inside = (r, c) => r > 0 && r < H - 1 && c > 0 && c < W - 1;   // 外周 = sealRing が塞ぐ
        const walk = (r, c) => inside(r, c) && g[r][c] === '.';
        let total = 0; for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) if (g[r][c] === '.') total++;
        const seen = new Set(), key = (c, r) => c + ',' + r;
        const sc = startL[0], sr = startL[1], startWalk = walk(sr, sc);
        const q = []; if (startWalk) { q.push([sc, sr]); seen.add(key(sc, sr)); }
        while (q.length) { const cur = q.shift(), c = cur[0], r = cur[1];
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { const nc = c + d[0], nr = r + d[1];
            if (walk(nr, nc) && !seen.has(key(nc, nr))) { seen.add(key(nc, nr)); q.push([nc, nr]); } }); }
        const tgt = targets.map(t => ({ at: t, walk: walk(t[1], t[0]), reached: seen.has(key(t[0], t[1])) }));
        return { ok: true, W, H, total, reached: seen.size, isolated: total - seen.size, startWalk,
                 targets: tgt, allReached: startWalk && seen.size > 0 && (total - seen.size) === 0 && tgt.every(x => x.reached) };
      }
      // 絵ローカル [col,row]。起点/敵/出口は buildHaiganeCh1Run の global を tileBounds で引いた値。
      // a0big: 起点(1,11) / 出口の口(29,6) / 納屋前ゴブリン(3,5)(4,5)(5,6)。
      const a0 = bfs(pr && pr.a0big, [1, 11], [[29, 6], [3, 5], [4, 5], [5, 6]]);
      // a1big: 入場(2,10) / ボス=玉座の前(34,6) / 見張り(5,4)(7,5) / 狼の寝床(28,13) / 玉座前ゴブリン(32,7) /
      //        スネクの spot(14,9) / 檻の spot(15,2)。
      const a1 = bfs(pr && pr.a1big, [2, 10], [[34, 6], [5, 4], [7, 5], [28, 13], [32, 7], [14, 9], [15, 2]]);
      return { a0, a1 };
    });
    check('(A2-bfs-n0) a0big: 起点→出口の口+納屋前ゴブリン / 4 近傍 BFS で孤立 0',
      gA2.a0 && gA2.a0.ok && gA2.a0.allReached, JSON.stringify(gA2.a0));
    check('(A2-bfs-n1) a1big: 入場→玉座+見張り+狼+玉座前+スネク+檻 / 4 近傍 BFS で孤立 0',
      gA2.a1 && gA2.a1.ok && gA2.a1.allReached, JSON.stringify(gA2.a1));

    // A3: 敵 8 体 (goblin 6・forestWolf 1・bugbearGrash 1)・どの敵も起点から 6 タイル以上
    const gA3 = await page.evaluate(() => {
      const kinds = {}; let minDist = Infinity;
      for (const id of Object.keys(RUN.byId)) {
        const node = RUN.byId[id], rooms = (node.mapDef && node.mapDef.rooms) || [];
        const st = (node.mapDef && node.mapDef.start) || { tx: 36, ty: 13 };
        for (const r of rooms) {
          for (const s of (r.enemySlots || [])) { const k = s[2] || '?'; kinds[k] = (kinds[k] || 0) + 1;
            minDist = Math.min(minDist, Math.hypot(s[0] - st.tx, s[1] - st.ty)); }
          if (r.bossSlot) { const k = r.bossSlot[2] || r.bossSlot.kind || '?'; kinds[k] = (kinds[k] || 0) + 1;
            minDist = Math.min(minDist, Math.hypot(r.bossSlot[0] - st.tx, r.bossSlot[1] - st.ty)); }
        }
      }
      return { kinds, minDist: Math.round(minDist * 100) / 100 };
    });
    check('(A3-enemy) 敵 8 体 (goblin 6 / forestWolf 1 / bugbearGrash 1)・最短でも起点から 6 タイル以上',
      gA3.kinds.goblin === 6 && gA3.kinds.forestWolf === 1 && gA3.kinds.bugbearGrash === 1 && gA3.minDist >= 6,
      JSON.stringify(gA3));

    // A4: カード24 = 檻イベント (haigane_cage・n1) の run が出す / カード26 = 玉座接近ラッチが出す
    const gA4c24 = await page.evaluate(() => {
      const H = window.DFHandout; try { localStorage.removeItem('dragonfighters.handout.collected'); } catch (e) {}
      haiganeShownOnce.clear(); H._resetSeen();
      const ev = (typeof NODE_EVENTS !== 'undefined') ? NODE_EVENTS.find(e => e.key === 'haigane_cage') : null;
      let fired = false;
      if (ev && typeof ev.run === 'function') { try { ev.run(ev); fired = true; } catch (e) {} }
      const card24 = H.collected().indexOf(24) >= 0 || haiganeShownOnce.has(24);
      try { H.close(); } catch (e) {}
      return { hasEv: !!ev, nodeId: ev ? ev.nodeId : null, fired, card24 };
    });
    check('(A4-card24) 檻イベント haigane_cage (n1) の run がカード24 を出す (札帖に記録)',
      gA4c24.hasEv === true && gA4c24.nodeId === 'n1' && gA4c24.card24 === true, JSON.stringify(gA4c24));
    const gA4c26 = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const H = window.DFHandout; try { localStorage.removeItem('dragonfighters.handout.collected'); } catch (e) {}
      haiganeShownOnce.clear(); H._resetSeen();
      const savedNode = currentNodeId, savedLatch = bossApproachLatched, savedN = enemies.length;
      // 玉座に詰めた瞬間を作る: ボス扱いの敵を主人公の足元へ 1 体・ボスノードへ移す・ラッチ未了・戦闘外
      enemies.push({ alive: true, def: { isBoss: true, displaySize: 96 }, x: playerX, y: playerY });
      currentNodeId = RUN.bossNodeId; bossApproachLatched = false; window.__inBossRoom = false;
      encounterActive = false; encounterRunning = false; window.__autoplay = 0;
      const large = (function () { try { return isLargeRoomNow(); } catch (e) { return null; } })();
      const latched = latchBossApproachIfReached();
      await sleep(40);
      const card26 = H.collected().indexOf(26) >= 0 || haiganeShownOnce.has(26);
      while (enemies.length > savedN) enemies.pop();                 // 後始末
      currentNodeId = savedNode; bossApproachLatched = savedLatch;
      try { H.close(); } catch (e) {}
      return { large, latched, card26 };
    });
    check('(A4-card26) 玉座接近でボス扱いになった瞬間 (latchBossApproachIfReached) がカード26 を出す',
      gA4c26.latched === true && gA4c26.card26 === true, JSON.stringify(gA4c26));

    // A6: 既定の腕の起動時 [graph] lint error 0 (名指しの 3 コード)
    const dGraph = graphWarns.slice(graphBefore);
    const lintBad = dGraph.filter(w => /graph-painting-aspect|graph-gate-not-floor|graph-dir-mismatch/.test(w));
    check('(A6-lint) 既定の腕の起動時 lint error 0 (graph-painting-aspect / graph-gate-not-floor / graph-dir-mismatch)',
      lintBad.length === 0, lintBad.length ? lintBad.join(' | ') : (dGraph.length + ' 件の [graph] ログに名指し 3 コードなし'));
    check('(0b-enemy) forestWolf (AC13 HP11 中型) / bugbearGrash (AC16 HP45 ボス)・両者 bodyRatio 無し', !!gE.wolf && !!gE.grash && gE.wolf.ac === 13 && gE.wolf.hp === 11 && gE.wolf.boss === false && !gE.wolf.ratio && gE.grash.ac === 16 && gE.grash.hp === 45 && gE.grash.boss === true && !gE.grash.ratio && gE.grash.disp < 176, 'wolf=' + JSON.stringify(gE.wolf) + ' grash=' + JSON.stringify(gE.grash));
    check('(4a) 開幕の語り 4 行 / クリア締め固有文あり / タイトル=狼煙の村 / SCENARIO_TEX 解決', gE.narr === 4 && gE.clearNar === true && gE.title === '狼煙の村' && gE.tex === true, 'narr=' + gE.narr + ' clear=' + gE.clearNar + ' title=' + gE.title + ' tex=' + gE.tex);
    check('(4-a2) A2 = stealth / DC12 / rogue / damageOnFumble=false (無罰)', gE.a2 && gE.a2.check === 'stealth' && gE.a2.dc === 12 && gE.a2.classes === 'rogue' && gE.a2.fumble === false, JSON.stringify(gE.a2));
    check('(4d-cry) 鳴き声 (enemy.cry) が forestWolf / bugbearGrash の 2 体に在る', gE.cry === true, 'cry=' + gE.cry);

    // §3d ダンジョン内のカード: 戦闘中/autoplay は札帖に記録のみ・1 枚 1 回。haiganeShowCard を直接たたく。
    const c3d = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const H = window.DFHandout;
      try { localStorage.removeItem('dragonfighters.handout.collected'); } catch (e) {}
      haiganeShownOnce.clear(); H._resetSeen();
      // A: 戦闘中 → 出さず記録だけ
      encounterActive = true; encounterRunning = false; window.__autoplay = 0;
      haiganeShowCard(13);
      await sleep(40);
      const combatBackdrop = !!document.querySelector('.dfhoBackdrop');
      const recorded13 = H.collected().indexOf(13) >= 0;
      // B: 戦闘外・autoplay なし → 出す
      encounterActive = false; encounterRunning = false; window.__autoplay = 0;
      haiganeShowCard(26);
      await sleep(60);
      const idleBackdrop = !!document.querySelector('.dfhoBackdrop');
      // C: 同じカードを再度叩いても二重に出ない (haiganeShownOnce)
      H.close(); await sleep(20);
      haiganeShowCard(26);
      await sleep(40);
      const secondBackdrop = !!document.querySelector('.dfhoBackdrop');
      H.close();
      return { combatBackdrop, recorded13, idleBackdrop, secondBackdrop };
    });
    check('(3d-combat) 戦闘中は出さず札帖に記録だけ (罠N)', c3d.combatBackdrop === false && c3d.recorded13 === true, 'backdrop=' + c3d.combatBackdrop + ' recorded13=' + c3d.recorded13);
    check('(3d-show) 戦闘外ではカードが出る / 2 回目は出ない (1 枚 1 回)', c3d.idleBackdrop === true && c3d.secondBackdrop === false, 'idle=' + c3d.idleBackdrop + ' second=' + c3d.secondBackdrop);

    // §6 恒等: カードの器が Math.random を引かない (show + openBook の間 0 回)。
    const c6 = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const H = window.DFHandout;
      const _r = Math.random; let n = 0;
      Math.random = function () { n++; return _r(); };
      try {
        H._resetSeen(); H.show(17); await sleep(30); H.close();
        H.openBook(); await sleep(30); H.close();
      } finally { Math.random = _r; }
      return { draws: n };
    });
    check('(6) カードの器が Math.random を引かない (show + openBook の間 0 回)', c6.draws === 0, 'draws=' + c6.draws);

    // §4 帰還: 第1話からは眠れる猪亭 (tavern) へ戻す (dfReturnPage が印を立てる)
    const c4r = await page.evaluate(() => {
      try { sessionStorage.removeItem('dragonfighters.haiganeReturn'); } catch (e) {}
      try { sessionStorage.setItem('dragonfighters.currentScenario', 'haigane-ch1'); } catch (e) {}
      const dest = dfReturnPage();
      const mark = (function () { try { return sessionStorage.getItem('dragonfighters.haiganeReturn'); } catch (e) { return null; } })();
      return { dest, mark };
    });
    check('(4-return) 第1話の帰還先は tavern.html・宿を開き直す印 (haiganeReturn=1) が立つ', c4r.dest === 'tavern.html' && c4r.mark === '1', JSON.stringify(c4r));

    await sleep(300);
    check('(Z-index) index でページ例外 0', pageerr.length === 0, pageerr.length ? JSON.stringify(pageerr) : 'none');

    /* ══════════ Phase 2b: ?haiganemap=0 で旧 3 ノードへ戻る (§8 追加 A5・両腕の反転) ══════════
     *   ⚠ 宿から入ると ?haiganemap=0 は index へ自動で渡らないので、synthetic の target を書き換えて
     *      index.html?haiganemap=0 を直起動する (依頼書 §7)。departToScenario は target が ? を含むとき & で継ぐ。 */
    await page.goto('http://localhost:' + PORT + '/' + TAV(), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("window.__haiganeTV && typeof departToScenario === 'function' && typeof regeneratePartyMembers === 'function'", { timeout: 20000 });
    await sleep(200);
    const kick0 = await page.evaluate(() => {
      try {
        prepScenario = window.__haiganeTV.buildSynthetic();
        prepScenario.target = 'index.html?haiganemap=0';
        regeneratePartyMembers(); departToScenario(); return { ok: true };
      } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    });
    check('(A5-depart) ?haiganemap=0 で出発できた', kick0.ok === true, 'err=' + (kick0.err || ''));
    let landed0 = 'NONE';
    try { await page.waitForFunction("/haiganemap=0/.test(location.href) && typeof RUN !== 'undefined' && RUN && RUN.graph && typeof ROOM_PAINTINGS_DEF !== 'undefined'", { timeout: 40000 }); landed0 = page.url(); }
    catch (e) { landed0 = 'TIMEOUT ' + page.url(); }
    await sleep(400);
    const g5 = await page.evaluate(() => {
      const paint = (id) => { try { return RUN.byId[id].mapDef.rooms[0].painting; } catch (e) { return null; } };
      let nodeCount = -1, entry = null, bossNode = null, bossKind = null;
      try {
        nodeCount = Object.keys(RUN.byId).length; entry = RUN.graph.entry; bossNode = RUN.bossNodeId;
        const bn = RUN.byId[bossNode].mapDef.rooms.find(r => r.bossSlot);
        bossKind = bn && bn.bossSlot ? (bn.bossSlot[2] || bn.bossSlot.kind) : null;
      } catch (e) {}
      const cageEv = (typeof NODE_EVENTS !== 'undefined') ? NODE_EVENTS.find(e => e.key === 'haigane_cage') : null;
      return { off: (typeof HAIGANE_MAP_OFF !== 'undefined') ? HAIGANE_MAP_OFF : null,
               nodeCount, entry, bossNode, bossKind,
               p0: (paint('n0') || {}).key, p1: (paint('n1') || {}).key, p2: (paint('n2') || {}).key,
               hasCage: !!cageEv };
    });
    check('(A5-struct) ?haiganemap=0 で 3 ノード / entry n0 / boss n2=bugbearGrash / HAIGANE_MAP_OFF=true',
      /\/index\.html/.test(String(landed0)) && g5.off === true && g5.nodeCount === 3 && g5.entry === 'n0' && g5.bossNode === 'n2' && g5.bossKind === 'bugbearGrash',
      'landed=' + landed0 + ' ' + JSON.stringify(g5));
    check('(A5-paint) 旧 n0big / n1big / n2big に戻る (a0big/a1big は使われない)',
      g5.p0 === 'n0big' && g5.p1 === 'n1big' && g5.p2 === 'n2big', JSON.stringify([g5.p0, g5.p1, g5.p2]));
    // 旧経路では檻イベントを張らない (カード24 は commitExit n1→n2) / ボス接近ラッチでカード26 を出さない (toId==="n2" 側)
    const g5card = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const H = window.DFHandout; try { localStorage.removeItem('dragonfighters.handout.collected'); } catch (e) {}
      haiganeShownOnce.clear(); H._resetSeen();
      const savedNode = currentNodeId, savedLatch = bossApproachLatched, savedN = enemies.length;
      enemies.push({ alive: true, def: { isBoss: true, displaySize: 96 }, x: playerX, y: playerY });
      currentNodeId = RUN.bossNodeId; bossApproachLatched = false; window.__inBossRoom = false;
      encounterActive = false; encounterRunning = false; window.__autoplay = 0;
      const latched = latchBossApproachIfReached();      // 旧 n2 は 24×16 の小部屋 = isLargeRoomNow() false → ラッチしない
      await sleep(40);
      const card26 = H.collected().indexOf(26) >= 0 || haiganeShownOnce.has(26);
      while (enemies.length > savedN) enemies.pop();
      currentNodeId = savedNode; bossApproachLatched = savedLatch;
      try { H.close(); } catch (e) {}
      return { latched, card26 };
    });
    check('(A5-cards) 旧経路は檻イベントを張らず / ボス接近でカード26 を出さない (toId===n2 側へ)',
      g5.hasCage === false && g5card.card26 === false, 'hasCage=' + g5.hasCage + ' card26=' + g5card.card26 + ' latched=' + g5card.latched);

    /* ══════════ Phase 3: 保存 (tavern・consumeResult を勝ち/負けで通す) ══════════ */
    // (4-save) 勝ち: campaign に選択結果 + cleared に haigane-ch1
    await page.evaluate(() => {
      try { localStorage.removeItem('dragonfighters.campaign.haigane'); } catch (e) {}
      sessionStorage.setItem('dragonfighters.lastResult', JSON.stringify(
        { scenarioId: 'haigane-ch1', scenarioTitle: '狼煙の村', cleared: true, campaign: 'haigane', choices: { sparedSnek: true } }));
    });
    // ⚠ Phase 2 で index.html に居るので reload ではなく tavern へ goto (consumeResult を通す)。
    await page.goto('http://localhost:' + PORT + '/' + TAV(), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("window.__haiganeTV && typeof progress !== 'undefined'", { timeout: 20000 });
    await sleep(200);
    const c4s = await page.evaluate(() => {
      const camp = window.__haiganeTV.loadCampaign();
      const ch = camp && camp.choices ? camp.choices['haigane-ch1'] : null;
      return { spared: ch ? ch.sparedSnek : null, cleared: (function () { try { return progress.cleared.has('haigane-ch1'); } catch (e) { return null; } })() };
    });
    check('(4-save) 勝ちで campaign.haigane にスネク見逃しが残る + cleared に haigane-ch1', c4s.spared === true && c4s.cleared === true, JSON.stringify(c4s));

    // (4-loss) 負け: campaign に書かない
    await page.evaluate(() => {
      try { localStorage.removeItem('dragonfighters.campaign.haigane'); } catch (e) {}
      sessionStorage.setItem('dragonfighters.lastResult', JSON.stringify(
        { scenarioId: 'haigane-ch1', scenarioTitle: '狼煙の村', defeated: true, cleared: false, campaign: 'haigane', choices: { sparedSnek: true } }));
    });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("window.__haiganeTV", { timeout: 20000 });
    await sleep(200);
    const c4l = await page.evaluate(() => {
      const camp = window.__haiganeTV.loadCampaign();
      const ch = camp && camp.choices ? camp.choices['haigane-ch1'] : null;
      return { written: !!ch };
    });
    check('(4-loss) 負けでは campaign に書かない (consumeResult の勝ち限定)', c4l.written === false, 'written=' + c4l.written);

    /* ══════════ Phase 4: ?haigane=0 で御者も宿も無い ══════════ */
    await page.goto('http://localhost:' + PORT + '/' + TAV('&haigane=0'), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("window.__haiganeTV", { timeout: 20000 });
    const c4b = await page.evaluate(() => ({ enabled: window.__haiganeTV.enabled(), coach: window.__haiganeTV.coachShown(), inn: window.__haiganeTV.openInn() }));
    check('(4b) ?haigane=0 で長編ごと無効 (御者も宿も出ない)', c4b.enabled === false && c4b.coach === false && c4b.inn === false, JSON.stringify(c4b));

    /* ══════════ Phase 5: ?handout=0 でカードが出ない (札帖は空のまま開く) ══════════ */
    await page.goto('http://localhost:' + PORT + '/' + 'tavern.html?dev=1&recruittalk=0&handout=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("window.DFHandout", { timeout: 20000 });
    const c5 = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const H = window.DFHandout;
      const enabled = H.isEnabled();
      const shown = H.show(23);
      await sleep(40);
      const bd = !!document.querySelector('.dfhoBackdrop');
      H.openBook();
      await sleep(40);
      const got = document.querySelectorAll('.dfhoBook .dfhoSlot.got').length;
      H.close();
      return { enabled, shown, bd, got, collected: H.collected().length };
    });
    check('(1-handout) ?handout=0 で器は無効・カードが出ない・札帖は空のまま開く', c5.enabled === false && c5.shown === false && c5.bd === false && c5.got === 0 && c5.collected === 0, JSON.stringify(c5));

    /* ══════════ Phase 5b: ?innbig=0 で宿は v2 のまま人は 1 倍 (96px) へ戻る (撤退スイッチ・項目5) ══════════
     *   ⚠ Phase 4 の ?haigane=0 が sessionStorage に "無効" を焼くので、ここは ?haigane=1 で長編を開き直す。 */
    await page.goto('http://localhost:' + PORT + '/' + TAV('&haigane=1&innbig=0'), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("window.__haiganeTV && window.MAP_WALK && window.NPC_CROWD", { timeout: 20000 });
    const c5b = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      let opened = false; try { opened = !!window.__haiganeTV.openInn(); } catch (e) {}
      await sleep(250);
      let heroW = null, npcW = null, dims = null;
      try { const h = document.querySelector('#haiganeInnViewport .mwHero'); heroW = h ? parseFloat(h.style.width) : null; } catch (e) {}
      try { const nn = document.querySelector('#haiganeInnViewport .mwNpc'); npcW = nn ? parseFloat(nn.style.width) : null; } catch (e) {}
      try { const m = window.__haiganeTV.map; dims = { COLS: m.COLS, ROWS: m.ROWS, TILE: m.TILE }; } catch (e) {}
      try { window.__haiganeTV.closeInn(); } catch (e) {}
      return { opened, heroW, npcW, dims };
    });
    check('(5b-innbig0) ?innbig=0 で宿は v2 (15×10・TILE96) のまま人は 1 倍 (96px) へ戻る',
      c5b.opened === true && c5b.heroW === 96 && c5b.npcW === 96 && !!c5b.dims && c5b.dims.COLS === 15 && c5b.dims.ROWS === 10 && c5b.dims.TILE === 96, JSON.stringify(c5b));

    /* ══════════ Phase 5c: ?innfit=0 で 12/14 の姿へ戻る (撤退スイッチ・項目2) ══════════
     *   既定は人 1 倍・insets あり (銀の鹿亭と同縮尺) だが、?innfit=0 では 12/14 の中身 =
     *   spriteScale=2 (主人公/村人の描画 192px) + insets 無しの広い倍率へ 1 バイトも変えず戻る。
     *   ⚠ Phase 4 の ?haigane=0 が sessionStorage に焼くので ?haigane=1 で開き直す。 */
    await page.goto('http://localhost:' + PORT + '/' + TAV('&haigane=1&innfit=0'), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction("window.__haiganeTV && window.MAP_WALK && window.NPC_CROWD", { timeout: 20000 });
    const c5c = await page.evaluate(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      let opened = false; try { opened = !!window.__haiganeTV.openInn(); } catch (e) {}
      await sleep(250);
      let heroW = null, npcW = null, dims = null;
      try { const h = document.querySelector('#haiganeInnViewport .mwHero'); heroW = h ? parseFloat(h.style.width) : null; } catch (e) {}
      try { const nn = document.querySelector('#haiganeInnViewport .mwNpc'); npcW = nn ? parseFloat(nn.style.width) : null; } catch (e) {}
      try { const m = window.__haiganeTV.map; dims = { COLS: m.COLS, ROWS: m.ROWS, TILE: m.TILE }; } catch (e) {}
      try { window.__haiganeTV.closeInn(); } catch (e) {}
      return { opened, heroW, npcW, dims };
    });
    check('(5c-innfit0) ?innfit=0 で 12/14 の姿 (spriteScale=2 → 主人公/村人の描画 192px・v2 のまま)',
      c5c.opened === true && c5c.heroW === 192 && c5c.npcW === 192 && !!c5c.dims && c5c.dims.COLS === 15 && c5c.dims.ROWS === 10 && c5c.dims.TILE === 96, JSON.stringify(c5c));

  } catch (e) {
    check('(FATAL) 例外なく通し', false, String((e && e.message) || e));
  } finally {
    await browser.close();
  }
  return results;
}

/* 変異 1 本を単独で流したとき、予告した赤が「全部」出たか。1 本でも欠ければ ok=false。 */
function redVerdict(name, res) {
  const expect = (MUTATIONS[name].expect || []);
  const seen = expect.filter(x => res.some(r => !r.ok && r.name.indexOf(x) === 0));
  const missing = expect.filter(x => seen.indexOf(x) < 0);
  return { name, expect, seen, missing, ok: missing.length === 0 };
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  let srv;
  try { srv = await startServer(PORT); }
  catch (e) { console.error('[vh] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  console.log('[vh] serving ' + ROOT + '  :' + PORT + (NEGATIVE ? '  (NEGATIVE)' : ONLY_MUT ? ('  (mutate ' + ONLY_MUT + ')') : ''));

  // §0 静的検査 (罠E/ANCHOR) は本番非依存なので 1 回でよい。
  const statics = staticChecks();
  const staticFail = statics.filter(r => !r.ok);

  /* ══ --negative: 変異を 1 本ずつ別起動で流し、予告の赤が 1 本でも欠けたら exit 1 ══ */
  if (NEGATIVE) {
    const names = (SUBSET.length ? SUBSET : Object.keys(MUTATIONS)).filter(n => MUTATIONS[n]);
    if (SUBSET.length) console.log('[vh] --subset: ' + names.join(',') + ' のみ流す (下見)');
    const verdicts = [];
    for (const name of names) {
      CURRENT_MUT = name;
      const m = MUTATIONS[name];
      console.log('\n── 変異 ' + name + ' を単独で流す (' + m.why + ') ──');
      const res = await runPass(puppeteer, browserPath);
      const v = redVerdict(name, res);
      verdicts.push(v);
      console.log('  [' + name + '] 予告 ' + v.expect.join(',') + ' / 赤 ' + (v.seen.join(',') || '(なし)') +
        (v.ok ? '  ✓' : '  ★欠け ' + v.missing.join(',')));
    }
    srv.close();
    console.log('\n══ --negative 総括 (変異を 1 本ずつ) ══');
    for (const v of verdicts) console.log('  ' + (v.ok ? 'OK ' : 'NG ') + v.name + '  予告=' + v.expect.join(',') + '  赤=' + (v.seen.join(',') || '(なし)') + (v.ok ? '' : '  欠け=' + v.missing.join(',')));
    console.log('  罠E/ANCHOR 装置: ' + (staticFail.length === 0 ? 'clean' : 'FAIL ' + staticFail.map(r => r.name).join(',')));
    const bad = verdicts.filter(v => !v.ok);
    const exitBad = bad.length > 0 || staticFail.length > 0;
    console.log('  → ' + (exitBad
      ? ('赤の欠けた変異 ' + bad.length + ' 本' + (staticFail.length ? ' + 装置赤 ' + staticFail.length : '') + ' = exit 1')
      : ('全 ' + verdicts.length + ' 本が予告どおり赤 = exit 0')));
    process.exit(exitBad ? 1 : 0);
  }

  /* ══ 素 or --mutate 1 本 ══ */
  CURRENT_MUT = ONLY_MUT || null;
  const res = await runPass(puppeteer, browserPath);
  srv.close();
  const all = statics.concat(res);
  const pass = all.filter(r => r.ok).length, total = all.length;
  console.log('\n  ' + pass + '/' + total + (pass === total ? '  PASSED   FAILED 0' : '  FAILED ' + (total - pass)));
  if (ONLY_MUT) {
    const v = redVerdict(ONLY_MUT, res);
    console.log('  [mutate ' + ONLY_MUT + '] 予告した赤 ' + v.expect.join(',') + ' / 実際に赤 ' + (v.seen.join(',') || '(なし)') + (v.ok ? '  ✓' : '  ★欠け ' + v.missing.join(',')));
    process.exit(v.ok ? 0 : 1);
  }
  process.exit(pass === total ? 0 : 1);
})();
