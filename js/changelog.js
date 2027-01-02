/* 更新情報 (📜) の文面の唯一の正 (#101)。銀の鹿亭 (tavern.html) と港町 (town.html) の両方がここから描く。
   ⛔ 手で書き換えない — 追記は  py tools/add_changelog.py "<b>見出し</b> — 説明文"
   ⛔ BEGIN / END の 2 行は tools/add_changelog.py と scripts/hooks/check_changelog.py が目印にしている。
      綴りを変えるとチェックが止まる (#101 §2-2)。
   ⚠ 文面はプレイヤー向けの日本語要約。<b> と &amp; を含む HTML 断片 (自前の文なので innerHTML で入れる)。 */
window.DF_CHANGELOG = [
/* CHANGELOG:BEGIN */
  "<b>消えた積み荷の地図が新しくなりました</b> — 夜の港の倉庫と地下水道の祠の2枚を、灰鐘と同じ雰囲気の立体的な絵にしました。歩ける場所・敵の位置・強さは変わりません（?blmap=0 で前の絵）",
  "<b>盗賊団の根城と街道の待ち伏せの地図が新しくなりました</b> — 森の道から丸太の柵の野営地へ続く1枚と、幌馬車が襲われる街道の1枚を、灰鐘と同じ雰囲気の立体的な絵にしました。歩ける場所・敵の位置・強さは変わりません（?blmap=0 で前の絵）",
  "<b>灰鐘1話の地図が新しくなりました</b> — 煙の上がる村から洞窟までの道と、牙の洞窟の2枚を、灰鐘2話と同じ雰囲気の立体的な絵にしました。歩ける場所・敵の位置・強さは変わりません（?blmap=0 で前の絵）",
  "<b>コボルドの巣穴の地図が新しくなりました</b> — 村はずれの丘と赤い竜の祭壇の間の2枚を、廃坑と同じ雰囲気の立体的な絵にしました。歩ける場所・敵の位置・強さは変わりません（?blmap=0 で前の絵）",
/* CHANGELOG:END */
];
window.dfFillChangelog = function (ul) {
  if (!ul) return;
  ul.innerHTML = window.DF_CHANGELOG.map(function (s) { return "<li>" + s + "</li>"; }).join("");
};
