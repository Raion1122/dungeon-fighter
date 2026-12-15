/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>霜の巨人の砦の戦場を大きな 2 枚に描き直し</b> — 雪の峠と砦の門・砦の中と玉座の大広間を、廃坑と同じ縮尺の広いマップにしました。",
  "<b>眠れる猪亭の見え方を銀の鹿亭と同じ縮尺に</b> — キャラに寄りすぎて周りが見えなかった宿が、酒場と同じ大きさで見渡せるようになった。",
  "<b>消えた積み荷の戦場を大きな 2 枚に描き直し</b> — 夜の波止場と倉庫・地下水道の祠を、廃坑と同じ縮尺のバトルマップにしました。",
  "<b>沈黙の墓所の戦場を大きな 2 枚に描き直し</b> — 小島の墓地と魔法使いの玄室を、廃坑と同じ広い戦場にしました。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
