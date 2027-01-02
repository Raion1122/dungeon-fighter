// スマホの画面で、どのクエストのどのノードに入ってもページの幅が広がらないことを確かめる。
//   node tools/verify_mobile_fit.js            … 全クエスト (縦 390x844 と横 844x390)・合格なら終了コード 0
//   node tools/verify_mobile_fit.js --off      … ?mobilefit=0 (直す前の動き) で測るだけ。1 件も広がらなければ、この検証は無効 (終了コード 2)
const path = require('path'), fs = require('fs'), http = require('http'), os = require('os');
const R = path.resolve(__dirname, '..'), OFF = process.argv.includes('--off');
const makeProfile = require('./_pptr_profile');
let P; try { P = require('puppeteer-core'); } catch (e) { P = require(path.join(os.tmpdir(), 'df_pptr', 'node_modules', 'puppeteer-core')); }
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MT = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end(); } s.setHeader('Content-Type', MT[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s); });
const SIZES = [['縦', 390, 844], ['横', 844, 390]];
async function open() {
  const b = await P.launch({ executablePath: exe, headless: 'new', args: ['--user-data-dir=' + makeProfile('df_mobfit_'), '--mute-audio', '--no-first-run'] });
  const p = await b.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.evaluateOnNewDocument(() => localStorage.setItem('dragonfighters.prologueSeen', '1'));
  await p.goto(B + '/tavern.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("typeof scenarios!=='undefined'&&typeof regeneratePartyMembers==='function'"); await sleep(400);
  const ids = await p.evaluate(() => { regeneratePartyMembers(); const m = selection.partyMembers; sessionStorage.setItem('dragonfighters.partyMembers', JSON.stringify(m)); sessionStorage.setItem('dragonfighters.partyComposition', JSON.stringify(m.map(x => x.classKey))); sessionStorage.removeItem('dragonfighters.generatedScenario'); return [...new Set([...scenarios.map(s => s.id), 'haigane-ch1', 'haigane-ch2'])]; });
  return { b, p, ids };
}
let B;
// 幅は描画のたびに変わりうるので、1 ノードにつき約 1.2 秒のあいだの最大を取る
const measure = p => p.evaluate(async () => {
  let w = 0, h = 0; const t = performance.now();
  while (performance.now() - t < 1200) { w = Math.max(w, innerWidth); h = Math.max(h, innerHeight); await new Promise(r => requestAnimationFrame(r)); }
  const out = ['#hpMiniBar', '#settingsBtn', '#menuToggle'].map(s => [s, document.querySelector(s)]).filter(x => x[1] && x[1].getClientRects().length)
    .filter(x => { const r = x[1].getBoundingClientRect(); return r.right > visualViewport.width + 1 || r.bottom > visualViewport.height + 1; }).map(x => x[0]);
  return { w, h, out };
});
(async () => {
  await new Promise(r => srv.listen(0, r)); B = 'http://localhost:' + srv.address().port;
  const first = await open(); const jobs = []; for (const s of SIZES) for (const id of first.ids) jobs.push([s, id]);
  const bad = [], errs = []; let n = 0;
  const work = async W => { for (let j; (j = jobs.shift());) { const [[sn, w, h], id] = j;
    await W.p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await W.p.evaluate(i => sessionStorage.setItem('dragonfighters.currentScenario', i), id);
    await W.p.goto(B + '/index.html' + (OFF ? '?mobilefit=0' : ''), { waitUntil: 'domcontentloaded' });
    await W.p.waitForFunction("typeof enterNode==='function'&&typeof mapData!=='undefined'", { timeout: 60000 });
    const nodes = await W.p.evaluate(() => typeof RUN !== 'undefined' && RUN ? RUN.graph.nodes.map(x => x.id) : []);
    for (const nd of nodes.length ? nodes : ['(1枚)']) {
      if (nodes.length) { await W.p.evaluate(i => { if (currentNodeId !== i) enterNode(i, 'right'); }, nd); await W.p.waitForFunction(i => currentNodeId === i, { timeout: 20000 }, nd); }
      const m = await measure(W.p); n++;
      if (m.w !== w || m.h !== h || m.out.length) { bad.push(id); console.log('広がる', sn, id, nd, JSON.stringify(m)); }
    } }
    errs.push(...W.p.errs); await W.b.close(); };
  await Promise.all([work(first), open().then(work), open().then(work)]);
  console.log(`測った画面 ${n}・広がった画面 ${bad.length} (${new Set(bad).size} クエスト)・誤り ${errs.length}`, errs.slice(0, 3).join(' / '));
  srv.close(); process.exit(OFF ? (bad.length ? 0 : 2) : (bad.length || errs.length || !n ? 1 : 0));
})().catch(e => { console.error(e); process.exit(3); });
