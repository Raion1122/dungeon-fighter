/* js/start-guard.js — 起動直後の画面はフィールドマップ (2026-12-04)。
   酒場 (tavern.html) と ダンジョン (index.html = 公開 URL のトップ) の両方の <head> から、
   なるべく早い位置で読む共通ファイル。中身は 2026-12-04 の tavern.html インライン判定と同じ。

   ブラウザのタブ復元・ブックマーク・URL の直打ちで酒場やダンジョンがいきなり開いたときは、
   タイトル (→ world.html) へ送る。
   「起動直後」= ゲームのページから来ていない (同じサイトの referrer が無い) か、ゲームを 30 分以上開いていなかった。
   ゲームの中の移動 (街・ダンジョン → 酒場 / 酒場 → ダンジョン) と再読み込みはそのまま。時刻は audio.js が dfLastSeenAt に書く。
   ⚠ file:// で遊ぶときは referrer が付かないので時刻だけで見る。
   ⚠ クエリ付き (?givemagic=1 など開発用) と検証ツール (navigator.webdriver) は送らない。
   撤退 ?startguard=0 / 検証用に必ず判定する ?startguard=force。 */
(function () {
  try {
    var mode = new URLSearchParams(location.search).get("startguard");
    if (mode === "0") return;
    if (mode !== "force" && (location.search || navigator.webdriver)) return;
    var nav = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
    if (nav && nav.type === "reload") return;
    var fromGame = (location.protocol === "file:"), fromTitle = false;
    if (!fromGame) {
      try {
        var ref = document.referrer ? new URL(document.referrer) : null;
        fromGame = !!ref && ref.origin === location.origin;
        fromTitle = fromGame && /\/title\.html$/.test(ref.pathname);
      } catch (e) {}
    }
    if (fromTitle) return;   /* タイトルが行き先として酒場/ダンジョンを選んだ (?town=0 の撤退路など) ならそのまま */
    var last = +(localStorage.getItem("dfLastSeenAt") || 0);
    var stale = !last || (Date.now() - last > 30 * 60 * 1000);
    if (fromGame && !stale) return;
    /* 起動直後なので、前の遊びの撤退スイッチ (?town=0 / ?world=0 の写し) は持ち越さない */
    try { sessionStorage.removeItem("dragonfighters.townOff"); sessionStorage.removeItem("dragonfighters.worldOff"); } catch (e) {}
    location.replace("title.html");
  } catch (e) {}
})();
