# 探索の見た目の位置の土台（設計書の 1 回目・?visexplore）

- **ステータス**: **完了**（2026-12-24・ブランチ duet/20261224-0039・基準 main `4fb4fdd`）
  - 実装・道具・changelog = `53a49df`
- **設計書**: `dev-meetings/2026-12-23_realtime-explore-formation.md` §4-1・§6 の 1 回目（判断 1〜6 はすべて「おすすめ」で承認済み）
- **やらないこと**（2 回目以降）: 静かなマスで止まらない・仲間ごとの追い方・隊形。5 回目（計算が変わる）は作らない。

## 原因（直す前のちらつき）

探索の仲間の手番（`exploreAllyTurn`・置き去り救済 `exploreRallyToPlayer`）は、確定パス（`__simulResolving`）で
仲間の**論理の位置を 1 人ずつ一瞬で最終のマスへ置き**、再生パスで「from へ戻してから to へ滑らせる」。
描画は論理の位置をそのまま描くので、確定パスの途中の待ち（`apTryTravelCast` など）に描画が入ると、
仲間が行き先に一瞬映ってから元へ戻って滑り出す（逆戻り・1 コマ 96px の跳び）。

## 作り（`index.html`）

| 場所 | 中身 |
|---|---|
| 新規ブロック（`simulExploreMode` の直前・`var VISEXP_ON` 〜 `window.__visExpWillSwap`） | 見た目の位置 `visExp`（主人公と生きている仲間ごとに x・y・速度）。1 本の rAF（`visExpFrame`）で全員を動かし、動いた人がいれば `updatePositions()`。slideAnim は通さない。乱数なし |
| 追う先 `visExpTarget` | 主人公 = いま歩いている 1 マスの行き先（`visExpHeroGoal`、`heroSlideOneTileExplore` が slideAnim の前に置き finally で外す）。なければ論理の位置。仲間 = 確定パスの間は確定の前の位置、確定のあとは確定した最終の位置（`visExpHold`、`exploreAllyTurn`・`exploreRallyToPlayer` の確定の始まり／再生の前／再生のあとに 1 行ずつ）。なければ論理の位置 |
| 動かし方 `visExpIntegrate` | 巡航の上限 0.45px/ms・加速の上限 0.45/120 px/ms²（着く手前は √(2ad) で減速・減速は 2 倍まで）。差が 1.5 マス超 = 小走り 0.55px/ms（前の最速 0.47 の ×1.2 以内）・3 マス超 = 1 コマ 15px まで。1 コマの動きは常に 15px まで（<16px を作りで保証）。5 マス超（ワープ・ノードの入れ替え）と地図（`MAPDEF`）の替わり目は論理の位置へ置き直す |
| `renderWorld`・`computeCameraTarget` の先頭 1 行 | `withExploreVisual` で、描画とカメラの間だけ見た目の位置へ差し替え、終わったら論理の位置へ必ず戻す（B の型） |
| `renderWorld` の `computeVisibleTiles()`・`tickIdleChatter()` | 差し替え中は飛ばし、`withExploreVisual` が差し替えの**前に**論理の位置で回す。⚠ 視界 `visibleTiles` は遭遇の始まり（`isEnemyVisibleToParty`）に使われるので、見た目の位置で計算すると計算が変わる。B の型はここを見ていなかった |
| `encGlideCapture` の先頭 | `visExpHandoff`: 戦闘が始まったら見た目の rAF は書くのをやめ（止めた位置で描き続ける）、開戦の滑りが控えるとき（主人公・敵 → 仲間の 2 回）に見た目の位置を渡し、渡した人から論理の描き方へ戻す = 2 本で書き合わない。受け渡しが来なければ 4 秒で論理の描き方へ戻す（保険） |

- **戻すスイッチ**: `?visexplore=0` = 今の描き方。描画とカメラの入口で `VISEXP_ON` を 1 回比べるだけで、新しいコードには入らない
  （ほかの差し込みも `visExpEngaged()` か `visExpHold` が null で何もしない）。既定はオン。
  `?autoplay>1`・`__simulCollapse`（検証ツールの早送り・畳み）でも使わない。セーブには書かない。
- **触っていないもの**: 罠・判定・戦闘の計算・論理の位置（`playerX/Y`・`ally.x/y`）・乱数・`sleepMs`/`await` の回数・
  `dfCornerCheck`/`dfCornerChoice` 周り・`tools/verify_corner_check.js`。

## 道具

- `tools/verify_explore_flicker.js` — B（`duet/20261223-130240`）から持ってきて合わせた。描画の外側／内側の判定を
  `window.__visExpWillSwap` で見る。**(c) 見た目と本当の位置の差**（f3・1.5 マス超のコマ 0）を追加。
  `--negative` は既定で main `4fb4fdd`、`--negative --qs visexplore=0` で今の版のスイッチ OFF。
