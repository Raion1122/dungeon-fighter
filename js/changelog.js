/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>近海の難破船の敵情報を修正</b> — 依頼票と出発準備に出る『出現する敵』が、実際に現れるサハギン／サハギンの長と一致するようになった。",
  "<b>近海の難破船にサハギン専用の姿を追加</b> — 海蝕洞の鱗の群れが、沼のリザードマン流用から海色のサハギン独自のグラフィックに一新。",
  "<b>戦闘のあと入口の選択肢が押せなくなる不具合を修正</b> — 近海の難破船などで、戦いを終えたあとに出入口の判断の選択肢がもう一度きちんと押せるようになった。",
  "<b>近海の難破船の表示を調整</b> — 判定パネルで仲間の名前が切れず全部出るように。依頼説明の地名の重複をなくし、罠の選択が戦闘開始後に残らないよう直した。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
