# 地底の菌糸洞のマップを廃坑の縮尺へ — 2 部屋(24×16 ×2)を 2 枚(道中 33×22・地底湖 39×23)に

- **起草**: 2026-12-17(計画窓) / **ステータス**: **承認済(2026-12-17)・難破船の公開後に開始**
- **依頼者の決定(2026-12-16〜17)**: 戦闘マップ描き直しの 5 回目。絵は **道中 v5(`fungal-cave-approach-v5`)と地底湖 v3(`fungal-cave-lake-v3`)** で採用。依頼者の指示(2026-12-17)「難破船の公開まで終わったら菌糸洞も始めてください」。
- **前例(写す元)**: 火口の社 `実装依頼書/2026-12-16_crater-shrine-maps.md`(`CRATER_MAP_OFF`)/ 砂漠の墳墓 `2026-12-16_desert-tomb-maps.md`(`DESERT_MAP_OFF`)。⭐ やり方は同じ。同じ 5 回目の難破船 `2026-12-17_sea-wreck-maps.md`(`WRECK_MAP_OFF`)を**先に**実装し、main に入ったあとで始める。
- **今の地底の菌糸洞**: `buildFungalCaveRun` の 2 ノード・`ROOM_PAINTINGS_DEF["fungal-cave"]` の `n0big`/`n1big`(どちらも 24×16)。本件は**部屋の作りだけ**を差し替える。敵の数値・数・報酬・台詞・A2 の文面は変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 依頼者の決定

- 決めてもらう点は無い。敵の置き場所・判定の場所は §5・§6 の案で進める。
- 参考: 地底湖のローパーは、今と同じく「石筍に化けて待ち、近づくか手下を倒すと正体を現す」。手下のグリックも今と同じ 1 体のまま。


