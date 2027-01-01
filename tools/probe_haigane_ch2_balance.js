#!/usr/bin/env node
/*
 * probe_haigane_ch2_balance.js — 長編「灰鐘の修道院」第2話の強さの測定 (依頼書 2027-01-01_haigane-ch2.md 7 章)。
 *   推奨 Lv4 (xp 6000)・4 人で、「戦う道」と「和解の道」を別々に N 回ずつ自動周回する。合否は付けず、表で見せる。
 *   probe_haigane_balance.js (1 話) の写し。⛔ 数値は一切変えない (計測のみ)。
 * ⭐ 差し替えるのはヴェラとの選択と説得の成否だけ。卵は約束する・箱の判定はサイコロのまま。
 *   毎回まっさらな記録から始める (経験値・持ち物を次の回へ持ち越さない)。
 * 使い方: node tools/probe_haigane_ch2_balance.js [--road fight|deal] [--tries 10] [--xp 6000] [--speed 30] [--max 700] [--port 10843]
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const makeProfile = require('./_pptr_profile');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
function arg(name, def) { const i = argv.indexOf('--' + name); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; }
const ROAD = arg('road', '');
const TRIES = parseInt(arg('tries', '10'), 10);
const XP = parseInt(arg('xp', '6000'), 10);
const SPEED = parseInt(arg('speed', '30'), 10);
const MAXS = parseInt(arg('max', '700'), 10);
const PORT = parseInt(arg('port', '10843'), 10);

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); } catch (e) {}
  if (process.env.PPTR_DIR) { try { return require(path.join(process.env.PPTR_DIR, 'node_modules', 'puppeteer-core')); } catch (e) {} }
  console.error('[drv] puppeteer-core が見つかりません'); process.exit(2);
}
function findBrowser() {
  const explicit = arg('browser', null);
  if (explicit) return explicit;
  for (const c of ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
                   'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
                   'C:/Program Files/Microsoft/Edge/Application/msedge.exe']) if (fs.existsSync(c)) return c;
  console.error('[drv] ブラウザが見つかりません'); process.exit(2);
}
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        const fp = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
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

// 起動のたびに記録を初期化し、必要な印だけを入れる (1 タブ 1 回)
function SEED(cfg) {
  try {
    if (sessionStorage.getItem('__dfH2Purged')) return;
    [localStorage, sessionStorage].forEach(s => Object.keys(s).forEach(k => {
      if (k.indexOf('dragonfighters.') === 0 || k.indexOf('df.') === 0) s.removeItem(k);
    }));
    localStorage.setItem('dragonfighters.prologueSeen', '1');
    localStorage.setItem('dragonfighters.cleared', JSON.stringify(cfg.cleared));
    localStorage.setItem('dragonfighters.xp', String(cfg.xp));
    sessionStorage.setItem('__dfH2Purged', '1');
  } catch (e) {}
}

const STEER = (deal) => {
  const ask = showCharChoice;
  showCharChoice = function (msg, c) {
    return msg.indexOf('話をしようじゃないか') >= 0 ? Promise.resolve(deal ? 1 : 0) : msg.indexOf('卵') >= 0 ? Promise.resolve(0) : ask.apply(this, arguments);
  };
  const roll = SkillCheck.resolveSkillCheck;
  SkillCheck.resolveSkillCheck = async function (k, dc) {
    if (k === 'persuasion') return { success: true, crit: false, fumble: false, total: dc + 1, dc: dc, rep: { name: 'probe' } };
    return roll.apply(this, arguments);
  };
  /* 残 HP は**勝った瞬間**の値 (勝利画面までの間に回復が入るため。1 話の測定と同じ読み方)。道中の一番減ったところも残す */
  const b = window.__bal = { n2: null, hpWin: null, heroLow: 1, allyLow: 1 };
  setInterval(() => {
    if (b.hpWin != null) return;
    b.heroLow = Math.min(b.heroLow, Math.max(0, hp) / maxHp);
    for (const a of allies) b.allyLow = Math.min(b.allyLow, a.alive ? Math.max(0, a.hp) / (a.maxHp || a.def.hp) : 0);
    if (dungeonCleared || gameOver) b.hpWin = Math.max(0, hp);
  }, 20);
};
const TICK = () => {
  const b = window.__bal;
  if (currentNodeId === 'n2' && !nodeBusy && b.n2 == null) b.n2 = enemies.filter(e => e.type === 'grayHandCultist').length;
  const shown = document.getElementById('resultOverlay');
  return { node: currentNodeId, over: gameOver, cleared: dungeonCleared, result: !!(shown && shown.classList.contains('show')),
           hp: b.hpWin == null ? Math.max(0, hp) : b.hpWin, heroLow: Math.round(100 * b.heroLow), allyLow: Math.round(100 * b.allyLow), fallen: allies.filter(a => !a.alive).length + (hp <= 0 ? 1 : 0), n: allies.length + 1,
           lv: getLevelFromXP(currentTotalXp), rounds: (RunChronicle.snapshot() || {}).rounds || 0, raid: b.n2 };
};
const avg = (a) => a.length ? Math.round(10 * a.reduce((x, y) => x + y, 0) / a.length) / 10 : '—';

