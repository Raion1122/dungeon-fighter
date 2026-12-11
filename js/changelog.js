/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>辺境の御者を見つけやすく</b> — 頭上に「辺境の御者」の名札を付け、入口から見える暖炉のそばに立つようにした。訪ねてきたときは酒場に入ると一言で知らせる。",
  "<b>「灰鐘の修道院」第1話が遊べるようになりました</b> — 廃坑を終えると銀の鹿亭に辺境の御者が訪れ、眠れる猪亭で村長ブラムから第1話「狼煙の村」を受けられる(推奨 Lv3・4人)。",
  "<b>長編「灰鐘の修道院」第1話の舞台を用意</b> — 燃える納屋から牙の洞窟へ。森狼とバグベアの頭目グラッシュ、スネクを見逃すかの選択、道中のハンドアウトカードを仕込んだ(順次開放)。",
  "<b>長編「灰鐘の修道院」の宿を用意</b> — 眠れる猪亭で村人に話しかけるとハンドアウトカードが出て、集めた札を札帖で見返せる。第1話は順次開放。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
