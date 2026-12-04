/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>公開ページのトップもタイトルから</b> — ブラウザのブックマークや URL 直打ちでダンジョンの画面(公開ページのトップ)を直に開いたときも、タイトルを通ってフィールドマップから始まります",
  "<b>クリアの締めの語りが聞こえるように</b> — 行き先ごとの締めの文と声が、すぐ汎用の文に上書きされていた不具合を直しました。勝利画面の上に表示されます",
  "<b>起動直後はフィールドマップから</b> — ブラウザが前回の酒場の画面を開き直したときも、タイトルを通ってフィールドマップから始まります",
  "<b>歩くと足音が鳴るように</b> — フィールドマップは草、港町は石畳、酒場は木の床の足音（ザッザッ）。音量は設定の効果音で調整できます",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
