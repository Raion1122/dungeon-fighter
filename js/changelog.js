/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>BGM を以前の楽曲に戻した</b> — タイトル・港町・酒場・ワールドマップやダンジョンの曲が、合成音から以前のオリジナル楽曲に戻った。闇市の不気味な曲はそのまま。",
  "<b>砂漠の忘れられた墳墓を追加</b> — 砂に埋もれた神殿から地下へ三層を下り、封印の碑文を読み解いて最奥の墓守を鎮める謎解きの寄り道依頼。",
  "<b>霧の湖畔の廃屋敷の絵を追加</b> — 湖底館の亡霊の姿と、依頼紹介の挿絵が表示されるようになり、探索した床をほの白く照らす青白い霧がはっきり見えるようになった。",
  "<b>霧の湖畔の廃屋敷を追加</b> — 霧に沈む廃屋敷で、湖底館の亡霊と言葉を交わし鎮める演出主導の寄り道依頼。青白い霧の情景が画面を染める。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
