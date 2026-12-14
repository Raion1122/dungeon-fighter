/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>霧の中の魔女の小屋の戦場を大きな 2 枚に描き直し</b> — 廃坑と同じ縮尺の霧の森の小道と魔女の住処になりました。",
  "<b>コボルドの巣穴の戦場を大きな2枚に描き直し</b> — 村はずれの丘と巣穴の中を、廃坑と同じ縮尺の見下ろしマップにしました。",
  "<b>眠れる猪亭</b> — 女将がカウンターの手前に立つようにしました",
  "<b>眠れる猪亭の人を大きく描くように</b> — 宿の縮尺に合わせ、村人と主人公を家具と釣り合う背丈で表示するようにしました。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
