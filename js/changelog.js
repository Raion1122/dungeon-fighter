/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>戦闘のテンポを速く</b> — 移動を速く歩き、攻撃や敵の番の前後の待ちを縮めて、戦いがきびきび進むようにした（?pace=0 で元の速さ）。",
  "<b>続けて歩く動きの間合いをそろえた</b> — 直線を続けて歩くときの一歩ごとの間合いを整え、動きの運びが毎回そろうようにした。",
  "<b>戦闘の移動を止まらず続けて歩くように</b> — 直線を歩くとき1マスごとに止まらず、続けてなめらかに前進するようにした。",
  "<b>キャラの動きをなめらかに</b> — 1マスごとの加速と着地をやわらげ、歩き・前進のカクつきを抑えた。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
