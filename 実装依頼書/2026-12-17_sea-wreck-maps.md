# 近海の難破船のマップを廃坑の縮尺へ — 2 部屋(24×16 ×2)を 2 枚(道中 33×22・海蝕洞 39×23)に

- **起草**: 2026-12-17(計画窓) / **ステータス**: **承認済(2026-12-17)**
- **依頼者の決定(2026-12-16〜17)**: 戦闘マップ描き直しの 5 回目。絵は **道中 v5(`sea-wreck-approach-v5`)と海蝕洞 v3(`sea-wreck-cave-v3`)** で採用。**J1 = 甲板は「外」の見え方**(2026-12-17 依頼者の決定「甲板は外の見え方で、難破船から実装を始めてください」)。
- **前例(写す元)**: 火口の社 `実装依頼書/2026-12-16_crater-shrine-maps.md`(`CRATER_MAP_OFF`)/ 砂漠の墳墓 `2026-12-16_desert-tomb-maps.md`(`DESERT_MAP_OFF`)。⭐ やり方は同じ。5 回目の 2 本のうち、**こちらを先に**実装する(菌糸洞が `WRECK_MAP_OFF` の隣に宣言を置くため)。
- **今の近海の難破船**: `buildSeaWreckRun` の 2 ノード・`ROOM_PAINTINGS_DEF["sea-wreck"]` の `n0big`/`n1big`(どちらも 24×16)。本件は**部屋の作りだけ**を差し替える。敵の数値・数・報酬・台詞・A2 の文面は変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 依頼者の決定

- **J1. 道中(甲板)は「外」の見え方にする = 決定**
  - `a0big` に `outdoor: true` を付ける。入った瞬間から船の全景が見え、2 つに折れた船だと分かる。火口の社・墳墓・霜の砦の道中と同じ。
  - 奥の海蝕洞は今と同じ屋内扱い(`outdoor` 無し)。
- ほかの点(敵の置き場所・判定の場所)は §5・§6 の案で進める。


