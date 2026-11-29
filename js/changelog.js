/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>霧の湖畔の廃屋敷の絵を追加</b> — 湖底館の亡霊の姿と、依頼紹介の挿絵が表示されるようになり、探索した床をほの白く照らす青白い霧がはっきり見えるようになった。",
  "<b>霧の湖畔の廃屋敷を追加</b> — 霧に沈む廃屋敷で、湖底館の亡霊と言葉を交わし鎮める演出主導の寄り道依頼。青白い霧の情景が画面を染める。",
  "<b>サハギンの姿を一新</b> — 近海の難破船に巣喰う魚人を、青いトカゲ人間の色替えから、背ビレ・エラ・水かき・魚の尾ビレを備えた本物の海の魚人へ描き直した。",
  "<b>依頼に推奨レベルと推奨人数を表示</b> — 酒場の卓札・依頼ダイアログ・出発準備に「推奨 Lv○ ・ ○人」の目安が出るようになった（難易度の★はそのまま）。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
