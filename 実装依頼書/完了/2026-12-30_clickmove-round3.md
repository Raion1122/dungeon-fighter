# 探索のクリック移動 3 回目「見せ方と iPhone、既定の切り替え」

- **ステータス**: **完了**（2026-12-30・ブランチ duet/20261230-cm-r3・基準 main `3c2013f`）・push していない（合流と push は監督の窓）
  - コミット: `f7332d6` おまかせボタン／`2e4de11` 方向の案内／`d5f2cfb` iPhone の拡大止め／`e494aab` 既定をクリック移動に／`7351fda` ボタンの位置とスマホの床 (html) の直し／`b7954c3` 道具／この記録のコミット
- **設計書**: `dev-meetings/2026-12-26_click-to-move.md` §4 の 3 回目・判断 4・5・13・14・20・小さな点 17・§6
- **既定が変わった**: クエリ無しで開くとクリック移動。`?clickmove=0` か右下の「おまかせ」で今の自動探索。
- **changelog**: 1 件を残す（既定が変わるので）。「<b>クリックで歩けるように</b> — 探索は床を押すとそこが光り…盤面の右下（ログ欄・HP欄のすぐ上）の『おまかせ』で今までの自動探索に戻せて…」。index.html を変えるコミットごとに、同じ 1 件を中身に合わせて書き足した（最後の形が上）。

## 作り（`index.html`）

| # | 中身 | 判断 |
|---|---|---|
| 1 | **始めの決め方を 1 か所に** `clickMoveDecideMode`: URL `?clickmove=0/1`（と sessionStorage の写し。**0 も写す**）＞ 検証の印（`navigator.webdriver`・`?autoplay`・`?autodebug`・`?diag=1` ならおまかせ）＞ 保存した選択（`localStorage dragonfighters.clickMovePref`）＞ 既定 = **クリック移動**。`CLICKMOVE_ON` は `let` に | 5 あ・14 あ・15 |
| 2 | **おまかせボタン** `#cmToggle`: 盤面の右下（ログ枠・下の HP 欄の見えている方の上の辺 + 8px。200ms ごとに実際の位置で合わせる）。押すとおまかせ（「おまかせ中／押すと自分で歩く」と金色）・もう一度でクリック移動。選んだ方を localStorage に覚え、URL の写しは消す（次のクエストは覚えた方）。戦闘中に押したら「戦闘のあとで替わる」と出して、戦闘が終わってから替える。防衛戦では出さない。**検証の印で開いたときは置かない**（検証の道具の画面は今と同じ） | 4 あ・5 あ・19 |
| 3 | **部品は初めて使うときに 1 回だけ置く** `clickMoveInit`（光・×・50ms の見張り・検証の口）。始めがおまかせなら、ボタンで替えるまで 1 つも置かない | §3 |
| 4 | **残りの敵／まだの部屋の方向の案内** `#cmHint`: クリック移動で立ち止まって 1.5 秒・見えている敵がいないときだけ、主人公から 64px の所に小さな矢印と「敵 あと N」（敵がいなければ「まだの部屋」）。片付いた・出口や寄り道へ歩いている・戦闘や語りの間は出さない。向きだけ（霧の中の位置は見せない） | 小さな点 17 |
| 5 | **iPhone のダブルタップ拡大を止める**: クリック移動のときだけ html と body に `cm-on`、`html.cm-on, body.cm-on, #nodeLayer, 主人公, 仲間` に `touch-action: manipulation`（ピンチは今のまま）。スマホでは body の高さが 0 で、床を押すと当たるのは html だった（(15) で見つけた） | 13 あ |
| 6 | 行き先の印（12/29 の光る床・×）は作り直していない。既定でも同じく出ることを (13) で確かめた | 12 |

- おまかせ（`CLICKMOVE_ON=false`）では、クリック移動の部品は 1 命令も走らない（ボタンの見張り 200ms は画面のボタンの出し入れと置き場所だけ）。乱数・`sleepMs`/`await`・敵と戦闘の計算・`?formation` などの旗には触れていない。

## 判断したこと（依頼に書かれていなかった所）

1. **検証の印で開いたときはおまかせボタンを置かない**。道具の `page.mouse.click`（40 本）がボタンを押して替わる事故を防ぎ、検証の画面を今と同じに保つため。`?clickmove=0/1` を付けたときは置く（measure の `?clickmove=0` の腕はボタンありで main と一致）。
2. **`?clickmove=0` も写しに残す**（2 回目までは消していた）。既定がクリック移動になったので、消すと酒場から入ったときに 0 が効かない（判断 15）。これに合わせて verify_click_move の (0) の期待値を `null` → `"0"` に直した（新しい既定に合わせた正当な直し）。
3. **ボタンを押したら URL の写しを消す**。消さないと `?clickmove=1` で一度開いた人がおまかせを選んでも、次のクエストで写しが勝ってしまうため。
4. **ダブルタップ止めは body だけでなく html にも**。指 1 本のスクロール・ピンチは manipulation でも残る。body の子の UI（ログ枠など）でもダブルタップの拡大は止まる（CSS の仕様で親の値が効くため）。ピンチは今のまま。酒場・街ほかの画面は変えていない。
5. **方向の案内は向きだけ**。霧の中の敵の位置そのものを見せないよう、主人公のそばに矢印を置いた。
6. **判断 20（出来事の場所の印）は見送り**（坂田さんは動画の確認なしで公開を選んだ）。設計書の判断 20 の欄に書いた。