(async () => {
  const puppeteer = loadPuppeteer();
  let srv;
  try { srv = await startServer(PORT); } catch (e) { console.error('[drv] ポート ' + PORT + ' を開けません: ' + e.message); process.exit(2); }
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio',
           '--autoplay-policy=no-user-gesture-required', '--user-data-dir=' + makeProfile('df_haigane2b_')] });
  const table = [];
  try {
    for (const road of (ROAD ? [ROAD] : ['fight', 'deal'])) {
      const label = road === 'deal' ? '和解の道' : '戦う道', rows = [];
      console.log('\n── ' + label + '  xp=' + XP + ' ' + TRIES + ' 回 ──');
      for (let i = 1; i <= TRIES; i++) {
        const ctx = await (browser.createBrowserContext ? browser.createBrowserContext() : browser.createIncognitoBrowserContext());
        const page = await ctx.newPage();
        page.on('pageerror', e => console.log('  [pageerror] ' + e.message));
        await page.setViewport({ width: 1280, height: 860 });
        await page.evaluateOnNewDocument(SEED, { cleared: ['goblin-mine', 'haigane-ch1'], xp: XP });
        await page.goto('http://localhost:' + PORT + '/tavern.html?autoplay=' + SPEED + '&dev=1&recruittalk=0&handout=0', { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForFunction("typeof departToScenario === 'function' && window.__haiganeTV && window.__haiganeTV.buildSynthetic", { timeout: 30000 });
        await sleep(300);
        await page.evaluate(() => { prepScenario = window.__haiganeTV.buildSynthetic('haigane-ch2'); regeneratePartyMembers(); departToScenario(); });
        await page.waitForFunction("typeof mapData !== 'undefined' && typeof heroAI === 'function' && typeof HAIGANE2_EVENTS !== 'undefined'", { timeout: 60000 });
        await page.evaluate(STEER, road === 'deal');
        const t0 = Date.now(); let t = {};
        while ((Date.now() - t0) / 1000 < MAXS) { await sleep(500); try { t = await page.evaluate(TICK); } catch (e) { continue; } if (t.over || t.result) break; }
        const out = t.result && t.cleared ? 'クリア' : t.over ? '全滅' : '時間切れ', sec = Math.round((Date.now() - t0) / 1000);
        rows.push(Object.assign({ out, sec }, t));
        console.log('  [' + i + '/' + TRIES + '] ' + out + '  Lv' + t.lv + '  残HP ' + t.hp + '  倒れ ' + t.fallen + '/' + t.n + '  ラウンド ' + t.rounds + '  来襲 ' + t.raid + ' 体  場面 ' + t.node + '  一番減ったとき 主人公 ' + t.heroLow + '%・仲間 ' + t.allyLow + '% ' + '  ' + sec + 's');
        await ctx.close();
      }
      const win = rows.filter(r => r.out === 'クリア');
      table.push('  ' + label + '  クリア ' + win.length + '/' + rows.length + '  全滅 ' + rows.filter(r => r.out === '全滅').length + '  時間切れ ' + rows.filter(r => r.out === '時間切れ').length
        + '  平均残HP ' + avg(rows.map(r => r.hp)) + '  一番減ったときの平均 主人公 ' + avg(rows.map(r => r.heroLow)) + '%・仲間 ' + avg(rows.map(r => r.allyLow)) + '%  平均倒れ人数 ' + avg(rows.map(r => r.fallen)) + '  (誰か倒れた回 ' + rows.filter(r => r.fallen > 0).length + ')  平均ラウンド ' + avg(rows.map(r => r.rounds)) + '  平均所要 ' + avg(rows.map(r => r.sec)) + 's');
    }
  } finally { try { await browser.close(); } catch (e) {} srv.close(); }
  console.log('\n══ 結果 (推奨 Lv4・4 人) ══\n' + table.join('\n'));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(3); });
