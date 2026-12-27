'use strict';
/*
 * click_bot.js — クリック移動 (?clickmove=1) を「画面に見えているもの」で押して進める道具の部品
 *   verify_click_move.js から切り出した (2026-12-27)。probe_combat_jitter / probe_enc_glide の --clickmove でも使う。
 *   ⛔ ゲームの中身は変えない。押すのは page.mouse.click (isTrusted) だけ。語りの送りだけ今の道具と同じ合成の mousedown。
 */
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// 画面の様子から次の一手を決める (ページの中)。プレイヤーの代わりに「見えているもの」で決める:
//   選ぶ場面のボタン → 出口の矢印 (ボスへの近道・寄り道は「奥へ進む」) → 見えている敵 → 落とし物 → 見えていない敵 → まだ行っていない部屋。
//   床は「画面に見えていて、押すと body / #nodeLayer に当たる、届く・一度見た床」のうち、目当てにいちばん近いものを押す。
//   opts.mode: 'full' (全部) / 'passive' (選ぶ場面と語りだけ・床も敵も押さない) / 'toward' (opts.enemy の敵へ床だけで近づく・敵は押さない)
//              / 'omakase' (参考の腕: おまかせで遊ぶ。選ぶ場面・語り・出口の矢印だけ押す・床も敵も押さない)
function PLAN(opts) {
  const T = TILE_SIZE;
  const g = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
  if (gameOver) return { kind: 'over' };
  if (dungeonCleared) return { kind: 'cleared' };
  const vis = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return null;
    return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
  };
  const d = document.getElementById('choiceDialog');
  if (d && d.classList.contains('show')) {
    const btns = Array.from(d.querySelectorAll('.choiceButtons button'));
    const b = btns[0]; const c = vis(b);
    if (c) return { kind: 'choice', x: c[0], y: c[1], label: (b.textContent || '').slice(0, 24) };
    return { kind: 'wait', why: 'choice-hidden' };
  }
  const arrows = Array.from(document.querySelectorAll('.exitArrow')).map(el => ({ c: vis(el), to: el.dataset.to, spot: el.dataset.spot || null, back: el.classList.contains('back') })).filter(a => a.c);
  if (arrows.length) {
    if (opts.mode === 'passive' || opts.mode === 'toward') return { kind: 'arrows', n: arrows.length };
    let pick = null;
    if (arrows.some(a => a.spot)) {
      const adv = g(() => detourAdvanceFor(currentNodeId), null);
      pick = arrows.find(a => adv && a.spot === adv.key) || arrows[0];
    } else {
      const next = g(() => {
        if (!RUN) return null;
        const prev = {}; const q = [currentNodeId]; const seen = new Set(q);
        while (q.length) { const id = q.shift(); for (const ex of (RUN.byId[id].exits || [])) { if (seen.has(ex.to)) continue; seen.add(ex.to); prev[ex.to] = id; q.push(ex.to); } }
        let cur = RUN.bossNodeId; if (!seen.has(cur) || cur === currentNodeId) return null;
        while (prev[cur] && prev[cur] !== currentNodeId) cur = prev[cur];
        return prev[cur] === currentNodeId ? cur : null;
      }, null);
      pick = arrows.find(a => a.to === next) || arrows.find(a => !a.back) || arrows[0];
    }
    return { kind: 'arrow', x: pick.c[0], y: pick.c[1], to: pick.to, spot: pick.spot, n: arrows.length };
  }
  if (narrationHold || narrationPlaying) return { kind: 'narr' };
  if (encounterActive || encounterRunning) return { kind: 'wait', why: 'encounter' };
  if (currentPhase !== 'explore') return { kind: 'wait', why: 'phase:' + currentPhase };
  if (skillCheckActive || dialogPaused) return { kind: 'wait', why: 'panel' };
  if (g(() => nodeBusy, false)) return { kind: 'wait', why: 'nodeBusy' };
  if (opts.mode === 'passive' || opts.mode === 'omakase') return { kind: 'wait', why: opts.mode };
  const st = window.__clickMoveState();
  if (heroSliding || st.dest || (RUN && heroForcedGoal) || exploreAllyTurnRunning || exploreEnemyTurnRunning) return { kind: 'wait', why: 'walking' };
  if (!st.idle) return { kind: 'wait', why: 'auto' };
  const hero = [Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T)];
  const bfs = (s) => { const m = new Map([[s[0] + ',' + s[1], 0]]); let cur = [s];
    while (cur.length) { const nx = []; for (const [x, y] of cur) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const a = x + dx, b = y + dy, k = a + ',' + b; if (m.has(k) || isTileWall(a, b)) continue; m.set(k, m.get(x + ',' + y) + 1); nx.push([a, b]); } cur = nx; }
    return m; };
  const distH = bfs(hero);
  const ok = (el) => !!el && (el === document.body || el === document.documentElement || !!(el.closest && el.closest('#nodeLayer') && !el.closest('.exitArrow,.exitHint')));
  const scr = (tx, ty) => [((tx * T + T / 2) - camX) * camZ, ((ty * T + T / 2) - camY) * camZ];
  const onScreen = (sx, sy) => sx >= 40 && sy >= 40 && sx <= innerWidth - 40 && sy <= innerHeight - 40;
  const etile = (e) => [Math.floor((e.x + e.def.displaySize / 2) / T), Math.floor((e.y + e.def.displaySize / 2) / T)];
  const alive = []; for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (e && e.alive && !e.inactive && !e.passiveNpc && !isEscortObjective(e) && !(e.def && e.def.isObjective)) alive.push({ e, i, t: etile(e) }); }
  const seenIds = new Set(clickMoveSeenEnemyIds());
  let target = null, why = '';
  if (opts.mode === 'toward') {
    const o = alive.find(a => a.i === opts.enemy);
    if (!o) return { kind: 'wait', why: 'toward-gone' };
    target = o.t; why = 'toward' + o.i;
  } else {
    const seenAlive = alive.filter(o => seenIds.has(o.i)).sort((a, b) => (distH.get(a.t.join(',')) ?? 1e9) - (distH.get(b.t.join(',')) ?? 1e9));
    if (seenAlive.length) {
      const o = seenAlive[0];
      const el = document.getElementById('enemy' + o.i); const c = vis(el);
      if (c && onScreen(c[0], c[1])) { const hit = document.elementFromPoint(c[0], c[1]); if (hit && (hit === el || el.contains(hit) || ok(hit))) return { kind: 'enemy', x: c[0], y: c[1], i: o.i }; }
      const [sx, sy] = scr(o.t[0], o.t[1]);
      if (onScreen(sx, sy) && ok(document.elementFromPoint(sx, sy))) return { kind: 'enemy', x: Math.round(sx), y: Math.round(sy), i: o.i, viaTile: true };
      target = o.t; why = 'enemy' + o.i;
    }
    if (!target) { const dr = findNearestDrop(); if (dr) { target = [dr.tx, dr.ty]; why = 'drop'; } }
    if (!target) { const u = alive.filter(o => distH.has(o.t.join(','))).sort((a, b) => distH.get(a.t.join(',')) - distH.get(b.t.join(','))); if (u.length) { target = u[0].t; why = 'hunt' + u[0].i; } }
    if (!target) {
      for (let i = 0; i < ROOMS.length && !target; i++) { if (visitedRooms.has(i)) continue; const t = nearestFloorTileIn(ROOMS[i]); if (t && distH.has(t.tx + ',' + t.ty)) { target = [t.tx, t.ty]; why = 'room' + i; } }
    }
    if (!target) return { kind: 'wait', why: 'nothing' };
  }
  const distT = bfs(target);
  let best = null;
  for (const [k, dh] of distH) {
    if (dh === 0) continue;
    const [tx, ty] = k.split(',').map(Number);
    if (!visitedTiles.has(ty * 100 + tx)) continue;
    const dt = distT.get(k); if (dt === undefined) continue;
    const [sx, sy] = scr(tx, ty); if (!onScreen(sx, sy)) continue;
    if (!ok(document.elementFromPoint(sx, sy))) continue;
    if (!best || dt < best.dt || (dt === best.dt && dh > best.dh)) best = { tx, ty, sx, sy, dt, dh };
  }
  const heroDt = distT.get(hero.join(','));
  if (best && (heroDt === undefined || best.dt < heroDt)) return { kind: 'floor', x: Math.round(best.sx), y: Math.round(best.sy), tx: best.tx, ty: best.ty, why };
  return { kind: 'wait', why: 'noprogress:' + why };
}
async function botStep(page, opts, stats) {
  let a = await page.evaluate(PLAN, opts || { mode: 'full' });
  if (a.kind === 'arrow') { await sleep(700); a = await page.evaluate(PLAN, opts || { mode: 'full' }); if (a.kind !== 'arrow') return a; }
  if (a.kind === 'choice' || a.kind === 'arrow' || a.kind === 'enemy' || a.kind === 'floor') {
    await page.mouse.click(a.x, a.y);
    stats[a.kind] = (stats[a.kind] || 0) + 1;
    await sleep(a.kind === 'floor' || a.kind === 'enemy' ? 250 : 450);
  } else if (a.kind === 'narr') {
    await page.evaluate(() => document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    stats.narr = (stats.narr || 0) + 1;
    await sleep(250);
  } else await sleep(220);
  return a;
}
const SIG = () => { const T = TILE_SIZE; let drops = 0; try { drops = findNearestDrop() ? 1 : 0; } catch (e) {}
  return JSON.stringify([typeof currentNodeId !== 'undefined' ? currentNodeId : null, Math.floor((playerX + 48) / T), Math.floor((playerY + 58) / T), enemies.filter(e => e.alive).length, drops, visitedRooms.size, !!dungeonCleared, !!(encounterActive || encounterRunning), hp, document.querySelectorAll('.exitArrow').length, currentPhase]); };
// 同じ一手を目当てが済むまで繰り返す。until: ページの中で真になったら抜ける関数
async function botUntil(page, opts, until, maxMs, stats, label) {
  const t0 = Date.now(); let lastSig = null, lastChange = Date.now(), last = null;
  while (Date.now() - t0 < maxMs) {
    if (until && await page.evaluate(until)) return { ok: true, ms: Date.now() - t0, last };
    last = await botStep(page, opts, stats);
    if (last.kind === 'over') return { ok: false, why: 'gameOver', last };
    const sig = await page.evaluate(SIG);
    if (sig !== lastSig) { lastSig = sig; lastChange = Date.now(); }
    else if (Date.now() - lastChange > 90000) return { ok: false, why: 'stall 90s', last, sig };
  }
  return { ok: false, why: 'timeout ' + maxMs + 'ms (' + (label || '') + ')', last, sig: await page.evaluate(SIG) };
}
module.exports = { PLAN, botStep, SIG, botUntil };
