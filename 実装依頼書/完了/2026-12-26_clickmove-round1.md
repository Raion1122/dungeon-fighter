# 探索のクリック移動 1 回目「クリックで歩く芯」（?clickmove=1）

- **ステータス**: **完了**（2026-12-26・ブランチ duet/20261226-1017・基準 main `64ba37a`）・push していない
  - 設計書の直し（判断が決まった・判断 7 は う）= `4f96b80`／実装・道具・この記録 = この記録のコミット
- **設計書**: `dev-meetings/2026-12-26_click-to-move.md` §4 の 1 回目・§2・§3・§5（12/26 決定）
- **既定は変えていない**: `?clickmove=1` のときだけ動く。既定と `?clickmove=0` は今の自動探索（おまかせ）。changelog は実装のコミット（`6be1aa3`）で「試しのスイッチ」として 1 件足したが、**消した（依頼者の決定・12/26）**。既定がクリック移動になる 3 回目で載せる。js/changelog.js は基準 `64ba37a` と同じ中身に戻した。
- **やらないこと**（2 回目・3 回目）: 歩いている途中で敵を見つけたら止まる（判断 8）・出口の矢印まわりの詰まりの確認（(9)(9b)）・行き先の印・おまかせボタン・iPhone の拡大止め・既定の切り替え。

## 作り（`index.html`）

| 場所 | 中身 |
|---|---|
| `CLICKMOVE_ON`（`FIELD_TRAPS_ON` の直後） | `?clickmove=1` を sessionStorage `dragonfighters.clickMove` に写す。`?clickmove=0` で消す（`?fieldtraps` と同じ作法） |
| `document` の click（`openChestAt` の前） | `CLICKMOVE_ON && clickMoveEngaged()` のときだけ `clickMoveOnClick(e)` に回して return。おまかせは今どおり `openChestAt`（判断 6 あ: クリック移動では落とし物の絵も「そこへ歩く」） |
| 新規ブロック（`heroAI` の直前・`clickMove*`） | `clickMoveEngaged`（防衛戦 waves はおまかせ＝判断 19）・`clickMoveBlocked`（戦闘・語り・選ぶ場面・出口の矢印の間は捨てる。判定パネルだけの間は受ける）・`clickMoveTargetAllowed`（body / html / 主人公 / 仲間の絵・名札 / `#nodeLayer` の中。出口の矢印と羊皮紙は除く）・`clickMoveResolve`（主人公のマスから幅優先・`isTileWall` で通れる床・`visitedTiles` の床のうち押したマスにいちばん近いもの＝判断 9・10）・`clickMoveOnClick`（isTrusted だけ・閉じてから 500ms は受けない・出口を選んで歩いている間は受けない＝判断 11）・`clickMoveWatch`（50ms・`CLICKMOVE_ON` のときだけ登録。閉じた時刻を控え、戦闘が始まったら・選ぶ場面が出たら行き先を消す＝判断 3・2）・検証の口 `window.__clickMoveState`（`CLICKMOVE_ON` のときだけ） |
| `heroAI` 足踏みの検知 | `(__cm && clickMoveIdleTick)` のときも数えを 0 に戻す（クリック待ちで揺れ・ワープしない） |
| `heroAI` 行き先を決める段 | `if (__cm) { … } else { 今の ①〜④ }`。おまかせの ①〜④ の行は 1 文字も変えていない（字下げも変えずに else で包んだだけ）。クリック移動は ① 押した床 → ② 敵が見えていなければ落とし物・見つけた宝箱（`findNearestDrop`）→ ③ 出口・寄り道（今の ②' と同じ）→ ④ 止まって待つ（待つ間も休止 `heroTurnPause` は減らす） |
| `heroAI` 届かないとき | クリックの行き先が届かなくなったら、その行き先を消すだけ（`unreachableDropTiles` には入れない＝§2 の 2）。おまかせは今どおり |

- 1 マスの中身（`heroSlideOneTileExplore`）・敵の計算（`exploreEnemyTurn`・`tryStartEncounter`・`detectEngaged`・`computeVisibleTiles`・`runEncounter`）・`?formation`・mapcache・`dfCornerCheck`/`dfCornerChoice`・`verify_corner_check.js`・`キャンペーンシナリオ/` には触れていない。乱数を引かない。`sleepMs`/`await` を足していない。

### 判断 7 う と足す決まりを 1 回目にどこまで入れたか

