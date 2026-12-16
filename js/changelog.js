/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>近海の難破船の戦場を大きな 2 枚に描き直し</b> — 廃坑と同じ縮尺で、二つに折れた船の甲板(渡し板と南の砂州の二本道)と海蝕洞のサメの顎の祭壇を歩けるようにしました。",
  "<b>霧の館の足場を修正</b> — 噴水や壁の上を歩けてしまう所を直しました。",
  "<b>火口の社の最奥の足場を修正</b> — 炉や岩・溶岩の縁の上を歩けてしまう所を直しました。",
  "<b>砂漠の墳墓の地下の足場を修正</b> — 壁や物の上を歩けてしまう所を直しました。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
