/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>火口の社の戦場を大きな 2 枚に描き直し</b> — 溶岩の川に架かる灼ける岩棚と鍛冶場の道中、黒曜石の社の台がある最奥を、廃坑と同じ縮尺の 2 枚に。",
  "<b>砂漠の忘れられた墳墓の戦場を大きな 2 枚に</b> — 廃坑と同じ縮尺の 2 枚(砂丘と崩れた地上神殿・地下の墓道と埋葬室)へ描き直しました。",
  "<b>霧の湖畔の廃屋敷の戦場を描き直し</b> — 湖畔の前庭と玄関広間・館の奥と水没した舞踏の間を、廃坑と同じ大きな 2 枚に広げました。",
  "<b>霜の巨人の砦の戦場を大きな 2 枚に描き直し</b> — 雪の峠と砦の門・砦の中と玉座の大広間を、廃坑と同じ縮尺の広いマップにしました。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
