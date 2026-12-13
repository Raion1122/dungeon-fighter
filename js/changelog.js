/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>眠れる猪亭の人を大きく描くように</b> — 宿の縮尺に合わせ、村人と主人公を家具と釣り合う背丈で表示するようにしました。",
  "<b>眠れる猪亭の店内を描き直し</b> — 灰鐘の宿を、銀の鹿亭と同じ大きな縮尺(1 マス=人 1 人)で歩けるようにしました。",
  "<b>灰鐘の修道院 第1話の戦場を大きな 2 枚に</b> — 最初のクエスト『廃坑』と同じ縮尺で、森の道と牙の洞窟を広い 2 枚に描き直しました。",
  "<b>辺境の御者が出ないことがあるのを直した</b> — ローカルで古いファイルが使われないようにし、知らせの帯が御者に重ならないようにした",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
