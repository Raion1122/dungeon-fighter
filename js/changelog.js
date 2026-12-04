/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>歩くと足音が鳴るように</b> — フィールドマップは草、港町は石畳、酒場は木の床の足音（ザッザッ）。音量は設定の効果音で調整できます",
  "<b>酒場の曲がすぐ始まるように</b> — 酒場・町・フィールドマップ・タイトルの曲を、画面を開いた時点で先に読み込んでおくようにした(酒場の曲は町やフィールドマップにいる間にも先読みする)。",
  "<b>画面を移るときに前の曲を止めるように</b> — 酒場からフィールドマップなどへ移るとき、前の画面の曲が移った先まで聞こえ続けることがあったのを直した(「戻る」で戻ったときはその画面の曲が鳴り直す)。",
  "<b>ブラウザのタブの名前を統一</b> — どの画面を開いても、タブやウィンドウのタイトルは「ダンジョンファイターズ」と表示されるようにした(古い名前が出ていた画面があった)。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
