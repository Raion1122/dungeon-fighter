/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>魔物図鑑のアイコンが空欄になる不具合を修正</b> — 古い記録のスケルトン・動く鎧・サハギン等の姿が空の四角で表示される問題を直し、絵を実寸から焼き直して必ず描くようにした。",
  "<b>細かな不具合をまとめて修正</b> — 依頼掲示板に閉じる操作(✕と Esc)を追加し、店の魔法の武具・巻物を正しい価格で表示。ダンジョンの金貨表示を「獲得金貨」に改め、狭い画面での崩れも整えた。",
  "<b>魔法職の準備画面の見出しを整えた</b> — 魔法使い・僧侶・エルフのスキル欄の見出しを「呪文(使用/呪文スロット上限)」に統一し、実際の呪文スロット数と合うようにした。",
  "<b>BGM を以前の楽曲に戻した</b> — タイトル・港町・酒場・ワールドマップやダンジョンの曲が、合成音から以前のオリジナル楽曲に戻った。闇市の不気味な曲はそのまま。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