- `tools/measure_smooth_motion.js --visexplore` — ON と `?visexplore=0` を同じ乱数・同じ L 字（10 マス・4 マス目で判定パネル・
  7 マス目で罠の当たり）で比べる腕を追加（B の探索 glide 腕の起動レシピと記録係を流用）。
  (e3a) 論理の記録・(e3b) 出来事の順・乱数・HP・(e3c) 呼び出し回数・(v2a) 見た目の 1 コマの跳び・(v2b) 速さ p95・(v2c) 差。
  負のコントロール `--negative visleak`（差し替えのあと論理へ戻さない）で e3a が赤になることを確かめた。

## 数（前後）

verify_explore_flicker（廃坑・仲間 3 人・heroAI を止めずに素の速度・探索のコマ 32 秒以上）

| 版 | 逆戻り | 跳び（≥16px） | 最大の 1 コマ | 見た目と本当の位置の差の最大 |
|---|---|---|---|---|
| 直す前 main `4fb4fdd`（`--negative`） | 18（仲間 4・7・7） | 42（仲間 14 ずつ） | 96px | —（見た目 = 論理） |
| 直す前 今の版 `?visexplore=0` | 13 | 31（主人公 1 = 46px・仲間 10 ずつ） | 96px | — |
| 直した後 1 回目 | 0 | 0 | 15px | 96px（1.00 マス）・1.5 マス超 0 コマ |
| 直した後 2 回目 | 0 | 0 | 15px | 96px・0 コマ |
| 直した後 3 回目 | 0 | 0 | 15px | 96px・0 コマ |

- 差の最大 96px は、確定パスで仲間の論理の位置が先に最終のマスへ置かれた瞬間（見た目はまだ前のマス）。作りどおり。
- measure `--visexplore`: 見た目の 1 コマの最大 ON 13.86px / OFF 96px。主人公の見た目の速さ p95 ON 0.351 / OFF 0.430px/ms・
  最大 ON 0.45 / OFF 0.555px/ms（前の最速を超えない）。差の最大 ON 96px。

## 検証（すべて前景で 1 本ずつ）

| 道具 | 結果 |
|---|---|
| verify_explore_flicker ON | 3/3 回とも 4/4 PASS（逆戻り 0・跳び 0・最大 15px・差 ≤1.5 マス） |
| verify_explore_flicker `--negative`（main）/ `--negative --qs visexplore=0` | どちらも予告どおり赤（exit 0） |
| measure_smooth_motion `--visexplore` | 7/7 緑（e3a 70 件一致・e3b 93 件と乱数 2 回一致・e3c sleep 40/wait 10/ally 10/enemy 10 一致） |
| measure_smooth_motion `--negative visleak` | 予告どおり e3a 赤（e3b・e3c も赤） |
| verify_simul_explore | 14/14 |
| verify_corner_check | 20/20（exit 0） |
| driver_grid_p5 | 103/103 |
| probe_raider_a2_realplay | 12/12 |
| probe_combat_jitter | 緑 3 回（1・3・4 回目 3/3）。2 回目は c0 だけ赤 = 戦闘のコマが 28.0 秒で 30 秒に届かず（240 秒の上限で打ち切り・逆戻り 0・跳び 0）。観測不足なので流し直した |
| driver_trap_disarm | 44/44 |
| probe_enc_glide | 1/2: GL1 赤 25.5px（enemy0）。**main `4fb4fdd` でも同じ回に赤 24.8px（enemy0）** = 前からの揺れ（12/23 の記録の 22.9〜24.3px と同じ）。見た目の位置は敵に触らない。E1 緑 |

## 開発確認ページ用

- `C:\Users\PC_User\AppData\Local\df-duet\logs\20261224-visexplore\visexplore_on_off.mp4`（左 = 直した後・右 = `?visexplore=0`・12 秒）
- `...\visexplore_on_off_slow50.mp4`（同じものを 0.5 倍速）・`...\visexplore_contact.png`（連続の画面写真）
- ⚠ ヘッドレスの撮影では人物の絵が映らず、名札と HP の棒だけが動く（ON/OFF とも同じ。撮り方の問題）。
  動きの違いは名札で分かるが、実機（iPhone）で見てもらうのがよい。

## 2 回目への申し送り

- 見た目の位置は「確定したマス」を追うので、主人公の論理を先に進める 2 回目（`?glideexplore` の先着け）では、
  `visExpHeroGoal` を先着けしたマスにするだけで見た目は今の作りのまま乗るはず。休止・先着けの判定は B の部品を使う。
- 主人公の見た目は 1 マス約 0.33 秒で着き、論理（380ms）より少し早い。2 回目で止まらずに歩くときは、
  加速と減速が 1 マスごとに入らないよう、行き先が続くときは減速しない（√(2ad) の d を道の残りで測る）作りにする。
- `withExploreVisual` は計算に効く描画の中身（視界・独り言）を差し替えの前に回している。renderWorld に
  位置を読んで状態を書く処理を足すときは、同じように差し替えの外へ出すこと。
