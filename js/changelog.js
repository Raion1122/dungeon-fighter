/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>新しい行き先「地底の菌糸洞」</b> — 発光キノコの地底洞。鍾乳石に化けたローパーと菌糸のマウンドが待つ(港町フランの薬師の依頼・推奨 Lv8)。手下を倒しきると、岩に化けたローパーが自ら正体を現して襲ってきます(最後の戦いの手応えを調整)。",
  "<b>近海の難破船のマップを一新</b> — サハギンの巣くう幽霊船を、海に乗り上げた船・海蝕洞の祭壇として描き下ろした。",
  "<b>公開ページのトップもタイトルから</b> — ブラウザのブックマークや URL 直打ちでダンジョンの画面(公開ページのトップ)を直に開いたときも、タイトルを通ってフィールドマップから始まります",
  "<b>クリアの締めの語りが聞こえるように</b> — 行き先ごとの締めの文と声が、すぐ汎用の文に上書きされていた不具合を直しました。勝利画面の上に表示されます",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
