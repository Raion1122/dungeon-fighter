#!/usr/bin/env node
/*
 * probe_wreck_exit_hint.js — 近海の難破船 (sea-wreck) n0 東端の出口ヒントが、知覚判定の結果に
 *   関係なく**著者指定の情景文**を常に出すことを、本番コードパス (buildExitHint) で確かめる。
 *
 *   背景: n1 は boss ノードなので、知覚ロールの失敗/ファンブルでは既定表の boss.vague
 *   「空気が冷たい」が勝ち、著者の「破れた甲板の奥、船倉へ続く闇が口を開けている」が出なかった。
 *   2026-11-29 に hint.always を足して「扉の張り紙 (シーンチェンジの演出)」= perception-gate を
 *   迂回する契約を追加した。
 *
 *   測り方: dev シーム window.__graphRun.reveal(tier,'n0') で 4 段 (crit/success/fail/fumble) を
 *   決定論的に作り、hints('n0').byExit.n1 を読む。矢印もダイアログも同じ byExit を読むので、
 *   ここが正しければ両方正しい (hintForExit / exitChoiceLabel / 羊皮紙 renderer の共通の読み口)。
 *
 *   ★負のコントロール: orc-fort n0→n1 (always 無しの著者 hint「荒々しい声が聞こえる」) は
 *   従来どおり失敗で vague「何かの気配がする」へ落ちる = always の効果が sea-wreck に限定されている証明。
 *
 * 使い方: node tools/probe_wreck_exit_hint.js [--headful] [--port 10781]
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
const PORT = parseInt(arg('port', '10781'), 10);

const AUTHORED = '破れた甲板の奥、船倉へ続く闇が口を開けている';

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
const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? '  PASS' : '  FAIL') + ' ' + name + (detail ? '  — ' + detail : ''));
}

async function bootScenario(browser, scenId, errs, query) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  page.on('console', m => {
    const t = m.text();
    if (m.type() === 'error' && !/Failed to load resource/i.test(t)) errs.push('CONSOLE ' + t);
  });
  // 内蔵グラフ (buildScenarioRun) で起動させる: 生成クエストではない素の scenarioId を据える。
  await page.evaluateOnNewDocument((sid) => {
    try {
      [localStorage, sessionStorage].forEach((s) => {
        Object.keys(s).forEach((k) => { if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k); });
      });
      localStorage.setItem('dragonfighters.prologueSeen', '1');
      localStorage.setItem('dragonfighters.xp', '45000');
      sessionStorage.setItem('dragonfighters.currentScenario', sid);
    } catch (e) {}
  }, scenId);
  // ?diag=1 で dev シーム (window.__graphRun) を解錠。内蔵グラフは graphtest を付けない。
  const q = query || '?diag=1';
  await page.goto('http://localhost:' + PORT + '/index.html' + q, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof mapData !== 'undefined' && window.__graphRun", { timeout: 25000 });
  return page;
}

async function hintsFor(page, nodeId, exitTo) {
  return await page.evaluate(async (nodeId, exitTo) => {
    const g = window.__graphRun;
    const out = { active: g.active(), rawAlways: null, rawText: null, byTier: {} };
    // 生のグラフから hint.always が正規化 (graphInfo clone) を越えて届いているか
    const graph = g.graph();
    if (graph) {
      const n = graph.nodes.find(x => x.id === nodeId);
      const ex = n && (n.exits || []).find(e => e.to === exitTo);
      out.rawAlways = ex && ex.hint ? (ex.hint.always === true) : null;
      out.rawText = ex && ex.hint ? (ex.hint.text || null) : null;
    }
    for (const t of ['crit', 'success', 'fail', 'fumble']) {
      g.clearHints(nodeId);
      await g.reveal(t, nodeId);
      const hr = g.hints(nodeId);
      const h = hr && hr.byExit ? hr.byExit[exitTo] : null;
      out.byTier[t] = h ? { text: h.text, icon: h.icon, kind: h.kind, wrong: h.wrong, count: h.count } : null;
    }
    return out;
  }, nodeId, exitTo);
}

(async () => {
  const puppeteer = loadPuppeteer();
  const browserPath = findBrowser();
  const srv = await startServer(PORT);
  console.log('[drv] serving ' + ROOT + ' @ http://localhost:' + PORT);
  const profile = makeProfile('df_wreck_exit_hint_');
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: !HEADFUL,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', '--user-data-dir=' + profile],
  });
  const errs = [];
  try {
    // ── ① sea-wreck: always の付いた情景文は全 tier で常に出る ──────────────────
    console.log('[drv] 1 近海の難破船 (sea-wreck) n0→n1');
    const w = await bootScenario(browser, 'sea-wreck', errs);
    const W = await hintsFor(w, 'n0', 'n1');
    await w.close();
    check('(1a) 本番の sea-wreck 内蔵グラフで起動している', W.active === true, 'active=' + W.active);
    check('(1b) 生のグラフに著者 hint.text が届いている', W.rawText === AUTHORED, 'rawText="' + W.rawText + '"');
    check('(1c) ★graphInfo の clone を越えて hint.always=true が届いている', W.rawAlways === true, 'rawAlways=' + W.rawAlways);
    const tiers = ['crit', 'success', 'fail', 'fumble'];
    for (const t of tiers) {
      const h = W.byTier[t];
      check('(1d-' + t + ') ' + t + ': 著者の情景文がそのまま出る (既定表の vague に負けない)',
        h && h.text === AUTHORED, h ? '"' + h.text + '"' : 'null');
    }
    // 情景文は intel ではない = アイコン無し / kind=null / 誤情報フラグ無し / 体数 0
    for (const t of tiers) {
      const h = W.byTier[t];
      check('(1e-' + t + ') ' + t + ': 情景文は intel でない (icon="" kind=null wrong=false count=0)',
        h && h.icon === '' && h.kind === null && h.wrong === false && h.count === 0,
        h ? JSON.stringify({ icon: h.icon, kind: h.kind, wrong: h.wrong, count: h.count }) : 'null');
    }
    const uniform = tiers.every(t => W.byTier[t] && W.byTier[t].text === AUTHORED);
    check('(1f) ★4 段すべてで文面が同一 (「さっきと違う」が起きない固定演出)', uniform, '');

    // ── ② 負のコントロール: always 無しの著者 hint は従来どおり perception-gate される ──
    //   ?graphtest=1 の内蔵テストグラフ n0→n2 = 著者 hint「金属の匂いがする」(loot・always 無し)。
    //   成功では著者文が sure に勝ち、失敗では loot.vague「埃っぽい空気が流れてくる」へ落ちる。
    console.log('[drv] 2 ★負のコントロール: graphtest n0→n2 (著者 hint・always 無し)');
    const o = await bootScenario(browser, 'goblin-mine', errs, '?diag=1&graphtest=1');
    const O = await hintsFor(o, 'n0', 'n2');
    await o.close();
    check('(2a) graphtest グラフで起動し、n0→n2 に著者 hint がある (always 無し)',
      O.active === true && O.rawText === '金属の匂いがする' && O.rawAlways === false,
      'rawText="' + O.rawText + '" always=' + O.rawAlways);
    check('(2b) 成功: 著者 hint が sure 行に勝つ (従来の契約は不変)',
      O.byTier.success && O.byTier.success.text === '金属の匂いがする',
      O.byTier.success ? '"' + O.byTier.success.text + '"' : 'null');
    check('(2c) ★失敗: always 無しは vague へ落ち、著者文は出ない (gate 温存)',
      O.byTier.fail && O.byTier.fail.text !== '金属の匂いがする' && O.byTier.fail.icon === '' && O.byTier.fail.kind === null,
      O.byTier.fail ? '"' + O.byTier.fail.text + '"' : 'null');
  } catch (e) {
    check('致命的例外なく完走', false, String(e && e.stack || e));
  } finally {
    await browser.close();
    srv.close();
  }

  check('ページエラー 0 件', errs.length === 0, errs.slice(0, 4).join(' || '));
  const pass = results.filter(r => r.ok).length;
  console.log('\n[drv] ' + pass + '/' + results.length + ' PASS');
  process.exit(pass === results.length ? 0 : 1);
})();
