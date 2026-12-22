/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>戦闘の移動を止まらず続けて歩くように</b> — 直線を歩くとき1マスごとに止まらず、続けてなめらかに前進するようにした。",
  "<b>キャラの動きをなめらかに</b> — 1マスごとの加速と着地をやわらげ、歩き・前進のカクつきを抑えた。",
  "<b>探索中、仲間が同時に動くように</b> — 1 人ずつ追いかけていた仲間が、いっせいに動いて付いてくる。",
  "<b>戦闘開始の動きを滑らかに</b> — 開戦時に主人公・仲間・敵がマスの中央へ瞬間移動していたのを、すっと滑って並ぶようにし、カメラの寄りもゆっくりにしました(?encglide=0 で前の動き)。ログの「FUMBLE!」の後の空白抜けも直しました。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
