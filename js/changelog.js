/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>戦闘がリアルタイム風に動くように</b> — 味方と敵が行動ゲージを溜めてほぼ同時に動き、待機中も小さく足踏みする。?simul=0 で前の順番制の動きに戻せる。",
  "<b>戦闘の「見せ方だけ同時」を試せる試作</b> — アドレスに ?simul=side を付けると、味方と敵の動きが2拍で重なってテンポよく見える(計算・結果は従来どおり不変。既定は今までの表示。?simul=all で全同時・?simul=0 で従来)。",
  "<b>地底の菌糸洞を大きな 2 枚の戦場へ</b> — 光る菌糸の回廊と鍾乳洞の地底湖を、廃坑と同じ縮尺の見下ろしマップに描き直しました。",
  "<b>近海の難破船の戦場を大きな 2 枚に描き直し</b> — 廃坑と同じ縮尺で、二つに折れた船の甲板(渡し板と南の砂州の二本道)と海蝕洞のサメの顎の祭壇を歩けるようにしました。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
