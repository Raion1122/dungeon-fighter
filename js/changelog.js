/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>画面を移るときに前の曲を止めるように</b> — 酒場からフィールドマップなどへ移るとき、前の画面の曲が移った先まで聞こえ続けることがあったのを直した(「戻る」で戻ったときはその画面の曲が鳴り直す)。",
  "<b>ブラウザのタブの名前を統一</b> — どの画面を開いても、タブやウィンドウのタイトルは「ダンジョンファイターズ」と表示されるようにした(古い名前が出ていた画面があった)。",
  "<b>闇市の稀少な依頼が本来の出現率に</b> — 「単眼の暴君」と「隊商護衛」の依頼は、闇市を訪れたときにまれに(約8%)だけ掲示されるようになった。",
  "<b>新シナリオ「火口の社／溶岩の鍛冶」を追加</b> — 溶岩の罠回廊を抜け、火口の社の最奥に棲む炎蛇の精サラマンダーを討つ寄り道 (砦の後・推奨Lv7)。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
