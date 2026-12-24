/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>探索の罠をいったん無しに</b> — 罠を見つけるたびに展開が止まって遅くなるので、探索中に床へ置かれる罠を出さないようにした。物語の場面の罠・ボス戦の仕掛け・宝箱の鍵は今までどおり。宝箱や敵の置き場所も変わらない（?fieldtraps=1 で罠あり）。",
  "<b>下のHP欄にキャラの絵</b> — 左の欄を畳んだときやスマホで出る下のHP欄に、小さなキャラの絵を入れ、数字を棒の中へ移した。棒の下側がログに隠れていたのも直し、人間と同じ背丈だったドワーフを少し小さくした（?partycard=0 で前の札）。",
  "<b>パーティー欄をキャラクターカードに</b> — 左の欄を4人とも同じ大きさのカードにして、絵・名前・職業とレベル・HP・AC・呪文の残りだけを見せるようにした。カードを押すと装備とスキルが開く（?partycard=0 で前の欄）。",
  "<b>探索で止まらずに歩くように</b> — 何も起きないマスでは主人公が1マスごとに止まらず、続けて歩くようにした（仲間も遅れずについてくる）。罠・判定・扉のところと敵の近くでは今までどおり止まる（?glideexplore=0 で元の歩き方）。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
