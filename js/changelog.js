/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>パーティー欄をキャラクターカードに</b> — 左の欄を4人とも同じ大きさのカードにして、絵・名前・職業とレベル・HP・AC・呪文の残りだけを見せるようにした。カードを押すと装備とスキルが開く（?partycard=0 で前の欄）。",
  "<b>探索で止まらずに歩くように</b> — 何も起きないマスでは主人公が1マスごとに止まらず、続けて歩くようにした（仲間も遅れずについてくる）。罠・判定・扉のところと敵の近くでは今までどおり止まる（?glideexplore=0 で元の歩き方）。",
  "<b>探索で仲間が一瞬ちらつくのを直した</b> — 探索中に仲間が行き先へ一瞬映ってから戻る動きをなくし、主人公と仲間が画面の上でなめらかに追いかけるようにした（?visexplore=0 で元の描き方）。",
  "<b>戦闘中の小さな震えを直した</b> — 歩き出しの一瞬だけ後ろへ戻る動きと、戦闘が始まる瞬間に探索の歩きと開戦の整列がぶつかって前後に揺れる動きをなくした。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
