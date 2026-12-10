/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>長編「灰鐘の修道院」の宿を用意</b> — 眠れる猪亭で村人に話しかけるとハンドアウトカードが出て、集めた札を札帖で見返せる。第1話は順次開放。",
  "<b>ハンドアウトカードと札帖</b> — 人や品に触れると、めくれるカードで絵とセリフが出る。集めたカードは宿の札帖で見返せる。",
  "<b>準備の引き出しを小さい画面で読みやすく</b> — 縦の短いスマホでも設定を下まで送って確認できるようにした。",
  "<b>新しい行き先「地底の菌糸洞」</b> — 発光キノコの地底洞。鍾乳石に化けたローパーと菌糸のマウンドが待つ(港町フランの薬師の依頼・推奨 Lv8)。手下を倒しきると、岩に化けたローパーが自ら正体を現して襲ってきます(最後の戦いの手応えを調整)。",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
