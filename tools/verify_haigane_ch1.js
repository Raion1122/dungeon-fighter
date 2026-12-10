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
 * ★ §8 からの読み替え (項目4 の実装に合わせる・依頼書 §12-4(d)):
 *    ・カード13 (牙の洞窟) は **n1 入場** で出す (n0 は燃える納屋なので絵と整合させ移動した)。
 *    ・入口の隠密 A2 は **n0** (A2_EVENTS は RUN.graph.entry 固定)。
 *    ・グラッシュ (bugbearGrash) は HP45 (台本 27 にボス補正)。
 *
 * 節:
 *   §0 装置   … DFHandout / __haiganeTV / 宿の onNpcTap フックが 1 回以上捉えている (空振り永久緑を防ぐ) /
 *               カタログ 27 件は本番の実体から引く (写経でない) / 3 ノードが組み上がり敵 > 0 / pageerror 0 /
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
 *   index.html / tavern.html / js/handout-cards.js の 3 本を凍結して、変異はこの 3 本にだけ乗る。 */
const FROZEN = ['index.html', 'tavern.html', 'js/handout-cards.js'];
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
  page.on('pageerror', (e) => { if (pageerr.length < 10) pageerr.push(e.message); });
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
      const c23 = H ? H.get(23) : null;
      return {
        hasH: !!H, hasTV: !!window.__haiganeTV, enabled: H ? H.isEnabled() : null,
        catN: cat ? cat.length : -1, withArt,
        say23: (c23 && Array.isArray(c23.say)) ? c23.say.length : -1,
        tvEnabled: window.__haiganeTV ? window.__haiganeTV.enabled() : null,
      };
    });
    check('(0a) DFHandout / __haiganeTV が露出・器が有効', g0.hasH && g0.hasTV && g0.enabled === true && g0.tvEnabled === true, JSON.stringify(g0));
    check('(0c) カタログ 27 件 (本番の実体) / 絵つき 9 枚 / マレン (23) の噂 4 本', g0.catN === 27 && g0.withArt === 9 && g0.say23 === 4, 'catN=' + g0.catN + ' art=' + g0.withArt + ' say23=' + g0.say23);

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
          window.__mwCreateSpy.push({ id: vid, hasTap: typeof (opts && opts.onNpcTap) === 'function' });
        } catch (e) {}
        return orig.apply(this, arguments);
      };
      // 宿を開く (宿の create が走る)
      let innOpened = false;
      try { innOpened = !!window.__haiganeTV.openInn(); } catch (e) {}
      await sleep(250);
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
      return { innOpened, plazaOpened, innEntry, plazaEntry, marenFound: !!maren, cardAfterTap: !!cardBd, tap0, tap1,
               npcKeys: Array.from(document.querySelectorAll('#haiganeInnViewport .mwNpc')).map(e => e.getAttribute('data-mw-npc')) };
    });
    check('(3-innhook) 宿の map-walk に onNpcTap フックが在る', !!c3.innEntry && c3.innEntry.hasTap === true, 'innEntry=' + JSON.stringify(c3.innEntry));
    check('(3-plazahook) 闇市の呼び口には onNpcTap を渡していない (罠H 非退行)', !!c3.plazaEntry && c3.plazaEntry.hasTap === false, 'plazaEntry=' + JSON.stringify(c3.plazaEntry) + ' opened=' + c3.plazaOpened);
    check('(3-tap) 宿で村人 (マレン) をタップするとカードが出る + 検証シームが捉える', c3.cardAfterTap === true && c3.tap1 > c3.tap0, 'card=' + c3.cardAfterTap + ' tap=' + c3.tap0 + '→' + c3.tap1 + ' keys=' + JSON.stringify(c3.npcKeys));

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

    /* ══════════ Phase 2: 第1話ダンジョン (index・synthetic で直行) ══════════ */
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
    check('(0b) index 着地 / 3 ノード / entry n0 / boss n2=bugbearGrash / 敵スロット > 0', /\/index\.html/.test(String(landed)) && gE.scen === 'haigane-ch1' && gE.nodeCount === 3 && gE.entry === 'n0' && gE.bossNode === 'n2' && gE.bossKind === 'bugbearGrash' && gE.slotTotal > 0, 'landed=' + landed + ' nodes=' + gE.nodeCount + ' entry=' + gE.entry + ' boss=' + gE.bossKind + ' slots=' + gE.slotTotal);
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