## 0-1. 項目の割り方(裏実行 2 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 **✅ 完了 `08f0954`(依頼書+MASK)/ `e073c7a`(焼き)/ `b22bea9`(本体+changelog)/ `1eee659`(§8 (2d-n1minion) 言い直し)**(実測は §13) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4 の表を**そのまま写す**)/ `FUNGAL_MAP_OFF`(`?fungalmap=0`)+ `buildFungalCaveRun` の新しい 2 ノード / A2 の位置(§6)/ 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が表と全行一致・孤立 0・lint error 0・1 周クリア(推奨 Lv8・4 人・autoplay)・`?fungalmap=0` で今の 2 ノード |
| 2 受入 | §8 の言い直し・新しい check・負のコントロール / (6a) 基準の前倒し(§9)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` が予告どおり赤・非退行緑 |

---

## 1. 目的

1. 地底の菌糸洞の戦闘マップを、廃坑ほか 10 か所と同じ縮尺・描き込みにする。
2. 話の流れ「洞の口 → 光る石筍の前 → 中央の岩を北か南で回る → マウンドの待つ東の間 → 地底湖へ下る口」「地底湖の北の林か、湖を渡る岩の道 → 石筍の林に化けたローパー」を、**道中 1 枚 + 奥 1 枚**で見せる。
3. 旧 2 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `7f52f7c` で見た値)

- `buildFungalCaveRun`: n0 光る菌糸の回廊 / n1 鍾乳洞の地底湖(boss)。どちらも `[6,16,21,39]`・start (18,13)。出口 n0→n1 `at:[39,13]`・hint `always:true`(「回廊の奥、岩肌の裂け目から冷たい青緑の光と水の匂いが…」)。
  - n0 slots: grick ×3 / shamblingMound ×1(中ボス・`displaySize:150`)。n1 slots: grick ×1 `[34,14]` + boss `[32,14,"roper"]`(`displaySize:145`)。
- ローパーの擬態: `initFungalReveal` が inactive にし、`tryRevealRoper` が「`GUARDIAN_AWAKEN_RADIUS`(270px ≒ 2.8 タイル)まで近づく」か「手下が全滅」で解く。⇒ **ローパーとグリックの位置関係を今と同じ**(グリックがローパーの 2 タイル東)に保つ。
- A2 の先制 `tryFungalForewarnSurprise` は `currentNodeId === "n1"` を見る = ノード id を変えない。
- `SCENARIOS["fungal-cave"]`: `trapCount:1`・`trapTypeByNode:{n0:"sporeBurst",n1:"slimeSlip"}`・`hiddenChestCount:2`。`NODE_EXTRA_SPAWN_KINDS` も**変えない**。
- A2(key `a2_fungal_cave`・知覚 DC14・無罰)は `nodeEventSpot(2,0)` に出る。新版の spot は §6。
- ほかの行き先が fungal-cave の絵を借りていないことを `p6Node("fungal-cave"` の数で確かめる。
- ⚠ **旧の値を握っている検証**(計画窓の grep): `verify_fungal_cave.js` の **(2d-n1minion)**(グリックが `34,14` と言い切っている = **項目1 で必ず赤になる**)。(2a)(2b) は旧 jpg の 3 指標 = 緑のまま。擬態の動的な check((3c-reveal)(3c-cleared)(3c-minionblock))は、n1 の座標に依るかを実走で確かめる。`smoke_fungal_cave.js` は座標も絵も握っていない。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行(下の表)。phase (0,0)・period (64.000,64.000)・tile 64。⛔ 既存の行は変えない |
| `assets/` | 焼き上がり `room_fungal-cave_a0_map.jpg` / `room_fungal-cave_a1_map.jpg`(旧 2 枚は消さない) |
| `index.html` | `FUNGAL_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["fungal-cave"]` に `a0big`・`a1big` を足す(旧 2 キーはそのまま)/ `buildFungalCaveRun` の頭で `if (!FUNGAL_MAP_OFF) { …新しい 2 ノード… }`、その下は今の 2 ノードのまま / A2 の spot(§6)/ changelog |
| `実装依頼書/fungal-cave-maps/` | §4 の表 2 枚(`approach-v5.mask.txt`・`lake-v3.mask.txt`)を入れる(検証が本番のマスクと突き合わせる正本) |
| `tools/` | §8・§9 |

| `GRIDS` の鍵 | src | out | cells |
|---|---|---|---|
| `"fungal-approach"` | `..\assets\maps\fungal-cave-approach-v5.png` | `"room_fungal-cave_a0_map"` | (33,22) |
| `"fungal-lake-v3"` | `..\assets\maps\fungal-v3-review\fungal-cave-lake-v3.png` | `"room_fungal-cave_a1_map"` | (39,23) |

⛔ **触らない**: 旧 2 ノードの中身・旧 `n0big/n1big` と旧 jpg 2 枚・`buildScenarioRun` の振り分け行・`ENEMY_TYPES` の数値・`SCENARIOS["fungal-cave"]`・`NODE_EXTRA_SPAWN_KINDS`・A2 の文面・`checkDungeonClear`・`tavern.html`・`world.html`・`audio.js`・`js/df-mapdef.js`・ローパーの擬態と先制の関数(`initFungalReveal` / `revealRoper` / `tryRevealRoper` / `tryFungalForewarnSurprise`)。

---

## 4. 地図 — 焼き付けと MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/fungal-cave-approach-v5.png`(2112×1408)/ ⚠ 地底湖だけ置き場所が違う: `assets/maps/fungal-v3-review/fungal-cave-lake-v3.png`(2496×1472)。どちらも `-nogrid` 版あり。⚠ 既にある鍵 `"fungal-cave-lake"`(v1)と取り違えない。 格子は原点 (0,0)・64.000px。
- **焼き**: 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- ⭐⭐ **MASK は下の表が正本。そのまま写す**(作り直さない・ゆるめない)。計画窓が Codex の表を絵に 1 マスずつ重ねて書き直し、4 枚とも目で確かめた(火口の社・霧の館で、つながりの検証は緑なのに壁の上を歩けた不具合の再発防止)。`.` = 歩ける / `#` = 通れない。置き場所: `C:\Users\PC_User\AppData\Local\df-duet\notes\fungal-cave-maps\`。
- 表と絵がどうしても合わない所を見つけたら、**勝手に直さず**マスの位置を報告に書く。

**道中 `a0big`**(33×22・床 317・孤立 0)。中央の岩(列 13〜18・行 9〜11)を北(行 4〜8)か南(行 12〜14)で回る。石筍のかたまり(列 3〜5・行 5〜7)・北の張り出し(列 21〜22・行 4〜7)・南の張り出し(列 23〜24・行 12〜14)は塞ぐ。

```
#################################
#################################
#################################
###...###...######..#############
##......#............###....#####
#..###...............##......####
#..###...............##.......###
...##................##.......###
.................................
..............#####..............
.............######..............
..............#####..............
........................#........
........................#........
#..###...............#.##.....###
#####...#....#############....###
#################################
#################################
#################################
#################################
#################################
#################################
```

**奥 `a1big`**(39×23・床 434・孤立 0)。西の間 → 北の林(行 2〜6)か、2 つの湖の間の岩の道(列 8〜22・行 13〜16)→ 東の間。湖・岩の縁・石筍・キノコの群れは塞ぐ。白いひだの平たいキノコ(列 22〜26・行 12〜14)と苔は歩ける。⚠ 北東の細い窪み(列 31〜37・行 2〜4)と南の袋(列 28〜30・行 20)は、幅が足りないか石筍でふさがるので塞いだままにする。

```
#######################################
#######################################
#########........######.....###########
##.####..........#####.......##########
#..............................########
#............................##########
#..........#####...####.....####....###
#..........############....#........###
##.........############....#..........#
###......##############...............#
........###############...............#
........###############..............##
###......#############...............##
#####.........................#.......#
#..##.................................#
#........................#.........#.##
#........................#..........###
###..#######......######.#.......##.###
###..###################.#.......######
#....##################..#......#######
##.......##############..##############
#####.....############...##############
#######################################
```

- 両方に `node: true`・`sealRing: true`・`tileBounds` = §5 の rect。**どちらにも `outdoor` を付けない**(今と同じ・青緑の情景の光を活かす)。
- **gates**(絵ローカル): `a0big` = `right:[31,10]` / `a1big` = `left:[0,11]`。⚠ 書き方は火口の社の a0big / a1big に合わせ、lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通す。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は火口の社・墳墓と同じ: **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 奥 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「光る菌糸の回廊」(start) | n1「鍾乳洞の地底湖」(boss) |
|---|---|---|
| 絵 | `a0big` | `a1big` |
| 起点 | 西の洞の口 絵ローカル (2,10) → global (22,13)(`start` を明示) | 左ゲート (0,11) → global (17,13)、`NODE_ENTRY_INSET` で (19,13) |
| 敵(絵ローカル → global) | 中央の岩の手前 = grick (11,8)→(31,11)・(12,7)→(32,10)・(11,12)→(31,15) / 東の間 = **shamblingMound (27,10)→(47,13)** | grick (35,10)→(52,12) / **boss roper (33,10)→(50,12)**(石筍の林の手前) |
| 出口 | 地底湖へ下る口 絵ローカル (31,10) → `at:[51,13]`・`dir:"right"`・hint は今の文のまま | `[]` |

- 敵の数と顔ぶれ・ノード名・出口の hint は今と同じ。
- ⭐ 距離の決まり(計画窓の計算で満たしている。実装後に実測する):
  - n0: 起点 → 最初の群れ 9.2 以上(> 交戦 4.17)/ A2 の spot → 最初の群れ 7.0 以上 = A2 が先に開く / グリックの群れ → マウンド 15.3(> 12.5)= 別の戦闘。
  - n1: 入場 → グリック 33.0・ローパー 31.0(≥ 13)/ グリックはローパーの 2 タイル東(今と同じ並び)。
- 敵のタイルは全部 `.`。`p6Node` は rect・`paint`・`density:0`・`start` を全部明示する。
- 奥のボスは入場から約 30 タイルと遠い。火口の社(29 タイル)は autoplay で届いたので駆動の直しは要らない見込みだが、**1 周クリアで必ず確かめる**。届かなければ霜の砦の直し方に合わせる。

---

## 6. イベント

- **A2(揺れる鍾乳石)の spot**: 文面は「林立する石筍の一本だけが青緑の燐光を帯びて」。新しい絵では、その石筍が絵ローカル列 3〜5・行 5〜7 に立っている。spot を**石筍のすぐ下 = `nodeEventSpot(4,-2)`(絵ローカル (4,8))** にする(火口の社の分岐と同じ形で 1 行足す)。起点から行 10 をまっすぐ東へ歩いても、半径 240px(2.5 タイル)に入って開くことを確かめる。`?fungalmap=0` とほかの行き先は従来どおり。
- 罠・宝箱は位置を握っていない(床 `.` からしか湧かない)= 付け替え無し。握っていれば報告に書く。

---

## 7. 撤退スイッチ

- **`?fungalmap=0`** — 今の 2 ノード(24×16 ×2)に戻す。`FUNGAL_MAP_OFF` を `WRECK_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。読む場所は `buildFungalCaveRun` の頭と A2 の spot の 2 か所だけ。旧経路は 1 バイトも書き換えない。 ⚠ 名前の似た別のスイッチが 2 つある: `?fungal=0`(行き先ごと隠す)・`?fungalreveal=0`(擬態を切る)。混同しない。
- ⚠ 宿から入ると URL のスイッチは index.html へ渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — 言い直しと追加

- **言い直し(項目1 と同じ実行で入れる)**: `verify_fungal_cave.js` の **(2d-n1minion)** を、既定 = グリック `52,12`・start (19,13)、`?fungalmap=0` の腕 = 今の `34,14` の両方で縛る。手下 1 体・ボス roper・入場から 13 タイル以上、という意味は変えない。
- 既存の変異のアンカーは行を変えずに残し、原本で 1 か所だけに一致することを確かめる。
- **追加(既定 = 新版・`verify_fungal_cave.js` に足す。お手本 = `verify_crater_shrine.js` の §8)**:
  1. n0 の絵が `a0big`(33×22・`outdoor` 無し)・n1 が `a1big`(39×23・`outdoor` 無し)で、`largeRoomSize()` が両方で非 null。
  2. 本番の blocked が `実装依頼書/fungal-cave-maps/` の表 2 枚と**全行一致**。4 近傍 BFS で起点 → 出口・全敵のタイルに届き、孤立 0。道中は中央の岩の北側を塞いでも南で、南側を塞いでも北で出口に届く。地底湖は北の林を塞いでも岩の道で、岩の道を塞いでも北の林で、ローパーの前に届く。
  3. 敵の内訳が今と同じで、§5 の距離の決まりを満たす。
  4. A2 が最初の戦闘より先に開く。
  5. `?fungalmap=0` で旧 `n0big/n1big`・A2 の spot (2,0) に戻る(両腕の反転で測る)。
  6. 起動時 lint error 0・pageerror 0。
- **負のコントロール**(`--negative`・1 変異ずつ・予告の赤が欠けたら exit 1): `a1big` の北の林と岩の道の両方を塞ぐ → 2 が赤 / `FUNGAL_MAP_OFF` を常に真 → 1・5 が赤 / ローパーのタイルを壁にする → 2 が赤。既存の変異(`startsdormant` ほか)も予告どおり赤のまま。 罠E の自己検査を入れる。
- **強さ**(assert しない): `probe_fungal_balance.js` を N=4 で流し、旧 2 ノードの値と並べて報告する。
- 1 本が 10 分を超えるなら `--part` で分けて流せるようにする。

---

## 9. (6a) の基準と非退行(名指しで前景で流す)

- ⚠ **`verify_lost_cargo.js` の (6a)**(罠の乱数の基準の横断比較)で fungal-cave が正当に drift したら、火口の社と同じ形で**基準を本体コミットへ前倒し**する(`?__base=7` を足す・閾値は緩めない・check は消さない・他の行き先の基準はそのまま)。項目2 で先回りして入れる。
- 流すもの: `verify_fungal_cave` / `smoke_fungal_cave` / `smoke_sea_wreck` / `verify_lost_cargo` / `verify_crater_shrine` / `smoke_desert_tomb` / `smoke_misty_manor` / `verify_frost_hold` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1` / `driver_mapeditor_painting` / `driver_graph_p6` / `driver_cleanup_phase1` / `verify_clear_narration` / `verify_quest_walk`。
- `driver_mapeditor_painting` の golden が変わるなら同期し、理由を報告に書く。
- 全数走査はしない。検証は前景で流す。

---

## 10. 実機/実感の確認(依頼者)

- PC とスマホで菌糸洞を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。
- 道中の中央の岩が「目」に見えて気にならないか。東の端が地底湖へ下る口だと分かるか。
- 地底湖で、ローパーが石筍の林にまぎれて見えるか。

---

## 11. changelog(index.html を触るので必須)

例:「地底の菌糸洞の戦場を、廃坑と同じ大きな 2 枚(光る菌糸の回廊・鍾乳洞の地底湖)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・数・報酬・台詞・A2 の文面・罠と宝箱の表の変更。
- 近海の難破船(別の依頼書)。
- Codex への新しい絵の依頼(2 枚は決定済み)。

---

## 13. 項目1 の実測(✅ 完了 `08f0954`(依頼書+MASK)/ `e073c7a`(焼き)/ `b22bea9`(本体+changelog)/ `1eee659`(§8 言い直し)・2026-12-17・この実行・非対話)

### 13-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`fungal-approach` → `room_fungal-cave_a0_map`(33×22)/ `fungal-lake-v3` → `room_fungal-cave_a1_map`(39×23))を追加し焼いた。旧 2 枚(`room_fungal-cave_n0/n1_map.jpg`)は残した。元 PNG は codex1(`fungal-cave-approach-v5.png` 2112×1408 / `fungal-v3-review/fungal-cave-lake-v3.png` 2496×1472・どちらも 64 の整数倍・**非コミット**)。既存の行は変えていない。`LINT_PAINTING_ASPECTS` は足していない(33×22=3:2・39×23 は在庫)。
- `index.html` に 4 か所: ① `FUNGAL_MAP_OFF`(`?fungalmap=0`)を `WRECK_MAP_OFF` の隣に宣言 / ② `ROOM_PAINTINGS_DEF["fungal-cave"]` に `a0big`(道中 33×22・**outdoor 無し**・gates right 31,10)/ `a1big`(地底湖 39×23・**outdoor 無し**・gates left 0,11)を追加(旧 n0big/n1big 据置)/ ③ `buildFungalCaveRun` の頭で `if (!FUNGAL_MAP_OFF)` の新 2 ノード枝(旧 2 ノードは 1 バイトも変えず下に残す)/ ④ A2(揺れる鍾乳石・知覚 DC14)の spot を `(scenarioId === "fungal-cave" && !FUNGAL_MAP_OFF) ? nodeEventSpot(4,-2) : …`(石筍のすぐ下 = 絵ローカル (4,8))へ 1 行分岐。+ changelog 1 行。
- ⭐ 既定 = 新 2 ノード(**光る菌糸の回廊** start → **鍾乳洞の地底湖** boss)。敵の顔ぶれ据置(n0 = grick 3 + shamblingMound 1 / n1 = grick 1 + roper)。⛔ ローパーの擬態と先制の関数(`initFungalReveal` / `revealRoper` / `tryRevealRoper` / `tryFungalForewarnSurprise`)は不変。ローパー (50,12) と手下グリック (52,12) の 2 タイル東の並びも維持。

### 13-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない。許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%)

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_fungal-cave_a0_map.jpg`(道中・approach-v5) | 2112×1408 (0.64 MB) | 33×22 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |
| `room_fungal-cave_a1_map.jpg`(地底湖・lake-v3) | 2496×1472 (0.85 MB) | 39×23 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |

- 2 枚とも恒等焼き(縦横とも drift 0.00 / 位相 0.75 / score 100%・火口の社・難破船と同じ)。

### 13-2. MASK が表と全行一致 + 純表 BFS(throwaway `tools/_fungal_mask_check.py`・削除済)

- 本番 `index.html` の `a0big.blocked`(22 行 × 33 桁・床 **317**)= `実装依頼書/fungal-cave-maps/approach-v5.mask.txt` と**全行一致**。`a1big.blocked`(23 行 × 39 桁・床 **434**)= `lake-v3.mask.txt` と**全行一致**(RESULT: ALL MATCH)。表をそのまま写し、ゆるめ・作り直しはしていない(§4 の床 317 / 434 と一致)。
- **純粋な MASK 表の 4 近傍 BFS(sealRing 無し)= 孤立 0**(a0big 床 317/到達 317・a1big 床 434/到達 434)。表はそれ自体で完全連結。
- **二本道**: a0big は中央の岩の北帯(行4-8)を塞いでも南で、南帯(行12-14)を塞いでも北で起点 (2,10)→出口 (31,10) に到達。a1big は北の林(行2-6)を塞いでも岩の道で、岩の道(行13-16)を塞いでも北の林で起点 (2,11)→ローパー (33,10) に到達(いずれも実測で True)。

### 13-3. 敵の最終座標・起点/入場からの距離(写像: a0big = 絵ローカル + (20,3) / a1big = 絵ローカル + (17,2))

| ノード | 起点/入場(global) | 敵・ボス(global) | 備考 |
|---|---|---|---|
| n0 光る菌糸の回廊 | (22,13) = 絵ローカル (2,10)(`start` 明示) | 中央の岩の手前 grick (31,11)(32,10)(31,15) / 東の間 shamblingMound (47,13) | 起点→最寄り 9.2 以上 > 交戦 4.17・A2 spot (24,11)→群れ 7.0 以上・群れ↔東の間 15.3 > 12.5 = 別戦闘。全タイル '.' |
| | A2 spot = (24,11) = 絵ローカル (4,8)(`nodeEventSpot(4,-2)` = 石筍のすぐ下) | 出口 = right ゲート (51,13) = 絵ローカル (31,10) | 起点 (22,13) から row13 を東へ 2 タイルで半径 240px に入る(実機 verify 下で A2 発火を確認)|
| n1 鍾乳洞の地底湖 | 入場 (19,13) = 絵ローカル (2,11)(左ゲート + INSET) | 手下 grick (52,12) = 絵ローカル (35,10)・入場から **33.02** / boss roper (50,12) = 絵ローカル (33,10)・入場から **31.0** | 両方 ≥ 13 = 入場即交戦しない。grick はローパーの 2 タイル東(今と同じ並び)。ローパーの体のマス周り 5×5 が全部 '.' |

- `verify_fungal_cave`(素)の (2d-n1minion) が両腕を実測で確認: 既定 `def={grickAt:"52,12", startTx:19, boss:roper, nearestActive:33.02}` / `?fungalmap=0` の腕 `off={grickAt:"34,14", startTx:18, boss:roper, nearest:16.03}`。

### 13-4. 検証(前景・port は 8765 不使用)

- `tools/verify_fungal_cave.js`(素・port 10711)= **43/44 PASS**(言い直した (2d-n1minion) 緑・ANCHOR 12 本緑・擬態の (3c-reveal)/(3c-cleared)/(3c-minionblock) 緑)。唯一の赤 = **(Z) pageerror**(`Cannot read properties of undefined (reading 'style')` @ index.html:21179 = 敵描画の**共有コード**で `enemyEl` が undefined・autoplay の戦闘中に 7 回)。この行は本件で**1 バイトも触っていない**(追加したのは FUNGAL_MAP_OFF・a0big/a1big・build 枝・A2 spot のみ)。→ §13-5 の申し送り。
- `tools/smoke_fungal_cave.js`(port 10732)= **21/21 PASS**(E2 entry=n0/nodes=2・E3 boss roper・E4 A2 perception DC14・擬態/先制/特別行動の関数・**(Z) pageerror 0**)。smoke は短い autoplay なので戦闘の持続前に読み切る = (Z) 緑。
- `?fungalmap=0` の旧 2 ノード反転は (2d-n1minion) の off アーム(document-start 注入)で確認(旧 n1 = grick 34,14 / roper・起点 18,13)。

### 13-5. 項目2 への申し送り(⛔ 今回は本体の関数を直さない = 依頼書 §4/項目4 の方針どおり)

- **(A) (Z) pageerror の原因 ✅ 項目2 で確定・解消**: 真因は **ゲームの不具合ではなく、テスト(`verify_fungal_cave`)が仮の敵を残していたこと**。(3b)(3c) の動的 check が **DOM を持たない仮の敵**(markAmbushOpen / 先制 / 擬態の試験のため `enemies` に push する zako/boss/grick/roper など)を残したまま `dyn` の evaluate を抜ける。その直後の最後の `sleep(1500)` の間に、本体ページの描画ループ(`enemies.forEach`)が `enemyElements[index] = undefined` を引いて index.html:21179(`enemyEl.style.display="none"` の else 枝)で落ちていた。計測で裏取り = `dyn` 自体は 120ms で無傷、エラー 7 本はすべて `dyn` 終了後の最後の待ち(+4256〜4434ms)に発火(≒30ms 間隔 = 1 フレーム 1 本)。**旧(項目1 以前)が緑だったのは、テストが (Z) を読む時刻が本体の交戦描画窓(≒4.2s)より手前だっただけ** = 項目1 の offN1(別ページ + 待ち ≒ 940ms)で総実行時間がその窓へ入り、潜在レースが毎回顕在化した(「旧ゲーム + 旧テスト + 4 秒待ち」でも赤を再現、の内実)。⭐ offN1 の計測は既に仮の敵を push する `dyn` の**前**にあるので位置の移動では直らない。**直し = `dyn` の頭で `const __baseEnemyN = enemies.length;` を控え、`return out;` の直前で `enemies.length = __baseEnemyN;` に切り詰め、仮の敵を一匹も後続の描画窓へ残さない**(タイミング非依存・本体 index.html は 1 バイトも触らない・(Z) は消さず/緩めず素 44/44)。これで `verify_fungal_cave`(素)= **44/44**。1 周クリアが届くか(マウンド撃破・ローパー正体化→撃破→クリア)は §14 で実測。
- **(B) §8 の新 check + 負のコントロール + (6a) 基準前倒し**(`verify_fungal_cave` へ・お手本 = sea-wreck / crater の §8)は項目2。
- **(C) 変異アンカーの一意性**: 既存の MUTATIONS(absorbnone / ropeall / startsdormant / revealstays 等)の `from` はすべて未改修の ENEMY_TYPES / resolveElementDefense / tryRevealRoper / SPEECH_LINES を指し、本件の追加行(a0big/a1big・p6Node スロット・FUNGAL_MAP_OFF)と重ならない = 二重一致なし(ANCHOR 12/12 緑で裏取り)。
- **(D) throwaway**: `tools/_fungal_mask_check.py`(全行一致確認)は使い捨てで**非コミットで削除**した。
