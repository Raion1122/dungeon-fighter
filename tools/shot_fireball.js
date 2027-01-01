#!/usr/bin/env node
/* shot_fireball.js — ファイアボールの演出を本番の allyFireball で撃ち、画面を録る (新旧の見比べ用)。
 *   node tools/shot_fireball.js --out <フォルダ> [--fx 0|1] [--by ally|enemy] [--port N] [--w 1280 --h 800] [--zoom 0.5] [--browser <path>]
 * 終了コード 0 = 撮れた + ページのエラー 0 + 演出の部品が残っていない + 新旧が指定どおり。 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(__dirname, '..'), argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const BY = arg('by', 'ally'), FX = arg('fx', '1'), PORT = +arg('port', '10231'), OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'fireball_' + FX)));
let pp; try { pp = require('puppeteer-core'); } catch (e) { pp = require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); }
const exe = arg('browser', ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p)));
const MIME = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const PARTY = [['warrior', true, 'front', null], ['mage', false, 'back', 'ミラ'], ['cleric', false, 'mid', 'リタ']].map(([classKey, isHero, zone, name]) => ({ classKey, isHero, zone, name, trait: null, line: null }));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
    r.setHeader('Content-Type', MIME[path.extname(f).toLowerCase()] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
  await new Promise((ok, ng) => { srv.on('error', ng); srv.listen(PORT, ok); });
  const br = await pp.launch({ executablePath: exe, headless: 'new', args: ['--mute-audio', '--force-device-scale-factor=1'] }); let rc = 1;
  try {
    const pg = await br.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.setViewport({ width: +arg('w', '1280'), height: +arg('h', '800') });
    await pg.evaluateOnNewDocument((party) => { sessionStorage.setItem('dragonfighters.currentScenario', 'goblin-mine'); sessionStorage.setItem('dragonfighters.partyMembers', JSON.stringify(party)); localStorage.setItem('dragonfighters.xp', '45000'); localStorage.setItem('dragonfighters.prologueSeen', '1'); }, PARTY);
    await pg.goto(`http://localhost:${PORT}/index.html?fireballfx=${FX}`, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction("typeof allies!=='undefined'&&allies.length>0&&typeof createEnemy==='function'&&!!mapData", { timeout: 45000 });
    await new Promise((r) => setTimeout(r, 2500));
    const st = await pg.evaluate((zoom) => { if (zoom) setCamZoom(zoom);
      const css = document.createElement('style'); css.textContent = '#resultOverlay,#dmMessage,#dmNarration{display:none!important}'; document.head.appendChild(css);   // 録画の都合で戦闘を止めるので、負けの札を隠す
      gameOver = true; try { encounterActive = false; } catch (e) {} window.moveEnemies = function () {};
      const T = TILE_SIZE; let b = { n: -1 };   // 9×5 マスの中でいちばん床の多い所
      for (let ty = 3; ty < MAP_H - 3; ty++) for (let tx = 1; tx < MAP_W - 10; tx++) { let n = 0; for (let y = -2; y <= 2; y++) for (let x = 0; x < 9; x++) if (!isTileWall(tx + x, ty + y)) n++; if (n > b.n) b = { n, tx, ty }; }
      const put = (u, x, y) => { const s = (u.def && u.def.displaySize) || 96; u.x = (b.tx + x + .5) * T - s / 2; u.y = (b.ty + y + .5) * T - s / 2; };
      for (const e of enemies) { e.alive = false; e.hp = 0; if (e.el) e.el.style.display = 'none'; }
      for (const a of allies) { a.alive = true; a.hp = a.maxHp; }
      put(allies.find((a) => a.classKey === 'mage'), 0, 0); put(allies.find((a) => a.classKey === 'cleric'), 0, 2); snapPlayerToTile(b.tx + 4, b.ty + 2);
      const made = []; for (const [x, y] of [[6, 0], [7, -1], [7, 1], [6, 1]]) { const i = enemies.length, e = createEnemy('goblin', b.tx + x, b.ty + y); enemies.push(e); createEnemyDom(i, e.def, e.type); e.alive = true; e.maxHp = e.hp = 400; made.push(i); }
      encounterEnemyIndices = made.slice(); window.__made = made;
      const z = (typeof camZ === 'number' && camZ) || 1, cx = (b.tx + 4.6) * T, cy = (b.ty + .9) * T;   // カメラを術者と着弾点のあいだに固定する
      window.computeCameraTarget = function () { camTargetX = cx - (innerWidth * .58) / z; camTargetY = cy - (innerHeight * .46) / z; }; snapCamera();
      return { b, real: REAL_FIREBALL.ready(), z: camZ };
    }, +arg('zoom', '0'));
    await new Promise((r) => setTimeout(r, 900));
    const cdp = await pg.createCDPSession(), shots = []; cdp.on('Page.screencastFrame', (f) => { shots.push([f.metadata.timestamp, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
    const fx = await pg.evaluate(async (byEnemy) => { const fps = []; let go = true, p = performance.now(); (function k(n) { fps.push(n - p); p = n; if (go) requestAnimationFrame(k); })(p);
      const before = window.__made.map((i) => enemies[i].hp); if (byEnemy) await enemyCastAoE(window.__made[0], 'fireball', ENEMY_SPELLS.fireball, 17, 'fire'); else await allyFireball(allies.find((a) => a.classKey === 'mage'), window.__made[0]); await new Promise((r) => setTimeout(r, 1500)); go = false;
      fps.sort((a, b) => a - b); return { probe: window.__fxProbe && window.__fxProbe.lastExplosion, hit: window.__made.filter((i, k) => enemies[i].hp < before[k]).length, left: document.querySelectorAll('.fxExplosionSprite,.fxFireballProjectile').length, p50: +fps[fps.length >> 1].toFixed(1), p95: +fps[Math.floor(fps.length * .95)].toFixed(1), max: +fps[fps.length - 1].toFixed(1) }; }, BY === 'enemy');
    await cdp.send('Page.stopScreencast');
    const t0 = shots[0][0]; let list = ''; shots.forEach(([t, d], i) => { const n = String(i).padStart(4, '0') + '.jpg'; fs.writeFileSync(path.join(OUT, n), Buffer.from(d, 'base64')); const nx = shots[i + 1] ? shots[i + 1][0] : t + .05; list += `file '${n}'\nduration ${Math.max(.001, nx - t).toFixed(4)}\n`; });
    fs.writeFileSync(path.join(OUT, 'list.txt'), list);
    const ok = !errs.length && (BY === 'enemy' || fx.hit >= 3) && fx.left === 0 && st.real === (FX !== '0') && !!(fx.probe && fx.probe.real) === (FX !== '0');
    console.log(JSON.stringify({ fx: FX, st, ...fx, shots: shots.length, sec: +(shots[shots.length - 1][0] - t0).toFixed(2), errs, ok })); rc = ok ? 0 : 1;
  } finally { await br.close(); srv.close(); }
  process.exit(rc);
})().catch((e) => { console.error(e); process.exit(2); });
