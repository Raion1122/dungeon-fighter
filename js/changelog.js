/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>探索で仲間が1人ずつ追いかけるように</b> — 歩き出すとき、仲間が並び順に少しずつ遅れて動き出すようにした。遅れた仲間と離れた仲間は小走りで追いつくので、主人公は歩き出しで仲間を待たない。少しのずれでは立ち止まったまま揺れない。罠や戦闘の結果は変わらない（?followvis=0 で全員同じ追い方）。",
  "<b>探索の画面を軽く</b> — 床や壁など動かない絵を、先に1枚の絵にしておいて貼るようにした。歩いているときのカクつきが減る（?mapcache=0 で前の描き方）。",
  "<b>探索の罠をいったん無しに</b> — 罠を見つけるたびに展開が止まって遅くなるので、探索中に床へ置かれる罠を出さないようにした。物語の場面の罠・ボス戦の仕掛け・宝箱の鍵は今までどおり。宝箱や敵の置き場所も変わらない（?fieldtraps=1 で罠あり）。",
  "<b>下のHP欄にキャラの絵</b> — 左の欄を畳んだときやスマホで出る下のHP欄に、小さなキャラの絵を入れ、数字を棒の中へ移した。棒の下側がログに隠れていたのも直し、人間と同じ背丈だったドワーフを少し小さくした（?partycard=0 で前の札）。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
