/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>マジックミサイルが光の矢になりました</b> — 3本の矢が分かれて飛び、当たると光がはじけます。敵が撃ったときも同じです。強さは変わりません",
  "<b>ファイアボールの爆発が本物らしくなりました</b> — 炎と煙が広がる新しい爆発です。敵が撃ったときも同じです。強さは変わりません",
  "<b>スマホ縦のフェーズ表示を小さく</b> — スマホを縦にしたとき、「探索フェーズ」「戦闘フェーズ」を目標の札の下の小さな札にしました。盤面が広く見えます",
  "<b>クリックで歩けるように</b> — 探索は床を押すとそこが光り、主人公が歩いて行く（届かない所は近くの床まで）。立ち止まって少しすると、残りの敵やまだ行っていない部屋の方向を小さな矢印で知らせる。盤面の右下（ログ欄・HP欄のすぐ上）の『おまかせ』で今までの自動探索に戻せて、選んだ方は次のクエストでも覚えている。iPhoneで床をすばやく2回押しても画面が拡大されない。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
