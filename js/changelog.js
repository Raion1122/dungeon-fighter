/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>戦闘開始の動きを滑らかに</b> — 開戦時に主人公・仲間・敵がマスの中央へ瞬間移動していたのを、すっと滑って並ぶようにし、カメラの寄りもゆっくりにしました(?encglide=0 で前の動き)。ログの「FUMBLE!」の後の空白抜けも直しました。",
  "<b>戦闘の行動ゲージをいったん廃止し、順番に動く形へ戻しました</b> — ゲージが溜まった順にほぼ同時に動くとごちゃごちゃするため。試したいときは ?simul=side を付けると前のリアルタイム風の動きになります。",
  "<b>戦闘ログの判定文の空白抜けを修正</b> — 札をログ欄へ流すとき言葉の間の空白が抜けて「LORE歴史」「DC 12出目」のように詰まっていたのを、語の境目だけ空白を補って読みやすくした。",
  "<b>戦闘中のダイスや数値を画面下のログ欄へ</b> — イニシアチブ・命中/外れ・技能判定・前進・構えなどの札を、キャラに重ねず戦闘ログに1行ずつ出すようにしました(?rollpop=1 で元の札に戻せます)。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