| 決まり | 1 回目 | 中身 |
|---|---|---|
| 行き先が無いときは落とし物・見つけた宝箱を自動で取りに行く | 入れた | 候補はおまかせと同じ `findNearestDrop`（寄り道の箱は今どおり候補にしない） |
| (1) 敵が見えたら取りに行かずに止まって待つ | 入れた | 取りに行く前に `findNearestAliveEnemy()`（霧の中の敵は数えない）を見る |
| (2) 取りに行く途中で押した床が先・残りは次に止まったときに取る | 入れた | 押した床を ① に置く。着いたら ② に戻る |
| (3) 歩く途中で見つけた宝箱は着いてから | 入れた（作りでそのまま満たす） | 行き先がある間は ② を見ない |
| 歩いている途中で敵を見つけたら止まる（判断 8） | **2 回目** | 設計書 §4 の分け方どおり。今は押した床へ歩き続け、近づけば今どおり戦闘になる |
| 出口の矢印が出る・届かない宝箱で詰まらない（(9)(9b)） | **2 回目** | 矢印の条件は変えていない |

### 1 回目に先に入れた小さな守り（設計書では 2 回目の欄）

- 戦闘が始まったら行き先を消す（判断 3 あ）・選ぶ場面が出たら行き先を消す（判断 2 あ）・出口を選んで歩いている間は床を受けない（判断 11 あ）。どれも数行で、入れないと戦闘のあとに前の行き先へ歩き出す・`nodePendingExit` が残る恐れがあるため。確かめる検証（(7)(10)）は 2 回目。

## 道具

- 新規 `tools/verify_click_move.js`: (0)(1)〜(6)(P1)〜(P3)。`page.mouse.click`（isTrusted）で床を押す。敵の邪魔を除くため、検証のページの中だけで `detectEngaged`・`findNearestAliveEnemy`・`checkAutoAttack`・探索判定・罠を空にする。負のコントロール `--negative idleguard`（(5) が赤）・`--negative anytarget`（(4) が赤）。`--shot <png>` で画面の写し。
- `tools/measure_smooth_motion.js` に `--clickmove --baseindex <基準の index.html>` 腕: 新しい版の既定・`?clickmove=0`・基準の版の 3 つで e3a〜c を比べる（基準の版は別のポートで index.html だけ差し替えて配る。`js/` は基準から変わっていない）。

## 検証（前景で 1 本ずつ）

| 道具 | 結果 |
|---|---|
| verify_click_move | **10/10 緑**（最終の版） |
| verify_click_move `--negative idleguard` | 予告どおり (5) が赤（揺れ 141 回・足踏みの最大 22 tick） |
| verify_click_move `--negative anytarget` | 予告どおり (4) が赤（撤退ボタン・ログ枠・羊皮紙・判定パネルで歩き出した） |
| measure_smooth_motion `--clickmove`（基準 = `git show 64ba37a:index.html`） | **6/6 緑**。e3a 70 件・e3b 93 件と乱数 2 回・e3c sleep 40 / wait 10 / ally 10 / enemy 10 が、既定＝`?clickmove=0`＝`64ba37a` の 3 つとも一致。⚠ この道具は 1 マスの中身を直接動かす（`heroAI` は止める）ので、`heroAI` のおまかせの枝は字下げも変えていないことと `CLICKMOVE_ON` が false で守っている |

- 共通の残りの検証（verify_simul_explore・verify_corner_check・driver_grid_p5・probe_raider_a2_realplay・probe_combat_jitter・driver_trap_disarm・probe_enc_glide・verify_explore_flicker）は、確認のあとなので今回は流していない。

### 途中で見つけたこと

1. 足踏みの負のコントロールが最初は赤くならなかった。クリック待ちの間は休止 `heroTurnPause` が減らずに残り、それが足踏みの数えを毎回 0 に戻していた（守りが効いていたのは休止のおかげだった）。待つ間も休止を減らす形に直した（押してから最初の 1 歩まで最大 12 tick ≈ 360ms 待たされるのも消える）。直したあと、負のコントロールは (5) が赤・本番は (5) 緑。
2. 道具で遭遇を止めると、170px 以内の敵へ自動の素振り（`checkAutoAttack`・視線を見ない）が続き、主人公が動かなくなった。本番では先に遭遇になる距離なので、道具の中だけで素振りも止めた。ただし**閉じた扉の向こう 170px 以内に敵がいると、遭遇にならずに素振りだけが続く恐れ**はおまかせと同じく残っている（確かめていない・2 回目で見る）。
3. 敵の近くでは今どおり 1 マスずつ止まって歩く（1 マス約 1.5 秒）。遠い行き先へは時間がかかる（道具の待ちを道のりに合わせて延ばした）。

## 画面の写し

- `notes/2026-12-26_clickmove/clickmove_round1.png`（`?clickmove=1`・廃坑の最初の大部屋・1280×800）。押す前の主人公 36,13 → 押した床 43,13（赤い丸。道具が写しの上に重ねた印で、ゲームの画面には出ない）。押してから 0.65 秒目で、論理の位置は 40,13。主人公が先頭で右へ歩き、仲間 3 人が一列でついてくる。
