/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>スマホで画面の端が切れる不具合を直しました</b> — 一部のマップで、歯車や仲間の札が画面の外に出ていました。どのマップでも画面に収まります（?mobilefit=0 で前の動き）",
  "<b>ゴブリンの廃坑の地図が新しくなりました</b> — 坑道の外と中の2枚を、灰鐘2話と同じ雰囲気の立体的な絵にしました。歩ける場所・敵の位置・強さは変わりません（?minemap=0 で前の絵）",
  "<b>長編「灰鐘の修道院」第2話「霧沼の見張り塔」</b> — 第1話をクリアすると、眠れる猪亭の村長ブラムから受けられます（推奨レベル4・4人）。霧沼を渡り、盗賊の住みついた塔で銀の鐘舌を探します。途中の選び方で、あとの戦いが変わります。場面のカードも8枚増え、宿には粉ひきの息子トビーが立ちます。戦場は、霧沼と塔の中の新しい2枚です",
  "<b>マジックミサイルが光の矢になりました</b> — 3本の矢が分かれて飛び、当たると光がはじけます。敵が撃ったときも同じです。強さは変わりません",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
