/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>街道の野営地に固有ボスが登場</b> — 汎用の盗賊重装兵に代わり、略奪した重鎧を纏う頭目「鉄面のガルド」が立ちはだかる。",
  "<b>崩れた魔術師の塔のボスを一新</b> — 神殿と同じリッチの使い回しをやめ、塔を護る固有ボス「秘術の守護者」が待ち受ける。",
  "<b>酒場の掲示板を撤去</b> — 依頼は卓の席の立て札とワールドマップから受ける形に一本化しました。",
  "<b>本筋以外のダンジョンにも固有の締めの語りを追加</b> — 塔・難破船・墳墓・魔術師の塔など、本筋以外の行き先を制覇した瞬間にも、その場所ならではのダンジョンマスターの締めの語りが流れるようになった。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
