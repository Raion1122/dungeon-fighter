/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>サハギンの姿を一新</b> — 近海の難破船に巣喰う魚人を、青いトカゲ人間の色替えから、背ビレ・エラ・水かき・魚の尾ビレを備えた本物の海の魚人へ描き直した。",
  "<b>依頼に推奨レベルと推奨人数を表示</b> — 酒場の卓札・依頼ダイアログ・出発準備に「推奨 Lv○ ・ ○人」の目安が出るようになった（難易度の★はそのまま）。",
  "<b>近海の難破船の見た目を調整</b> — 甲板から船倉へ続く破孔の案内文を常に表示し、西の砂浜・波打ち際を広げて「浜から甲板へ上がる」流れを分かりやすくした。",
  "<b>近海の難破船のダンジョンを一新</b> — 使い回しの倉庫に見えた盤面を、乗り上げた甲板から海蝕洞の船尾へと続く専用の「幽霊船」マップへ描き直した。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
