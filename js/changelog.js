/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>新シナリオ「火口の社／溶岩の鍛冶」を追加</b> — 溶岩の罠回廊を抜け、火口の社の最奥に棲む炎蛇の精サラマンダーを討つ寄り道 (砦の後・推奨Lv7)。",
  "<b>制覇時の締めの語りをボイス化</b> — ダンジョンを制覇したときの DM の締めナレーションに朗読ボイスを対応させた(声の大きさはボイス音量・ミュート設定に連動)。",
  "<b>マップ北端の見切れを修正</b> — ダンジョン上端で主人公や北の壁が画面の縁にベタ付きして切れていたのを、上に余白を設けて正しく収まるようにした。",
  "<b>道具袋(Iキー)にアイコンと巻物の所持数を表示</b> — 武器・防具・コイン・巻物にアイコンが付き、拾った巻物が何冊あるかもひと目で分かる(読むのは酒場のスクロール書庫)。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
