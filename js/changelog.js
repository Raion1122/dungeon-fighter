/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>本筋以外のダンジョンにも固有の締めの語りを追加</b> — 塔・難破船・墳墓・魔術師の塔など、本筋以外の行き先を制覇した瞬間にも、その場所ならではのダンジョンマスターの締めの語りが流れるようになった。",
  "<b>魔物図鑑を初めて開くときの表示を速くした</b> — 初回だけ各行の姿が数秒ぶん空欄に見えた問題を直し、姿の絵を先に読み込んで開いた瞬間から描かれるようにした。",
  "<b>ダンジョン制覇に締めの語りを追加</b> — ボスを討った直後、ダンジョンマスターがそのミッション固有の結びを一言語ってから宝箱の流れへ。",
  "<b>魔物図鑑のアイコンが空欄になる不具合を修正</b> — 古い記録のスケルトン・動く鎧・サハギン等の姿が空の四角で表示される問題を直し、絵を実寸から焼き直して必ず描くようにした。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