## 0-1. 項目の割り方(裏実行 2 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 **✅ 完了 `1674897`(焼き)/ `6731883`(本体 + changelog)/ `46e6ae4`(§8 言い直し)**(実測は §13) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4 の表を**そのまま写す**)/ `WRECK_MAP_OFF`(`?wreckmap=0`)+ `buildSeaWreckRun` の新しい 2 ノード / A2 の位置(§6)/ 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が表と全行一致・孤立 0・lint error 0・1 周クリア(推奨 Lv5・4 人・autoplay)・`?wreckmap=0` で今の 2 ノード |
| 2 受入 **✅ 完了 `99316c3`(smoke §8 + 負のコントロール 3 本 + 罠E)/ `274e52b`((6a) 基準を `?__base=6` へ前倒し)**(実測は §14) | §8 の言い直し・新しい check・負のコントロール / (6a) 基準の前倒し(§9)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` が予告どおり赤・非退行緑 |

---

## 1. 目的

1. 近海の難破船の戦闘マップを、廃坑ほか 10 か所と同じ縮尺・描き込みにする。
2. 話の流れ「砂浜から船へ乗り込む → 左の甲板 → 渡し板か南の砂州で海の割れ目を越える → 右の甲板 → 船倉へ続く破孔」「船倉 → 海蝕洞 → サメの顎の祭壇」を、**道中 1 枚 + 奥 1 枚**で見せる。
3. 旧 2 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `7f52f7c` で見た値)

- `buildSeaWreckRun`: n0 浸水した甲板 / n1 海蝕洞の祭壇(boss)。どちらも `[6,16,21,39]`・start (18,13)。出口 n0→n1 `at:[39,13]`・hint `always:true`(「破れた甲板の奥、船倉へ続く闇が口を開けている」)。
  - n0 slots: sahuagin ×2 + plagueFrog ×1(北西)/ sahuagin ×1 + plagueFrog ×1(東)。n1 slots: sahuagin ×1 + plagueFrog ×2 + boss `[35,13,"sahuaginChieftain"]`(`displaySize:248`・`bodyRatioX/Y` あり = 大きい)。
- `SCENARIOS["sea-wreck"]`: `trapCount:1`・`trapTypeByNode:{n0:"pit",n1:"miasma"}`・`hiddenChestCount:2`。`NODE_EXTRA_SPAWN_KINDS` = `{ n0:["search","loot"], n1:["search"] }`。ノード id は n0/n1 のままなので**この表は変えない**。
- A2(key `a2_wreck_scout`・知覚 DC14・失敗も無罰)は `nodeEventSpot(2,0)` に出る。新版の spot は §6。
- 難破船は自分の絵を持ち、積み荷(lost-cargo)の `CARGO_MAP_OFF` を読まない。逆に、ほかの行き先が sea-wreck の絵を借りていないことを `p6Node("sea-wreck"` の数で確かめる。
- ⚠ **旧の値を握っている検証**(計画窓の grep): `verify_lost_cargo.js` の **(8d)**(難破船の絵が `n0big/n1big` のまま、と言い切っている = **項目1 で必ず赤になる**)/ `probe_wreck_map_art.js` / `probe_wreck_pathlen.js`(どちらも旧 2 枚の座標)。`smoke_sea_wreck.js` は座標も絵も握っていない。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行(下の表)。phase (0,0)・period (64.000,64.000)・tile 64。⛔ 既存の行は変えない |
| `assets/` | 焼き上がり `room_sea-wreck_a0_map.jpg` / `room_sea-wreck_a1_map.jpg`(旧 2 枚は消さない) |
| `index.html` | `WRECK_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["sea-wreck"]` に `a0big`・`a1big` を足す(旧 2 キーはそのまま)/ `buildSeaWreckRun` の頭で `if (!WRECK_MAP_OFF) { …新しい 2 ノード… }`、その下は今の 2 ノードのまま / A2 の spot(§6)/ changelog |
| `実装依頼書/sea-wreck-maps/` | §4 の表 2 枚(`approach-v5.mask.txt`・`cave-v3.mask.txt`)を入れる(検証が本番のマスクと突き合わせる正本) |
| `tools/` | §8・§9 |

| `GRIDS` の鍵 | src | out | cells |
|---|---|---|---|
| `"wreck-approach"` | `..\assets\maps\sea-wreck-approach-v5.png` | `"room_sea-wreck_a0_map"` | (33,22) |
| `"wreck-cave"` | `..\assets\maps\sea-wreck-cave-v3.png` | `"room_sea-wreck_a1_map"` | (39,23) |

⛔ **触らない**: 旧 2 ノードの中身・旧 `n0big/n1big` と旧 jpg 2 枚・`buildScenarioRun` の振り分け行・`ENEMY_TYPES` の数値・`SCENARIOS["sea-wreck"]`・`NODE_EXTRA_SPAWN_KINDS`・A2 の文面・`checkDungeonClear`・`tavern.html`・`world.html`・`audio.js`・`js/df-mapdef.js`。

---

## 4. 地図 — 焼き付けと MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/sea-wreck-approach-v5.png`(2112×1408)/ `assets/maps/sea-wreck-cave-v3.png`(2496×1472)。どちらも `-nogrid` 版あり。 格子は原点 (0,0)・64.000px。
- **焼き**: 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- ⭐⭐ **MASK は下の表が正本。そのまま写す**(作り直さない・ゆるめない)。計画窓が Codex の表を絵に 1 マスずつ重ねて書き直し、4 枚とも目で確かめた(火口の社・霧の館で、つながりの検証は緑なのに壁の上を歩けた不具合の再発防止)。`.` = 歩ける / `#` = 通れない。置き場所: `C:\Users\PC_User\AppData\Local\df-duet\notes\sea-wreck-maps\`。
- 表と絵がどうしても合わない所を見つけたら、**勝手に直さず**マスの位置を報告に書く。

**道中 `a0big`**(33×22・床 270・孤立 0)。渡し板 = 列 14〜18・行 7〜9(3 マス幅)/ 南の砂州 = 行 15〜17。**道は 2 本**。海の割れ目・甲板の穴(列 8・行 7〜8)・木箱の列と仕切り壁(列 23〜24・行 5〜10)は塞ぐ。

```
#################################
#################################
#################################
#################################
########......###########..######
#####.........###########.......#
#####.........#####....##.......#
#####...#..............##..######
#####...#..............##....####
####...................##.....###
..............#####....##....####
..............#####.........#####
###...........#####..........####
####..........#####.............#
#####.........#####.........#####
#####......................######
######.###..............#########
############............#########
############..######....#########
#################################
#################################
#################################
```

**奥 `a1big`**(39×23・床 349・孤立 0)。船倉(列 2〜8)→ 洞の北の道(行 4〜9)と南の道(行 12〜16)→ 祭壇の前(列 26〜34・行 7〜13)。倒れたマスト・大岩・潮だまり(列 20〜21・行 11 の小さい水たまりも)・祭壇は塞ぐ。

```
#######################################
#######################################
###########..##########################
###########..#....#####################
###########..............##############
###########.............###.###########
##......##..............##..###########
##......##..............##......#...###
##...............#.......#.........####
................###.....##.........####
.........##....####................####
.........##########.##.............####
...............####................####
................###.................###
####....##...................##########
####....##...............#..###########
##......#..##...........##...##########
##.....#######...###...####..##########
##############...####...###############
#######################################
#######################################
#######################################
#######################################
```

- 両方に `node: true`・`sealRing: true`・`tileBounds` = §5 の rect。`outdoor: true` は `a0big` だけに付ける。`a1big` には付けない。
- **gates**(絵ローカル): `a0big` = `right:[29,9]` / `a1big` = `left:[0,11]`。⚠ 書き方は火口の社の a0big / a1big に合わせ、lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通す。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は火口の社・墳墓と同じ: **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 奥 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「浸水した甲板」(start) | n1「海蝕洞の祭壇」(boss) |
|---|---|---|
| 絵 | `a0big` | `a1big` |
| 起点 | 西の砂浜 絵ローカル (2,10) → global (22,13)(`start` を明示) | 左ゲート (0,11) → global (17,13)、`NODE_ENTRY_INSET` で (19,13) |
| 敵(絵ローカル → global) | 渡し板のたもと = sahuagin (11,7)→(31,10)・sahuagin (12,8)→(32,11)・plagueFrog (11,12)→(31,15) / 破孔の手前 = sahuagin (27,9)→(47,12)・plagueFrog (26,12)→(46,15) | sahuagin (29,10)→(46,12)・plagueFrog (30,8)→(47,10)・plagueFrog (30,12)→(47,14) / **boss sahuaginChieftain (32,10)→(49,12)**(祭壇の前) |
| 出口 | 破孔の手前 絵ローカル (29,9) → `at:[49,12]`・`dir:"right"`・hint は今の文のまま | `[]` |

- 敵の数と顔ぶれ・ノード名・出口の hint は今と同じ。
- ⭐ 距離の決まり(計画窓の計算で満たしている。実装後に実測する):
  - n0: 起点 → 最初の群れ 9.2 以上(> 交戦 4.17)/ A2 の spot → 最初の群れ 6.3 以上 = A2 が先に開く / 2 群の最短 14.6(> 12.5)= 別の戦闘。
  - n1: 入場 → 全員 27.0 以上(≥ 13)/ 4 体の最大ペア 4.0 = 1 つの戦闘。頭目の体が大きいので、`unitBodyTiles` で体のマスが全部 `.` であること(周り 5×5 は全部 `.`)。
- 敵のタイルは全部 `.`。`p6Node` は rect・`paint`・`density:0`・`start` を全部明示する。
- 奥のボスは入場から約 30 タイルと遠い。火口の社(29 タイル)は autoplay で届いたので駆動の直しは要らない見込みだが、**1 周クリアで必ず確かめる**。届かなければ霜の砦の直し方に合わせる。

---

## 6. イベント

- **A2(足跡を読む)の spot**: 文面は「濡れた板には、水掻きのある足跡」。新しい絵では足跡が砂浜の列 0〜7 にあるので、spot を **`nodeEventSpot(5,0)`(絵ローカル (5,10))** にする(火口の社の分岐と同じ形で 1 行足す)。`?wreckmap=0` とほかの行き先は従来どおり。
- 罠・宝箱は位置を握っていない(床 `.` からしか湧かない)= 付け替え無し。握っていれば報告に書く。

---

## 7. 撤退スイッチ

- **`?wreckmap=0`** — 今の 2 ノード(24×16 ×2)に戻す。`WRECK_MAP_OFF` を `CRATER_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。読む場所は `buildSeaWreckRun` の頭と A2 の spot の 2 か所だけ。旧経路は 1 バイトも書き換えない。
- ⚠ 宿から入ると URL のスイッチは index.html へ渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — 言い直しと追加

- **言い直し(項目1 と同じ実行で入れる)**: `verify_lost_cargo.js` の **(8d)** を「難破船の絵が**難破船自身の** `a0big/a1big`(既定)・`?cargomap=0` でも同じ・ボス sahuaginChieftain」に言い直す。見たいのは「積み荷のスイッチが難破船に効かないこと」なので、その意味は変えない。
- `probe_wreck_map_art.js`・`probe_wreck_pathlen.js` は旧 2 枚を見る道具なので、`?wreckmap=0` を付けて旧の腕で緑のままにする。
- **追加(既定 = 新版・`smoke_sea_wreck.js` に足す。お手本 = `verify_crater_shrine.js` の §8)**:
  1. n0 の絵が `a0big`(33×22・`outdoor: true` 付き)・n1 が `a1big`(39×23・`outdoor` 無し)で、`largeRoomSize()` が両方で非 null。
  2. 本番の blocked が `実装依頼書/sea-wreck-maps/` の表 2 枚と**全行一致**。4 近傍 BFS で起点 → 出口・全敵のタイルに届き、孤立 0。渡し板(列 14〜18・行 7〜9)を塞いでも南の砂州で、砂州(列 14〜18・行 15〜17)を塞いでも渡し板で、出口に届く。頭目の体のマスが全部 `.`。
  3. 敵の内訳が今と同じで、§5 の距離の決まりを満たす。
  4. A2 が最初の戦闘より先に開く。
  5. `?wreckmap=0` で旧 `n0big/n1big`・A2 の spot (2,0) に戻る(両腕の反転で測る)。
  6. 起動時 lint error 0・pageerror 0。
- **負のコントロール**(`--negative`・1 変異ずつ・予告の赤が欠けたら exit 1): `a0big` の渡し板と砂州の両方を塞ぐ → 2 が赤 / `WRECK_MAP_OFF` を常に真 → 1・5 が赤 / 頭目のタイルを壁にする → 2 が赤。 罠E の自己検査を入れる。
- **強さ**(assert しない): 専用の道具が無い。1 周クリアの秒数と結果を旧の腕と 2 回ずつ並べて報告する。
- 1 本が 10 分を超えるなら `--part` で分けて流せるようにする。

---

## 9. (6a) の基準と非退行(名指しで前景で流す)

- ⚠ **`verify_lost_cargo.js` の (6a)**(罠の乱数の基準の横断比較)で sea-wreck が正当に drift したら、火口の社と同じ形で**基準を本体コミットへ前倒し**する(`?__base=6` を足す・閾値は緩めない・check は消さない・他の行き先の基準はそのまま)。項目2 で先回りして入れる。
- 流すもの: `smoke_sea_wreck` / `verify_lost_cargo` / `smoke_fungal_cave` / `verify_crater_shrine` / `smoke_desert_tomb` / `smoke_misty_manor` / `verify_frost_hold` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1` / `driver_mapeditor_painting` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk`。
- `driver_mapeditor_painting` の golden が変わるなら同期し、理由を報告に書く。
- 全数走査はしない。検証は前景で流す。

---

## 10. 実機/実感の確認(依頼者)

- PC とスマホで難破船を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。渡し板の上を歩いて見えるか。サハギンの長が祭壇の前に収まって見えるか。

---

## 11. changelog(index.html を触るので必須)

例:「近海の難破船の戦場を、廃坑と同じ大きな 2 枚(2 つに折れた船の甲板・海蝕洞の祭壇)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・数・報酬・台詞・A2 の文面・罠と宝箱の表の変更。
- 地底の菌糸洞(別の依頼書)。
- Codex への新しい絵の依頼(2 枚は決定済み)。

---

## 13. 項目1 の実測(✅ 完了 `1674897`(焼き)/ `6731883`(本体 + changelog)/ `46e6ae4`(§8 言い直し)・2026-12-17・この実行・非対話)

### 13-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`wreck-approach` → `room_sea-wreck_a0_map`(33×22)/ `wreck-cave` → `room_sea-wreck_a1_map`(39×23))を追加し焼いた。旧 2 枚(`room_sea-wreck_n0/n1_map.jpg`)は残した。元 PNG は codex1(`sea-wreck-approach-v5.png` 2112×1408 / `sea-wreck-cave-v3.png` 2496×1472・どちらも 64 の整数倍・**非コミット**)。既存の行は変えていない。`LINT_PAINTING_ASPECTS` は足していない(33×22=3:2・39×23 は在庫)。
- `index.html` に 4 か所: ① `WRECK_MAP_OFF`(`?wreckmap=0`)を `CRATER_MAP_OFF` の隣に宣言 / ② `ROOM_PAINTINGS_DEF["sea-wreck"]` に `a0big`(道中 33×22・**outdoor: true**(J1)・gates right 29,9)/ `a1big`(海蝕洞 39×23・**outdoor 無し**・gates left 0,11)を追加(旧 n0big/n1big 据置)/ ③ `buildSeaWreckRun` の頭で `if (!WRECK_MAP_OFF)` の新 2 ノード枝(旧 2 ノードは 1 バイトも変えず下に残す)/ ④ A2(水掻きの足跡・知覚 DC14)の spot を `(scenarioId === "sea-wreck" && !WRECK_MAP_OFF) ? nodeEventSpot(5,0) : …` へ 1 行分岐(足跡の前)。+ changelog 1 行。
- ⭐ 既定 = 新 2 ノード(**浸水した甲板** start → **海蝕洞の祭壇** boss)。敵の顔ぶれ据置(n0 = sahuagin 3 + plagueFrog 2 の 2 群 / n1 = sahuagin 1 + plagueFrog 2 + sahuaginChieftain)。

### 13-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない。許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%)

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_sea-wreck_a0_map.jpg`(道中・approach-v5) | 2112×1408 (0.97 MB) | 33×22 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |
| `room_sea-wreck_a1_map.jpg`(海蝕洞・cave-v3) | 2496×1472 (0.65 MB) | 39×23 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |

- 2 枚とも格子線が強く、恒等焼きで縦横とも drift 0.00 / 位相 0.75 / score 100%(火口の社・墳墓と同じ)。

### 13-2. MASK が表と全行一致(`tools/_wreck_mask_check.py`・throwaway で実測)

- 本番 `index.html` の `a0big.blocked`(22 行 × 33 桁)= `実装依頼書/sea-wreck-maps/approach-v5.mask.txt` と**全行一致**。`a1big.blocked`(23 行 × 39 桁)= `cave-v3.mask.txt` と**全行一致**(RESULT: ALL MATCH)。表をそのまま写し、ゆるめ・作り直しはしていない。
- **純粋な MASK 表の 4 近傍 BFS(sealRing 無し・起点 a0big local (2,10)・a1big local (2,11))= 孤立 0**(a0big 床 270/到達 270・a1big 床 349/到達 349)。表はそれ自体で完全連結。

### 13-3. sealRing と外周の '.' のずれ(§4 の予告どおり・報告のみ・直さない)

- 本番は MASK に加えて `sealRing: true` が外周 1 タイルを塞ぐ(fog/境界)。**ゲート(a0big right (29,9)・a1big left (0,11))は門番で素通し**するが、それ以外の外周の '.' は壁になる。
- 実機の 4 近傍 BFS(起点から・`isTileWall` = sealRing 込み)= a0big 床 270/到達 268/**孤立 2**・a1big 床 348/到達 345/**孤立 3**。この孤立は **sealRing が外周(主に西/東の縁)の '.' を壁に変えて生まれた縁の小ポケット**で、起点・出口・全敵・ボスの通り道には乗らない(13-4 の 1 周クリアで全域を踏破)。純表は孤立 0(13-2)= **表の欠陥ではなく sealRing の既知の作用**(火口の社・霧の館と同じ)。ゲーム上は無害。

### 13-4. 敵の最終座標・起点/入場からの距離(実機 BFS で実測。melee 交戦 ≈ 4.17 タイル / DETECTION 12.5 タイル)

写像: a0big = 絵ローカル + (20,3) / a1big = 絵ローカル + (17,2)。

| ノード | 起点/入場(global) | 敵・ボス(global) | 起点/入場からの距離(実測) |
|---|---|---|---|
| n0 浸水した甲板 | (22,13) = 絵ローカル (2,10)(`start` 明示) | 渡し板のたもと sahuagin (31,10)・sahuagin (32,11)・plagueFrog (31,15) | **9.49 / 10.20 / 9.22**(最寄り 9.22 > 4.17) |
| | A2 spot = (25,13) = 絵ローカル (5,10)(`nodeEventSpot(5,0)` = 足跡の前) | 破孔の手前 sahuagin (47,12)・plagueFrog (46,15) | **25.02 / 24.08** |
| | | **渡し板の群れ ↔ 破孔の手前 = 最短 14.0 超** > 12.5 = **別の戦闘**(各群れ内の最大ペア < 12.5 = 1 戦闘) | — |
| | | 出口 = right ゲート (49,12) = 絵ローカル (29,9) の東の破孔 | — |
| n1 海蝕洞の祭壇 | 入場 (19,13) = 絵ローカル (2,11)(左ゲート + INSET) | 手下 sahuagin (46,12)・plagueFrog (47,10)・plagueFrog (47,14) | **27.02 / 28.16 / 28.02** ≥ 13 |
| | | **boss sahuaginChieftain** = (49,12) = 絵ローカル (32,10)(祭壇の前) | **30.02** ≥ 13 |
| | | 4 体の最大ペア間 = 4.0 < 12.5 = **1 つの戦闘** / 頭目の体のマス(displaySize 248・bodyRatio あり)周り **5×5 が全部 '.'**(実測 `bossBody5x5=true`) | — |

- 全敵・ボス・起点・出口が実機 BFS で到達可(`slotsReached` / `bossReached` すべて `ok:true` / `floor:true`)。

### 13-5. 1 周クリア・両腕の反転(前景・port は 8765 不使用・`tools/_wreck_play_probe.js`(throwaway・削除済))

- **既定アーム**(卓 forcequest → 出発 → index・autoplay=30・4 人・xp12000=推奨 Lv5):entry n0・**nodes 2**・boss n1・paints **[a0big,a1big]**・boss **sahuaginChieftain**・pageerror 0。autoplay で **1 周クリア(CLEARED・113 秒・全域踏破)**。⇒ サハギンの長(入場から 30 タイル)まで戦闘が届いて撃破 = 火口の社(29 タイル)と同じ結論で**駆動の直しは不要**。
- **OFF アーム**(`?wreckmap=0`・depart で URL が渡らないので document-start で注入):`WRECK_MAP_OFF`=true・entry n0・**nodes 2**・paints **[n0big,n1big]**・boss sahuaginChieftain = **旧 2 ノードへ反転**(pageerror 0)。
- `tools/smoke_sea_wreck.js`(素・port 10722)= **12/12 PASS**(E2 entry=n0/nodes=2・E3 boss sahuaginChieftain・E4 A2 perception DC14 rogue,elf・E5 罠 pit/miasma・Z pageerror 0 = **起動時 lint error 0**)。smoke は旧 rect/paint を握らないので言い直し不要(全緑)。
- ⚠ **A2 が最初の戦闘より先に開く点は smoke で A2 の登録(知覚 DC14)を確認**したが、throwaway の実機計測では autoplay 下で A2 の発火フラグをきれいに拾えなかった(計器の不備・`beforeCombat=false` は false negative の可能性)。設計上は A2 spot (25,13) → 最寄り敵 9.22 で入場時に戦闘が latch しないので先に開くはず。**実機での A2-先開きの機械確認は項目2 の新 check((8c) 相当)で縛る**(申し送り)。

### 13-6. 項目2 への申し送り(⛔ 今回は直さない)

- **(A) 変異アンカーの二重一致**(⚠ 項目2 の mutation の `from` に使ってはいけない共有行。原本 `index.html` での出現数):
  - `paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` … 複数(lost-cargo / silent-tomb / witch-hut / frost-hold / misty-manor / desert-tomb / crater-shrine / **sea-wreck**)。
  - `paint: "a0big", density: 0, start: { tx: 22, ty: 13 },` … 複数(frost-hold / misty-manor / desert-tomb / crater-shrine / **sea-wreck** ほか)。
  - ⭐ sea-wreck 固有の一意アンカー = `const a0 = p6Node("sea-wreck", "sea-wreck", "n0", "浸水した甲板", [3, 20, 24, 52]` / `const a1 = p6Node("sea-wreck", "sea-wreck", "n1", "海蝕洞の祭壇", [2, 17, 24, 55]` / `boss: [49, 12, "sahuaginChieftain"],`。項目2 の mutation はこの一意行を使う。
- **(B) §8 の新 check(`smoke_sea_wreck.js` へ・お手本 = `verify_crater_shrine.js` の §8)**:①a0big(33×22・outdoor)/a1big(39×23) で largeRoomSize 非 null ②本番 blocked == 表 2 枚で全行一致 + 4 近傍 BFS(孤立 0・渡し板/砂州の二本道・頭目 5×5 '.')③敵の内訳 + §5 距離 ④**A2 が最初の戦闘より先に開く**(13-5 の計器の不備をここで縛る)⑤`?wreckmap=0` で旧 n0big/n1big・A2 spot (2,0) へ反転 ⑥lint 0。+ `--negative`(渡し板と砂州の両方を塞ぐ / `WRECK_MAP_OFF` 常真 / 頭目タイルを壁へ)+ 罠E。
- **(C) (6a) の罠 RNG 基準の前倒し**(`verify_lost_cargo.js --part index`)= 2 大部屋化で sea-wreck が正当に drift するなら火口の社(`?__base=5`)と同型で基準を本体コミットへ前倒し(⛔ 閾値は緩めない)。項目2 で先回り。
- **(D) 強さ/実機**(§10)= PC/スマホで通しで遊ぶ主観評価は依頼者に残る。
- **(E) throwaway の扱い** … `tools/_wreck_mask_check.py`(全行一致)と `tools/_wreck_play_probe.js`(1 周クリア + 両腕 + スクショ)は**この実行限りの使い捨て**で**非コミットで削除**した。

---

## 14. 項目2 の実測(✅ 完了 `99316c3`(smoke §8 + 負のコントロール 3 本 + 罠E)/ `274e52b`((6a) 基準を `?__base=6` へ前倒し)・2026-12-17・この実行・非対話)

### 14-0. まとめ

- 本番 `index.html` は **1 バイトも触っていない**(マスクは確定済み・本件は受入のみ)。変えたのは `tools/smoke_sea_wreck.js`(§8 追加)と `tools/verify_lost_cargo.js`((6a) 第 6 基準)の 2 本だけ。
- 項目1 で先に入った言い直し 3 本(`46e6ae4`)を**この実行で前景で流して緑を確認**した(下記)。使い捨て(`tools/_vlc_full.txt`・`tools/_wreck_pathlen_now.json`)は削除し、probe が上書きした `tools/_wreck_n0_ingame.png` は `git restore` で戻した(作業前と同じ)。

### 14-1. 前の実行で流せなかった 3 本(先に前景で確認・すべて緑)

| 道具 | 結果 | 備考 |
|---|---|---|
| `probe_wreck_map_art.js`(port 10763) | **8/8 PASS** | 旧 2 枚(n0big/n1big)を見る道具。`?wreckmap=0`(document-start 注入・`46e6ae4`)で旧の腕で緑のまま。img 200・pageerror 0 |
| `probe_wreck_pathlen.js`(port 10771) | **3/3 PASS** | 旧座標の経路長。`?wreckmap=0` で旧の腕。全ゴール到達・n1 遷移 OK・pageerror 0 |
| `verify_lost_cargo.js --part index` | **(8d) 緑**(他は 14-4) | (8d) = 難破船の絵が**自分の** a0big/a1big(既定)・`?cargomap=0` でも同じ・ボス sahuaginChieftain。`46e6ae4` の言い直しが効いている |

### 14-2. `smoke_sea_wreck.js` へ §8 を追加(お手本 = `verify_crater_shrine.js` の §8)— 素 **18/18 PASS**

`§A-§Z`(既存 12・1 バイトも消していない)+ §8 の 6 = **18/18**(port 10722・§8 は 10732)。

| id | 内容 | 実測 |
|---|---|---|
| (8a) | n0 = a0big(33×22・**outdoor あり**)/ n1 = a1big(39×23・**outdoor 無し**)・`__largeRoomSize` が両ノードで非 null | paint `[a0big,a1big]`・lr `[33×22, 39×23]`・src `room_sea-wreck_a0/a1_map.jpg`・outdoor `{a0big:true, a1big:false}` |
| (8b) | 本番 blocked == `approach-v5.mask.txt`(22×33)/ `cave-v3.mask.txt`(23×39)で**全行一致** + 4 近傍 BFS | maskDiff `null`(全行一致)。n0 起点(22,13)→出口(48,12)/全敵 到達・孤立 0・**渡し板を塞いでも砂州で/砂州を塞いでも渡し板で出口へ到達**。n1 入場→ボス到達・**頭目 5×5 が全部 '.'** |
| (8c) | 内訳(n0 sahuagin3+plagueFrog2 の 2 群 / n1 sahuagin1+plagueFrog2+頭目1)+ §5 距離 + A2 spot(25,13)+ 入場 encActive 偽 | 距離は**宣言スロット**(§5・§13-4 と同じ測り方)= n0near **9.22**・2 群 groupMin **14.56**(>12.5)・n1 入場→各敵最寄り **27.02**・頭目 **30.02**。a2Spot **(25,13)**・encActive **false** |
| (8d) ⭐⭐ | **A2(足跡)が最初の戦闘より先に開く**(別ページを `?autoplay=30` で**実際に歩かせ**て計測) | **A2 発火 t=1883ms(位置 (23,13))< 最初の戦闘 t=10391ms(位置 (25,13))**。→ §14-3 |
| (8e) | `?wreckmap=0` で旧 n0big/n1big へ反転・A2 spot が (18,13) へ(既定 = a0big/a1big との両腕反転) | def `[a0big,a1big]`・off `[n0big,n1big]`・offA2 `(18,13)` |
| (8f) | 起動時 lint error 0(`DFMapDef.lintRun` の errors 0・graph の aspect/gate/dir 警告も 0)+ pageerror 0 | lint `{e:[], w:[]}`・pageerror 0 |

### 14-3. ⭐⭐ A2 が最初の戦闘より先に開く — 項目1 §13-5 の `beforeCombat=false` は**計器の不備**だったと確定

- 項目1 §13-5 は「throwaway の実機計測で A2 の発火フラグをきれいに拾えず `beforeCombat=false`(false negative の可能性)」と申し送った。
- 項目2 の (8d) は**別ページを `?autoplay=30` で起こして実際に歩かせ**、`nodeEventFired("a2_wreck_scout")`(A2 発火)と `encounterActive`(最初の戦闘)のどちらが先に立つかを 60ms 刻みで観測した。
- 根拠(今回の実測): **A2 発火 = t=1883ms・そのとき主人公はタイル (23,13)**(起点 (22,13) から東へ 1〜3 タイル・A2 spot (25,13) の半径 240px=2.5 タイル内)。**最初の戦闘 = t=10391ms・そのとき (25,13)**。→ **A2 は戦闘より約 8.5 秒早く開く = beforeCombat=true**。
- 設計の裏付け: A2 spot (25,13) は起点 (22,13) から 3 タイル・最寄りの群れ(宣言 (31,15))まで A2 spot から 6.3 タイル > 交戦 4.17 タイル。入場スナップでも encActive=false(§14-2 (8c))。⇒ §13-5 の `false` は計器の不備で、**本当は A2 が先**。本体コードは直していない(直す必要がなかった)。

### 14-4. 負のコントロール(`--negative`)— **3 / 3 検出成功**・罠E も通過

- アンカーは**原本 `index.html` に 1 箇所だけ**の mask 行 / WRECK_MAP_OFF の URL 読み(§13-6 の一意アンカー)。罠E(他の `tools/*.js` とアンカーの重なり 0)は起動時に通過。

| 変異 | 予告の赤 | 実測の赤 | 判定 |
|---|---|---|---|
| `bridgesandblock`(渡し板 列14-18/行7-9 と砂州 行15-17 を両方 '#') | (8b) | (8b)(reached 124・exitOk false = 西と東が切れる) | ✓(印 4 回) |
| `wreckmapoff`(WRECK_MAP_OFF を常に真) | (8a)(8e) | (8a)(8e)+(確率で)(8b)(8c) | ✓(印 4 回・漏れ無し) |
| `bosswall`(頭目タイル a1big (32,10) を壁へ) | (8b) | (8b)(表と不一致 a1 row10 + ボス到達不可 + 頭目 5×5) | ✓(印 4 回) |

### 14-5. (6a) 罠 RNG 基準の前倒し(§9)— sea-wreck **だけ** が同じ種で drift(正当)→ `?__base=6`

- `verify_lost_cargo.js --part index` の (6a)(既存 19 シナリオの `spawnTraps` を同じ種で横断比較)で **`same:false` は `sea-wreck` ただ 1 本**(606abde 基準で calls **155→210**・罠は pit 1 つ・next も不一致)。他 18 本(desert-tomb 253/253 を含む)はすべて `same:true`。
- これは 2 大部屋化(`6731883`・床のマスが増えた)で起きる**正当な drift**。火口の社(`?__base=5`)と同型で、基準を**項目1 本体 `6731883`(WRECK_MAP_OFF の在る版)** へ前倒し(`SPAWN_BASE_ARM[sea-wreck]=6`・`baseBuf6`・`?__base=6`)。`6731883..HEAD` は index.html byte 不変(`46e6ae4`/`b18f87b`/`99316c3`/`274e52b` は test/docs)なので sea-wreck は**同一 = same:true** に戻る。⛔ 閾値は緩めず・check も消さず・他の行き先の基準(frost `2fd0511` / manor `8268699` / desert `0b3f73b` / crater `d63642c`)は不変。
- 結果: `verify_lost_cargo.js --part index` = **19/19 PASS**((6a) 緑・(8d) 緑)。⚠ `sea-wreck 以外に same:false は無かった`(§9 の「ほかにあれば報告」は該当なし)。

### 14-6. そのほか流した検証(非退行)

- `driver_mapeditor_painting.js` = **106/106 PASS**(golden の変化なし = 同期不要)。
- §9 に並ぶほかの非退行(`smoke_fungal_cave` / `smoke_desert_tomb` / `smoke_misty_manor` / `verify_frost_hold` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk`)は**計画窓が別に流す**(依頼どおり)。
- **強さ**(assert しない)= 時間の都合で新旧 2 回ずつの 1 周クリアは**この実行では未計測**(項目1 §13-5 で既定アームの 1 周クリア 113 秒 CLEARED を実測済み・駆動の直し不要の結論は変わらない)。実機/実感(§10)は依頼者に残る。
