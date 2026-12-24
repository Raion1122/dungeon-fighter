/*
 * verify_field_traps_off.js — 探索の罠なし (2026-12-24・既定) が、罠以外の配置を 1 マスも動かしていないかを確かめる
 * ═══════════════════════════════════════════════════════════════════════════════
 * 同じシナリオを 2 回開く: A = 既定 (罠なし) / B = sessionStorage "dragonfighters.fieldTraps"=1 (= ?fieldtraps=1)。
 *   ページ全体の Math.random を固定の種 (mulberry32・12345) に差し替え、各ノードを
 *   withNodeRng(id/enemies) → withNodeRng(id/entities) の本番と同じ手順で作り、
 *   敵 (種類・座標)・宝箱 (座標・hidden・中身)・檻・ミミック・spawnNodeEntities 直後の乱数 2 個 を比べる。
 *   罠の数だけが A=0 / B>0 で違い、残りが全部一致すれば緑。
 * 使い方: node tools/verify_field_traps_off.js [シナリオ id ...]   (環境変数 Q='&roadchest=0' で道中の宝箱を残して比べる)
 *         SAME=1 で B も罠なしにする (装置の揺れの確認用)。exit 0=全一致 / 1=不一致。
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const PORT = 9471;
const DEFAULT_SCENS = ['goblin-mine', 'bandits-forest', 'lizard-swamp', 'orc-fort', 'undead-temple', 'dragon-lair', 'kobold-warren', 'lost-cargo', 'silent-tomb', 'witch-hut', 'tower-mother', 'fungal-cave', 'frost-hold', 'arcane-tower', 'raider-camp', 'sea-wreck', 'misty-manor', 'desert-tomb', 'crater-shrine', 'caravan-road'];
function loadP() { try { return require(path.join(ROOT, 'node_modules', 'puppeteer-core')); } catch (e) {} return require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); }
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => { try { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const fp = path.join(ROOT, u);
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end(); return; }
  res.setHeader('Content-Type', MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store'); fs.createReadStream(fp).pipe(res); } catch (e) { res.statusCode = 500; res.end(); } });
async function snap(browser, scen, on) {
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.evaluateOnNewDocument((sid, on) => { try { sessionStorage.setItem('dragonfighters.currentScenario', sid); if (on) sessionStorage.setItem('dragonfighters.fieldTraps', '1'); localStorage.setItem('dragonfighters.xp', '45000'); let a = 12345; Math.random = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; } catch (e) {} }, scen, on);
  await page.goto('http://localhost:' + PORT + '/index.html?diag=1' + (process.env.Q || ''), { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction("typeof mapData !== 'undefined' && typeof buildNode === 'function'", { timeout: 30000 });
  await new Promise(r => setTimeout(r, 1500));
  const out = await page.evaluate(() => {
    const S = (o) => JSON.stringify(o);
    const pick = () => ({
      enemies: enemies.map(e => [e.type || (e.def && e.def.name), Math.round(e.x), Math.round(e.y), !!e.inactive]),
      chests: roomChests.map(c => [c.tx, c.ty, !!c.hidden, c.kind || '', S(c.loot || c.item || c.contents || null).slice(0, 80)]),
      cages: (typeof cages !== 'undefined' ? cages : []).map(c => [c.tx, c.ty]),
      mimic: (typeof mimicChest !== 'undefined' && mimicChest) ? [mimicChest.tx, mimicChest.ty] : null,
    });
    const rows = [];
    const nodes = (typeof RUN !== 'undefined' && RUN && RUN.graph) ? RUN.graph.nodes.map(n => n.id) : [null];
    for (const id of nodes) {
      let tail = null;
      if (id !== null) {
        resetNodeState(); currentNodeId = id;
        buildNode(resolveNodeMapDef(id), id);
        withNodeRng(id + '/enemies', spawnNodeEnemies);
        withNodeRng(id + '/entities', () => { spawnNodeEntities(); tail = [Math.random(), Math.random()]; });
      } else {
        /* 分岐の無いシナリオ: 起動時のスポーン済み盤面をそのまま撮る (乱数は seed 無し → 比較は参考) */
        tail = 'unseeded';
      }
      rows.push({ id, traps: traps.length, tail, ...pick() });
    }
    return { fieldOn: FIELD_TRAPS_ON, rows };
  });
  await page.close();
  return { out, errs };
}
(async () => {
  await new Promise(r => srv.listen(PORT, r));
  const puppeteer = loadP();
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--disable-gpu', '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'rngp_'))] });
  const scens = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_SCENS;
  let allOk = true;
  for (const sc of scens) {
    const A = await snap(browser, sc, false), B = await snap(browser, sc, !process.env.SAME);
    const ra = A.out.rows, rb = B.out.rows;
    let line = sc + ' fieldOn(A/B)=' + A.out.fieldOn + '/' + B.out.fieldOn + ' errs=' + A.errs.length + '/' + B.errs.length + ' :';
    for (let i = 0; i < ra.length; i++) {
      const a = ra[i], b = rb[i];
      const same = ['enemies', 'chests', 'cages', 'mimic', 'tail'].every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
      if (!same) allOk = false;
      line += ' ' + a.id + '[traps ' + a.traps + '/' + b.traps + ' en' + a.enemies.length + ' ch' + a.chests.length + (same ? ' 一致' : ' ★不一致') + ']';
      if (!same) for (const k of ['enemies', 'chests', 'cages', 'mimic', 'tail']) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) line += '\n    ' + k + ' A=' + JSON.stringify(a[k]).slice(0, 200) + '\n    ' + k + ' B=' + JSON.stringify(b[k]).slice(0, 200);
    }
    console.log(line);
    if (A.errs.length || B.errs.length) console.log('  errs', A.errs.slice(0, 2), B.errs.slice(0, 2));
  }
  console.log(allOk ? 'RESULT: ALL MATCH' : 'RESULT: MISMATCH'); process.exitCode = allOk ? 0 : 1;
  await browser.close(); srv.close();
})();