## 道具

- `tools/verify_click_move.js` に r3（既定の流し方に入れた）: (13) 行き先の印が既定でも出て消える／(14) おまかせボタン（本物のクリック）・覚える・戦闘のあと・重ならない／(15) 390×844・`page.touchscreen.tap`／(16) 素の index.html の分岐（webdriver を検証のページの中だけで false にして代用。起動の見張り `js/start-guard.js` には酒場から来た想定の referrer と時刻）＋決める関数の 10 通り／(17) 方向の案内。負のコントロール `--negative nodefault`（→ (16) 赤）・`--negative notouch`（→ (15) 赤）。`--shot3 <フォルダ>` で画面の写し。
- `tools/measure_smooth_motion.js --clickmove` に 4 本目「`?clickmove=1` → おまかせボタン（本物のクリック）でおまかせ」を足した（`measureVisArm` に `opt`）。
- (15) の「拡大しない」: ヘッドレスの Chrome はダブルタップで拡大しない（touch-action を外しても拡大 1 のまま＝実験で確かめた）。そのため、床の上の touch-action（当たる要素と親）が manipulation であることを主な物差しにし、`visualViewport.scale === 1` も見る。本当の iPhone で拡大が止まるかは実機でしか確かめられない。
- ⚠ verify_click_move を全部（core・r2・11・13・r3）通すと 10 分を超える。r3 は `--only r3` で分けて流した。

## 検証（1 本ずつ前景・最終の版）

| 道具 | 結果 |
|---|---|
| verify_click_move `--only r3`（(13)〜(17)） | **5/5 緑**（素の既定・クエリ無しで光・×・案内・ボタン・タップ） |
| verify_click_move `--only core,r2,11,13`（1・2 回目の分） | **17/17 緑** |
| verify_click_move `--negative nodefault --only r3` | 予告どおり (16) が赤（ほかも「素の既定がクリック移動でない」で赤） |
| verify_click_move `--negative notouch --only r3` | 予告どおり (15) だけ赤（床の上 = html:auto） |
| verify_click_move `--negative idleguard / anytarget --only core`・`nowalkfirst --only r2`・`blindswing --only 13` | 4 本とも予告どおり赤 |
| (12) `--play goblin-mine` / `--play haigane-ch1` | 緑（制覇 324 秒）／緑 |
| measure_smooth_motion `--clickmove`（基準 = `git show 3c2013f:index.html`） | **9/9 緑**。e3a 70 件・e3b 93 件と乱数 2 回・e3c sleep 40 / wait 10 / ally 10 / enemy 10 が、既定（検証ではおまかせ）＝`?clickmove=0`＝`?clickmove=1` からボタンでおまかせ＝`3c2013f` の 4 つとも一致 |
| measure_smooth_motion `--glideexplore` / `--followvis` | 10/10 / 7/7 |
| verify_explore_flicker | 8/8 PASS（逆戻り 0・跳び 0） |
| verify_simul_explore | 14/14（1 回目は `Runtime.callFunctionOn timed out` で測定不能 → 1 回だけ流し直して緑） |
| verify_corner_check | 19/20（赤は (5b) だけ＝承認済みの既知の赤） |
| driver_grid_p5 | 103/103 |
| probe_raider_a2_realplay | 12/12 |
| probe_combat_jitter / `--negative` / `--clickmove` | 3/3 / 予告どおり赤 / 3/3 |
| driver_trap_disarm | 44/44 |
| probe_enc_glide / `--clickmove` | 2/2 / 2/2 |

- 流し直し: verify_simul_explore を 1 回（上）。verify_click_move を全部まとめて流すと 10 分の時間切れになったので、r3 と 1・2 回目の分に分けて流した（落ちたのではなく時間切れ）。
- 画面の写し: `%LOCALAPPDATA%\df-duet\notes\2026-12-30_clickmove-r3\` の `pc_glow.png`・`pc_hint.png`・`sp_glow.png`・`sp_hint.png`（webdriver を false にした素の既定で撮影）。⚠ 案内の写しは、道具が「見えている敵」の物差しを空にして撮ったもの（本当の遊びでは、見えている敵がいるときは出ない）。

## 残り・実機でしか確かめられない点

- iPhone Safari で、床をすばやく 2 回押しても拡大しないか（エミュレーターでは拡大そのものが起きない）。
- 右下のおまかせボタンが iPhone の画面（セーフエリア・HP 欄の高さ）で押しやすいか・判定パネル（右下の隅）と重なる間の見え方。
- 方向の案内の矢印の大きさ・濃さが「控えめ」でちょうどよいか。
- 画面左上の `[AUTO PILOT] [ I ] でインベントリ`（#info・パソコン幅）は今のまま。クリック移動が既定になったので、言い方を変えるかは別に決める。
- おまかせに残る「閉じた扉・壁の向こうの敵への素振り」（2 回目の決めてほしいこと 2）・塔の (12) は今回の範囲外のまま。
