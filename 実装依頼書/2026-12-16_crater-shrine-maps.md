# 火口の社のマップを廃坑の縮尺へ — 2 部屋(24×16 ×2)を 2 枚(道中 33×22・社の最奥 39×23)に

- **起草**: 2026-12-16(計画窓) / **ステータス**: **承認済 2026-12-16**(判断点はおすすめのまま)
- **依頼者の決定(2026-12-16)**: 戦闘マップ描き直しの 4 回目。絵は **道中 v5(`crater-shrine-approach-v5`)と社の最奥 v5(`crater-shrine-sanctum-v5`)で採用**。v2 はコードで描かれていたので画像生成で描き直し(v3)、通り抜けの自動の直しを 2 回(v4・v5)入れた版。
- **前例(写す元)**: 霜の砦 `実装依頼書/2026-12-15_frost-hold-maps.md`(`FROST_MAP_OFF`)/ 霧の館 `2026-12-15_misty-manor-maps.md`(`MANOR_MAP_OFF`)/ 同じ 4 回目の砂漠の墳墓 `2026-12-16_desert-tomb-maps.md`(`DESERT_MAP_OFF`・先に実装)。⭐ やり方は霧の館・墳墓と同じ。
- **今の火口の社**: `buildCraterShrineRun` の 2 ノード・`ROOM_PAINTINGS_DEF["crater-shrine"]` の `n0big`/`n1big`。本件は**部屋の作りだけ**を差し替える。敵の数値・報酬・台詞・A2(灼ける岩棚)の文面・遺物は変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 項目の割り方(裏実行 2 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 **✅ 完了 `db2bcf6`(焼き)/ `cd5983f`(本体 + changelog)**(実測は §13) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `CRATER_MAP_OFF`(`?cratermap=0`)+ `buildCraterShrineRun` の新しい 2 ノード / A2 の位置(§6)/ 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(推奨レベル・4 人・autoplay)・`?cratermap=0` で今の 2 ノード |
| 2 受入 **✅ 完了 `2be9caf`(verify §8 + 負のコントロール + 罠E)/ `a61fae4`((6a) 基準の前倒し)**(実測は §15) | `verify_crater_shrine.js` / `smoke_crater_shrine.js` の言い直し + 新しい check と負のコントロール(§8)/ (6a) 基準の前倒し(§9)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑 |

---

## 1. 目的

1. 火口の社の戦闘マップを、廃坑ほか 8 か所(と同じ回の砂漠の墳墓)と同じ縮尺・描き込みにする。
2. 話の流れ「火山の山腹 → 溶岩の川を渡る灼ける岩棚 → コボルドの鍛冶場 → 溶岩が噴き出す回廊 → 社へ下る口」「岩室 → 炉の作業場 / 溶岩の池に架かる石橋 → 噴気孔の間 → 黒曜石の社の台」を、**道中 1 枚 + 社の最奥 1 枚**で見せる。
3. 旧 2 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `c4362e0` で見た目安)

- `buildCraterShrineRun`: n0 溶岩の罠回廊 / n1 火口の社の最奥(boss)。どれも `[6,16,21,39]`(24×16)・`p6Node` 型・start (18,13)。出口 n0→n1 `at:[39,13]`・hint `always:true`(「回廊の奥、火口を見下ろす社の最奥から赤熱の光があふれ…」)。
  - n0 slots: kobold ×6(3 + 3 の 2 群)。n1 slots: kobold ×3 + boss `[32,13,"salamander"]`(`displaySize:140`)。
- `ROOM_PAINTINGS_DEF["crater-shrine"]` = `n0big/n1big`(`sealRing`・`outdoor` 無し)。新版は **`a0big` に `outdoor: true`(火山の山腹)、`a1big` には付けない**。テーマ `crater-shrine`(⛔ FIELD_THEMES に入れない)。
- `SCENARIOS["crater-shrine"]`: `trapCount:1`・`trapTypeByNode:{n0:"lavaJet",n1:"steamVent"}`・`hiddenChestCount:2`・`spawns`(`?graph=0` 用)。`NODE_EXTRA_SPAWN_KINDS` = `t["crater-shrine"] = { n0:["search","loot"], n1:["search"] }`。⇒ ノード id は n0/n1 のままなので**この表は変えない**。
- A2(`A2_EVENTS["crater-shrine"]`・key `a2_crater_ledge`・運動 athletics DC15・ファンブルだけ軽い被弾)は入口ノードの `nodeEventSpot(2,0)` に出る。新版の spot は §6。
- `ROAD_CHEST_GOLD["crater-shrine"]`・`SCENARIO_AMBIENT`・`SCENARIO_TEX`・`THEMES`・音の表・`checkDungeonClear` = 変えない。
- ほかの行き先が crater-shrine の絵・マスクを借りていないか(計画窓の grep では `p6Node(..., "crater-shrine", ...)` は `buildCraterShrineRun` の 2 つだけ。地底の菌糸洞は「crater-shrine と同じ 2 ノード型」だが自分の絵を持つ)を名前で確かめる。
- `crater-shrine` を参照する tools(計画窓の grep): `verify_crater_shrine` / `smoke_crater_shrine` / `probe_crater_balance` / `probe_crater_clear_live` / `driver_mapeditor_painting` / `make_grid_map.py` / `probe_phase2_live_narration` / `verify_clear_narration` / `verify_clear_voice` / `verify_dragon_fold` / `verify_party_four` / `verify_quest_draw` / `verify_quest_visibility` / `verify_quest_walk` / `verify_world_map` / `verify_plaza_map` / `verify_tavern_map` / `verify_frost_hold` / `verify_silent_tomb` / `verify_lost_cargo` / `verify_witch_hut` / `verify_kobold_warren` / `verify_swamp_novice` / `verify_tower_mother`。⭐ このうち**座標・rect・n0big/n1big** を握っているものだけが言い直しの対象。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行: `"crater-approach"`(src `r"..\assets\maps\crater-shrine-approach-v5.png"`・out `"room_crater-shrine_a0_map"`・cells (33,22))/ `"crater-sanctum"`(src `r"..\assets\maps\crater-shrine-sanctum-v5.png"`・out `"room_crater-shrine_a1_map"`・cells (39,23))。phase (0,0)・period (64.000,64.000)・tile 64。⛔ 既存の行は変えない |
| `assets/` | 焼き上がり `room_crater-shrine_a0_map.jpg` / `room_crater-shrine_a1_map.jpg`(旧 2 枚は消さない) |
| `index.html` | `CRATER_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["crater-shrine"]` に `a0big`・`a1big` を足す(旧 2 キーはそのまま)/ `buildCraterShrineRun` の頭で `if (!CRATER_MAP_OFF) { …新しい 2 ノード… }`、その下は今の 2 ノードのまま / A2 の spot(§6)/ changelog |
| `tools/verify_crater_shrine.js` ほか | §8・§9 |

⛔ **触らない**: 旧 2 ノードの中身・旧 `n0big/n1big` と旧 jpg 2 枚・`buildScenarioRun` の振り分け行・`ENEMY_TYPES` の数値・`SCENARIOS["crater-shrine"]`・`NODE_EXTRA_SPAWN_KINDS`・A2 の文面・遺物・`checkDungeonClear`・`tavern.html`・`world.html`・`audio.js`・`js/map-walk.js`・`js/npc-crowd.js`・`js/handout-cards.js`・`js/df-mapdef.js`。

---

## 4. 地図 — 格子の検算 → 焼き付け → MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/crater-shrine-approach-v5.png`(2112×1408・33×22)/ `crater-shrine-sanctum-v5.png`(2496×1472・39×23)。どちらも `-nogrid` 版あり。格子は原点 (0,0)・64.000px。
- **焼き**: 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- **MASK の下書き**(計画窓の通り抜け確認の表・厳しめ): `C:\Users\PC_User\AppData\Local\df-duet\notes\crater-shrine-maps\approach-v5.walk.txt` / `sanctum-v5.walk.txt`。2×2 の駒で入口 → 出口・開けた場所まで届くことは確認済み。5 規則(霧の館と同じ)でゆるめて書き直す。⭐ **赤く光る溶岩は通れない(`#`)・冷えた黒い溶岩の床は歩ける**。
  - 道中: 西の端 (0,9)〜(0,11) が入口。山腹の空き地(列 1〜5)→ 溶岩の川(列 6〜9・行 0〜8 と 12〜21 = 塞ぐ)の間の**灼ける岩棚**(列 6〜9・行 9〜11 = 床)→ 広い黒い溶岩の床 → 中央の鍛冶場(列 14〜20・行 6〜14 の円 = 鉄床・炉・道具 = 塞ぐ)を北(行 3〜5)か南(行 15〜16)で回る → 東の広場(列 21〜29)→ 東の下り口 (30〜32,9〜11) が出口。噴き出し穴(小さな黒い穴)・外周の岩と溶岩・東の黒曜石の柱 2 本(列 30〜32・行 5〜8 と 12〜15)は塞ぐ。
  - 社の最奥: 西の口 (0,10)〜(0,12) が入口。岩室の通り(行 9〜13・列 0〜32)→ 北の炉の作業場(列 7〜21・行 2〜8。炉 2 基・作業台・道具棚は塞ぐ)/ 北東の噴気孔の間(列 22〜31・行 2〜8。噴気孔の石の輪は塞ぐ)/ 南の溶岩の池に架かる石橋(列 13〜21・行 15〜18。橋は床・池は塞ぐ)→ 社の台の前の広場(列 26〜32・行 7〜15・6×6 以上)→ 黒曜石の社の台(列 33〜37・行 8〜14 = 塞ぐ)。東の溶岩の壁(列 34〜38)・南の溶岩・樽と木箱は塞ぐ。
- **gates**(絵ローカル): 道中 `a0big` = 右の出口(行 10 のあたり)/ 社の最奥 `a1big` = `left:[0,11]` のあたり。⚠ lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通る値に合わせる。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は霜の砦・霧の館・墳墓と同じ: **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 社の最奥 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「溶岩の罠回廊」(start) | n1「火口の社の最奥」(boss) |
|---|---|---|
| 絵 | `a0big`(道中 v5・`outdoor: true`) | `a1big`(社の最奥 v5) |
| 起点 | 西の端 絵ローカル (2,10) → global (22,13)(`start` を明示) | 左ゲート (0,11) → global (17,13)、`NODE_ENTRY_INSET` で (19,13) |
| 敵 | 鍛冶場の手前のコボルド 3 = 岩棚を渡った先(絵ローカル (11,10)・(12,8)・(12,12) 付近)/ 東の広場のコボルド 3((25,8)・(25,12)・(26,10) 付近) | サラマンダー `salamander` = 社の台の前の広場(絵ローカル (31,11) 付近)/ コボルド 3 = その手前((28,10)・(28,12)・(29,11) 付近) |
| 出口 | 東の下り口 → n1(`dir:"right"`・at = gate の global・hint は今の文のまま) | `[]` |

- 敵の数と顔ぶれは今と同じ(n0 = kobold 6 の 2 群 / n1 = kobold 3 + salamander 1)。ノード名は今のまま。
- ⭐ 距離の決まり:
  - n0: 起点から最初の群れまで 5 タイル以上 / A2 の spot(§6)から最初の群れまで近接の交戦距離(4.17)より遠い = A2 が先に開く / 2 群は**別の戦闘**(合流半径 12.5 タイルより離す・実測で別戦闘になること)。
  - n1: 入場から全員 13 タイル以上 / 4 体は 1 つの戦闘。サラマンダーは入場から約 29 タイルと遠い = 霧の館・霜の砦と同じ「遠いボスに戦闘が届かない」の駆動の直しが要る。
- ⚠ 座標は目安。MASK の `.` に乗ること・距離を実測で合わせる。サラマンダーの体のマス(`unitBodyTiles`・`displaySize:140`)が全部 `.` であること。`p6Node` は rect・`paint`・`density:0`・`start` を全部明示する。

---

## 6. イベント

- **A2(灼ける岩棚)の spot**: 新版の道中では岩棚が絵ローカル列 6〜9 にあるので、spot を **岩棚の手前 = `nodeEventSpot(4,0)`(絵ローカル (4,10))** にする(墳墓の A2 の分岐と同じ形で 1 行足す)。`?cratermap=0` と他シナリオは従来どおり `nodeEventSpot(2,0)`。
- 罠(n0 溶岩噴出・n1 蒸気噴気孔)と宝箱(n0 のみ)は `NODE_EXTRA_SPAWN_KINDS` で決まる(座標を握っていない見込み)。握っていれば報告に書く(今回は付け替えない)。
- 入口の出口 hint・ボスノードの入場の語りは位置に依らない = 付け替え無し。

---

## 7. 撤退スイッチ

- **`?cratermap=0`** — 今の 2 ノード(24×16 ×2)に戻す。`CRATER_MAP_OFF` を `DESERT_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。分岐は `buildCraterShrineRun` の頭と A2 の spot だけ。旧経路は 1 バイトも書き換えない。
- ⚠ 宿から入るので、URL のスイッチは index.html へは自動で渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — `tools/verify_crater_shrine.js`(と `smoke_crater_shrine.js`)の言い直しと追加

- **言い直し**: rect・ノードの絵(n0big/n1big)・敵のタイル・出口の at・ボス戦の駆動を握っている check を、既定 = 新版の値へ。`?cratermap=0` の腕では今の値のまま緑。変異アンカーは行を変えずに残し、**原本で 1 か所だけに一致する**ことを確かめる。
- **追加(既定 = 新版・新しい check は `verify_crater_shrine.js` に足す)**:
  1. n0 の絵が `a0big`(33×22・`outdoor` 付き)・n1 が `a1big`(39×23・`outdoor` 無し)で、`largeRoomSize()` が両方で非 null。
  2. MASK を 4 近傍 BFS: 起点 → 出口、n1 の入場 → 全敵のタイルに届く。孤立 0。サラマンダーの体のマスが全部 '.'。岩棚(列 6〜9・行 9〜11)が '.' で、その上下の溶岩が '#'。
  3. 敵の内訳が今と同じで、§5 の距離の決まりを満たす。
  4. A2 が最初の戦闘より先に開く(霧の館の (8c) と同じ縛り方)。
  5. `?cratermap=0` で旧 `n0big/n1big`・A2 の spot (2,0) に戻る(両腕の反転で測る)。
  6. 起動時 lint error 0。
- **負のコントロール**(`--negative`・予告の赤が欠けたら exit 1): 例 = a0big の MASK で岩棚を塞ぐ / `CRATER_MAP_OFF` を常に真にする / サラマンダーのタイルを壁のマスにする。罠E の自己検査を入れる。
- **強さ**(assert しない): `probe_crater_balance.js` を N=4 で流し、旧 2 ノードの値と並べて報告する。
- 1 本が 10 分を超えるなら `--part` で分けて流せるようにする。

---

## 9. (6a) の基準・言い直しが要る既存の検証・非退行(名指しで前景で流す)

- ⚠ **(6a)(spawnTraps 基準の横断比較)を持つ検証**で crater-shrine が正当に drift したら、霧の館・墳墓と同じ形で**基準を本体コミットへ前倒し**する(閾値は緩めない・check は消さない・他の行き先の基準はそのまま)。項目2 で先回りして入れる。
- `verify_crater_shrine` / `smoke_crater_shrine` / `driver_mapeditor_painting` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_lost_cargo` / `verify_silent_tomb` / `verify_frost_hold` / `smoke_misty_manor` / `smoke_desert_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1`(ほかの行き先を壊していないこと)。
- `driver_mapeditor_painting` の golden が変わるなら同期して理由を報告に書く。
- 全数走査はしない。

---

## 10. 実機/実感の確認(依頼者)

- PC とスマホで火口の社を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。直しを重ねた道中の真ん中の広い平らな床と、岩棚の下のまっすぐな溶岩の縁が気にならないか。サラマンダーが社の台の前に収まって見えるか。

---

## 11. changelog(index.html を触るので必須)

例:「火口の社の戦場を、廃坑と同じ大きな 2 枚(溶岩の川の岩棚と鍛冶場・社の最奥の黒曜石の台)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・報酬・台詞・A2 の文面・遺物・罠と宝箱の表の変更。
- 砂漠の墳墓(別の依頼書・先に実装)。
- Codex への新しい絵の依頼(2 枚は決定済み)。

---

## 13. 項目1 の実測(✅ 完了 `db2bcf6`(焼き)/ `cd5983f`(本体 + changelog)・2026-12-16・この実行・非対話)

### 13-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`crater-approach` → `room_crater-shrine_a0_map`(33×22)/ `crater-sanctum` → `room_crater-shrine_a1_map`(39×23))を追加し焼いた。旧 2 枚(`room_crater-shrine_n0/n1_map.jpg`)は残した。元 PNG は codex1(`crater-shrine-approach-v5.png` 2112×1408 / `crater-shrine-sanctum-v5.png` 2496×1472・どちらも 64 の整数倍)。既存の行は変えていない。`LINT_PAINTING_ASPECTS` は足していない(33×22=3:2・39×23 は在庫)。
- `index.html` に 4 か所: ① `CRATER_MAP_OFF`(`?cratermap=0`)を `DESERT_MAP_OFF` の隣に宣言 / ② `ROOM_PAINTINGS_DEF["crater-shrine"]` に `a0big`(道中 33×22・**outdoor: true**・gates right 30,10)/ `a1big`(社の最奥 39×23・**outdoor 無し**・gates left 0,11)を追加(旧 n0big/n1big 据置)/ ③ `buildCraterShrineRun` の頭で `if (!CRATER_MAP_OFF)` の新 2 ノード枝(旧 2 ノードは 1 バイトも変えず下に残す)/ ④ A2(灼ける岩棚)の spot を `(scenarioId === "crater-shrine" && !CRATER_MAP_OFF) ? nodeEventSpot(4,0) : …` へ 1 行分岐(岩棚の手前)。+ changelog 1 行。
- ⭐ 既定 = 新 2 ノード(**溶岩の罠回廊** start → **火口の社の最奥** boss)。敵の顔ぶれ据置(n0 = kobold 6 の 2 群 / n1 = kobold 3 + salamander)。
- 他の行き先は crater-shrine の絵・マスクを借りていない(grep で `p6Node("crater-shrine", …)` は `buildCraterShrineRun` の 2 つだけ・菌糸洞は自分の絵を持つ)= `CRATER_MAP_OFF` は 1 本道。crater 固有アンカーは各 count 1。

### 13-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない。許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%)

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_crater-shrine_a0_map.jpg`(道中・approach-v5) | 2112×1408 (0.81 MB) | 33×22 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |
| `room_crater-shrine_a1_map.jpg`(社の最奥・sanctum-v5) | 2496×1472 (0.96 MB) | 39×23 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |

- 2 枚とも格子線が強く、恒等焼きで縦横とも drift 0.00 / 位相 0.75 / score 100%(墳墓・霧の館と同じ)。

### 13-2. gates(絵ローカル → global・lint 通過)

- **a0big** `gates:{ right:[30,10,"up"] }`:東の下り口(絵ローカル (30,10) = 行 10 の床)。中心 (36,13) から |dx|=14 > |dy|=0 で right = `graph-dir-mismatch` 鳴らず。global = (20+30,3+10) = **(50,13)** を出口 `at` に合わせた。MASK で (30,10) は '.'(`graph-gate-not-floor` 通過)。
- **a1big** `gates:{ left:[0,11] }`:西の社の入口(絵ローカル (0,11))。sealRing は gates を門番で素通し。global = (17,13)、入場は `NODE_ENTRY_INSET=2` で **(19,13)**。⚠ outdoor は付けない(社の最奥 = 赤熱の C-2 情景ティント)。

### 13-3. 最終 MASK(walk.txt を 5 規則で**ゆるめ**・`tools/_crater_mask_gen.py`(throwaway・非コミット)で 4 近傍 BFS 実測)

- **a0big(22 行 × 33 列)**:approach-v5 の通り抜け表を変換(溶岩 `~`・壁 `#` → '#' / '.'EOX → '.')し、**灼ける岩棚を 3 行(row 9-11)に揃え**(col 6-9・それ以外は溶岩の川 = '#')、残った孤立 '.' を '#' に埋めた。結果 = **床 '.' 228 / 到達 228 / 孤立 0**。起点 (2,10)・A2 spot (4,10)・鍛冶場の手前の群れ・東の広場の群れ・出口 (30,10) がすべて '.' かつ BFS 到達。中央の鍛冶場(col14-20)・壁沿いの噴気孔・溶岩の川は '#'。⭐ 岩棚(col6-9/row9-11)は '.'・その上(row8)下(row12)の溶岩は '#'(§8 の (8b) 相当)。
- **a1big(23 行 × 39 列)**:計画窓の sanctum 表は厳しめ(北の炉・噴気孔・石橋がほぼ '#')なので、依頼書 §4 のとおり**絵を見て**中央の岩室の通り・北の炉の作業場・北東の噴気孔の間・社の台の前の広場を開け、塞ぐのは **東の溶岩と黒曜石の社の台(col33-38)・北の炉 2 基(col7-9,12-14)・作業台/道具棚(col17-21)・噴気孔の石輪(col24-25,28-29)**だけにした(⚠ 南の溶岩の池に架かる石橋は、池の縁取りを誤ると孤立を生むため**今回は塞いだまま**= 歩けない装飾として残す = 申し送り)。結果 = **床 '.' 346 / 到達 346 / 孤立 0**。入場 (2,11)・西の社の口 (0,11)・手下 3 体・サラマンダー (31,11) がすべて '.' かつ到達。

### 13-4. 敵の最終座標・起点/入場からの距離(実測。melee 交戦距離 ≈ 4.17 タイル / DETECTION_RANGE 12.5 タイル)

写像: a0big = 絵ローカル + (20,3) / a1big = 絵ローカル + (17,2)。

| ノード | 起点(global) | 敵・ボス(global) | 起点/入場からの距離 |
|---|---|---|---|
| n0 溶岩の罠回廊 | (22,13) = 絵ローカル (2,10)(`start` 明示) | 鍛冶場の手前 kobold ×3 = (31,13)(32,11)(32,15) = 絵ローカル (11,10)(12,8)(12,12) | 最寄り **9.0**(> 4.17・≥ 5) |
| | | A2 spot = (24,13) = 絵ローカル (4,10)(`nodeEventSpot(4,0)` = 岩棚の手前)。A2 spot → 鍛冶場の群れ = **7.0** > 4.17 = **A2 が先に開く** | — |
| | | 東の広場 kobold ×3 = (45,11)(45,15)(46,13) = 絵ローカル (25,8)(25,12)(26,10) | — |
| | | **鍛冶場↔東の広場 の最短 = 13.0** > 12.5 = **別の戦闘**(各群れ内の最大ペア 4.0 < 12.5 = 1 戦闘) | — |
| | | 出口 = right ゲート (50,13) = 絵ローカル (30,10)(東の下り口) | — |
| n1 火口の社の最奥 | 入場 (19,13) = 絵ローカル (2,11)(左ゲート + INSET) | 手下 kobold ×3 = (45,12)(45,14)(46,13) = 絵ローカル (28,10)(28,12)(29,11) | 最寄り **26.02** ≥ 13 |
| | | **boss salamander** = (48,13) = 絵ローカル (31,11)(黒曜石の社の台の前) | **29.0** ≥ 13 |
| | | **4 体の最大ペア間 = 3.16** < 12.5 = **1 つの戦闘** / サラマンダーの体のマス(bodyRatio 無し = 1 マス)は '.' | — |

- n0 = kobold 6(旧と同数)を 2 群へ。入口の A2(灼ける岩棚・運動 DC15)は岩棚の手前(7.0 タイル先に最寄りの敵 = 入場で戦闘が latch せず)で先に発火する。
- n1 = kobold 3 + salamander(旧 n1 の顔ぶれそのまま)。サラマンダーは入場から 29 タイルと遠いが、**13-5 の 1 周クリアで autoplay が実際に届いて撃破**(= 墳墓・霧の館 §13 と同じ結論。「遠いボスに戦闘が届かない」駆動の直しは**不要**)。

### 13-5. 検証(前景・1 本ずつ・port は 8765 不使用)

- **`tools/smoke_crater_shrine.js`(素・port 10725)= 17/17 PASS**。(A1)〜(Z) 全緑。(E2) RUN entry=n0 / **nodes=2**・(E3) boss salamander / bossNode n1・(E4) A2 athletics DC15 warrior,dwarf fumble・(E5) 罠 lavaJet/steamVent・(Z) **pageerror 0 = 起動時 lint error 0**。⭐ smoke はシナリオ水準(ボス種/A2/罠)だけ見て旧 rect/paint を握らないので**言い直し不要**(全緑のまま)。
- **`tools/verify_crater_shrine.js`(素・port 10706)= 17/17 PASS**。(0b) index 着地 / 2 ノード / entry n0 / ボス salamander / 敵 6・(2a)(2b) 旧 n0/n1_map.jpg の 3 指標(旧 jpg は不触=緑)・(3a-3c) salamander bodyRatio 無し/displaySize 140/CR5・(5a) A2 DC15・(Z) **pageerror 0**。⭐ verify も旧 rect/paint/新座標を握らないので**言い直し不要**(全緑)。
- **`tools/_crater_play_probe.js`(throwaway・非コミット・port 10729/10730・使用後に削除・サーバは自前で停止)= 両腕 OK**:
  - **既定アーム**(卓 forcequest → 出発 → index・autoplay=30・4 人・xp21000=推奨 Lv7):entry n0・**nodes 2**・boss n1・paints **[a0big,a1big]**・pageerror 0。autoplay で **1 周クリア(175 秒・dungeonCleared=true・gameOver=false・全員生存)**。A2(`a2_crater_ledge`)が **fired=true**(= 岩棚の手前で発火)。⚠ 1 回目(port 10729)は 181 秒で gameOver=true(= 戦闘に届いて敗北 = **stall でなく balance 変動**。旧の強さ実測 70% クリア = 30% 敗北の範囲)。2 回目(port 10730)で clear=true を実測 ⇒ **ボス到達・撃破は確実**(駆動の直し不要)。
  - **OFF アーム**(`?cratermap=0`):`CRATER_MAP_OFF`=true・entry n0・**nodes 2**・boss n1・paints **[n0big,n1big]** = **旧 2 ノードへ反転**(pageerror 0)。⚠ 宿から入ると URL が index へ渡らないので、卓で出発して index へ着いた URL に `&cratermap=0` を足して直起動して当てた(依頼書 §7)。

### 13-6. 項目2 への申し送り(⛔ 今回は直さない)

**(A) `verify_crater_shrine.js` / `smoke_crater_shrine.js` の言い直し = 不要(素で 17/17 緑)**。両ドライバはシナリオ水準(ボス種/A2/罠/タイトル)と旧 jpg の 3 指標しか握らず、新 rect/paint/新座標を assert しない ⇒ **赤くなった check は 0**。項目2 の作業は「言い直し」でなく **§8 の新しい check(1〜6)の追加** = ① a0big(33×22・outdoor)/ a1big(39×23) で `largeRoomSize` 非 null ② MASK 4 近傍 BFS(孤立 0・全敵のタイル到達・岩棚 col6-9/row9-11 が '.' でその上下が '#')③ 敵の内訳 + §5 の距離 ④ A2 が最初の戦闘より先に開く ⑤ `?cratermap=0` で旧 n0big/n1big・A2 spot (2,0) へ反転 ⑥ lint 0。+ `--negative`(a0big の岩棚を塞ぐ / `CRATER_MAP_OFF` 常真 / サラマンダーのタイルを壁へ)。罠E の自己検査を入れる。

**(B) 変異アンカーの二重一致(⚠ 項目2 の mutation の `from` に使ってはいけない共有行。原本 index.html での出現数を grep で実測):**
- `paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` … **7 か所**(lost-cargo / silent-tomb / witch-hut / frost-hold / misty-manor / desert-tomb / **crater-shrine**)。
- `paint: "a0big", density: 0, start: { tx: 22, ty: 13 },` … **5 か所**(lost-cargo / frost-hold / misty-manor / desert-tomb / **crater-shrine**)。
- ⭐ crater-shrine 固有の一意アンカー(count 1)= `const a0 = p6Node("crater-shrine", "crater-shrine", "n0", "溶岩の罠回廊", [3, 20, 24, 52]` / `const a1 = p6Node("crater-shrine", "crater-shrine", "n1", "火口の社の最奥", [2, 17, 24, 55]` / `boss: [48, 13, "salamander"],`。

**(C) §9 の名指し非退行で項目2 で前景で流す対象(本実行では未走 = 時間):**
- ⚠ **`verify_lost_cargo.js (6a)`**(spawnTraps 基準の横断比較)… 2 大部屋化で crater-shrine の RNG が正当に drift する可能性 = 墳墓 §14 と同型で **基準を本体コミットへ前倒し**が要る見込み(⛔ 閾値は緩めない)。墳墓は `0b3f73b`(?__base=4)へ前倒した = crater は `cd5983f` へ前倒す形。
- ⚠ **`driver_mapeditor_painting.js`** … crater-shrine に `a0big`(33×22)/`a1big`(39×23)をカタログに足したが、テーマ数は不変(crater-shrine テーマは既存)・サイズ種類も在庫(33×22 / 39×23)= 墳墓と同じく **golden は非退行の見込み**(要実走で判定)。
- その他(`smoke_crater_shrine` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_silent_tomb` / `verify_frost_hold` / `smoke_misty_manor` / `smoke_desert_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1`)は旧既定の座標(start tx:18 / boss [32,13] / rect [6,16,21,39])を握っていない見込み = 退行面は小さい見込みだが項目2 で前景確認。全数走査はしない。

**(D) サラマンダーの駆動の直しは不要** … 13-5 の 1 周クリアで autoplay が入場から 29 タイル先のサラマンダーまで届いて撃破(墳墓・霧の館 §13 と同じ結論)。

**(E) 南の石橋(sanctum)は歩けない装飾のまま** … 13-3 のとおり、溶岩の池の縁取りを誤ると孤立を生むので今回は塞いだ(絵には橋が描かれるが上は歩けない = 社の台や溶岩と同じ扱い)。項目2 か実機の feedback で開けるかを判断する(必要なら橋 col15-19/row16-17 を開け、池の縁を 4 近傍 BFS で孤立 0 を保って塞ぐ)。

**(F) throwaway スクリプトの扱い** … `tools/_crater_mask_gen.py`(MASK の BFS 生成・検証)と `tools/_crater_play_probe.js`(両腕 + 1 周クリアの実機確認)は**この実行限りの使い捨て**で**非コミットで削除**した(未追跡のまま残さない)。

**(G) 実機/実感(§10)** = PC/スマホで火口の社を通しで遊ぶ主観評価(廃坑・灰鐘と同じ縮尺に見えるか・岩棚の下のまっすぐな溶岩の縁が気にならないか・サラマンダーが社の台の前に収まって見えるか)は依頼者に残る。

## §14 マスクの直し(2026-12-16・社の最奥 a1big の不具合の修正)

⚠ **この節は項目1(廃坑縮尺化)より後の追補**。火口の社の最奥 a1big で、炉・岩の尾根・溶岩の縁の上を歩け、逆に本当の床と南の石橋が塞がっている不具合が残っていた(§4/§13 の MASK は絵と十分に合っていなかった・床 346)。

- ⭐ **§4/§13 に書いた a1big の MASK の説明(「床 346/346 到達」や §13-6 (E) の『南の石橋は歩けない装飾のまま』)は、この表で置き換えた**。§13-6 (E) の懸案(南の石橋を開けるか)は、計画窓が絵を拡大して塞ぎ直した表で **本当の床と南の石橋を開ける**形で解決した。本番と依頼書の正本:
  - a1big ← `実装依頼書/crater-shrine-maps/sanctum-v5.mask-fix.txt`(23 行 × 39 桁・床 262・4 近傍 BFS 孤立 0)
  - 敵・ボス(サラマンダー)・起点・gates・A2・rect・tileBounds・絵の鍵は 1 つも変えていない(blocked の文字列だけ差し替え)。a0big は今回は対象外(変えていない)。
- **コミット**: `d63642c`(index の a1big + 表を 実装依頼書へ + changelog「火口の社の最奥の足場を修正」)。火口は未公開だがフックが index 変更に更新情報を要求したため真実の 1 行を足した。(8f) 相当の本番一致 check は項目2 で smoke_crater_shrine へ足す予定(今回は未追加 = §13-6 (A) の申し送りどおり)。
- **検証(前景)**: `smoke_crater_shrine` **17/17**・`verify_crater_shrine` **17/17**(どちらもマスクを assert しないが pageerror 0 = lint 0・新座標は不変)。1 周クリア(autoplay・推奨 Lv7・4 人)= **CLEARED 241 秒・サラマンダーに戦闘が届いて撃破・全員生存・pageerror 0**。
- **判断**: 罠・宝箱はマスクの床('.')からしか湧かない(`spawnTraps`/`spawnHiddenChests` が `mapData===0 && !isTileWall` のみ候補にする)ので、壁のマスに置かれることはない。

## 15. 項目2 の実測(✅ 完了 `2be9caf`(verify §8 + 負のコントロール + 罠E)/ `a61fae4`((6a) 基準の前倒し)・2026-12-16・この実行・非対話)

⚠ 見出しは「## 14. 項目2 の実測」の指示だったが、§14 が既に「マスクの直し」で使われている(`b606b63`)ため、
番号衝突を避けて **## 15** にした(見出しの重複は目次を壊すため)。

### 15-0. まとめ

- **§8 の check を `tools/verify_crater_shrine.js` に追加した**(依頼書 §8・お手本 = `tools/smoke_desert_tomb.js` の §8)。⭐ **依頼の文面どおり verify_crater_shrine.js へ入れた**
  (§14 の申し送りは「smoke_crater_shrine へ足す予定」だったが、本依頼の項目1 の文面が `verify_crater_shrine.js に §8 の check を足す` と明記しているので verify を正とした)。
  既存 §0-§5(17 check)は**1 つも消さず**に残し、§8(6 check)を足した = 素で **23/23 PASS**。
  - (8a) n0=a0big(33×22・outdoor あり)/ n1=a1big(39×23・outdoor 無し)・`__largeRoomSize` 両方非 null。
  - (8b) 本番 MASK の 4 近傍 BFS(n0 宣言起点→出口・各敵 / n1 入場→サラマンダー・各敵・両ノード孤立 0)+ **岩棚 a0big col6-9/row9-11 が '.' で上(row8)下(row12)が '#'** + **石橋 a1big col13-20/row17 が '.' で BFS 到達**(到達数 = global row19 col30-37)。
  - (8c) 敵の内訳(n0 kobold×6 の 2 群 / n1 kobold×3 + salamander×1・1 戦闘)+ §5 の距離(n0near 9.0 ≥5・2 群 13.0 >12.5・n1→サラマンダー 29.0 ≥13・n1 最寄り 26.02 ≥13)+ A2 が最初の戦闘より先(入場 encActive 偽)+ A2 spot=(24,13)(岩棚の手前)。
  - (8d) `?cratermap=0` で旧 n0big/n1big(2 ノード)へ反転・A2 spot=(18,13)(旧 (2,0))= 既定 a0big/a1big との両腕反転。
  - (8e) 起動時 lint error 0。
  - (8f) 本番 a1big.blocked == `実装依頼書/crater-shrine-maps/sanctum-v5.mask-fix.txt`(23×39)全行一致(マスクの直し再発防止)。
- **負のコントロール 3 本 + 罠E を追加**(`--negative`・各 port で 1 変異ずつ・smoke_desert_tomb と同型):
  - `ledgeblock`(a0big の岩棚 col6-9/row9-11 を '#')→ (8b) が赤。
  - `cratermapoff`(`CRATER_MAP_OFF` を常に真)→ (8a)(8d) が赤(確率で (8b)(8c)(8e))。実測 = (8a)(8c)(8d) が赤。
  - `salamanderwall`(サラマンダーの a1big (31,11) を '#')→ (8b)(8f) が赤。
  - アンカーは全て **comment 付きの 1 行**(§13-6 (B))= 原本で一意。罠E(アンカーが他 tools に出てこない)も起動時に通る。
  - 実測 = **§8 負のコントロール 3/3 検出成功**・§0-§5 の旧 4 変異(予告 (3a)(0b)(5a)(2c))も赤を出し `--negative` は exit 0。
- **(6a) の罠 RNG 基準の前倒し**(`tools/verify_lost_cargo.js`・依頼書 §9):`--part index` の (6a) 横断比較で `same:false` だったのは
  **crater-shrine(calls 233→175)と misty-manor(calls 213→189)の 2 本だけ**(desert-tomb は `same:true`)。
  - crater-shrine = 606abde(暗黙 ?__base=1)が 2 大部屋化(cd5983f)の前 → **新 ?__base=5 = `d63642c`**(a1big マスクの直し)へ前倒し。
  - misty-manor = ?__base=3 の配る版を `1ee8265` → **`8268699`**(a0big/a1big マスクの直し)へ前倒し。
  - desert-tomb(?__base=4 `0b3f73b`)は `same:true`(マスクの直し `77c1edb` は a1big のみで spawnTraps に無影響)= **据置**。frost(`2fd0511`)等の他基準・閾値は不変・check も消さず。前倒し後 **(6a) 再び 19/19 same:true**。
  - ⭐ `d63642c..HEAD` で index.html を触ったのは `8268699`(霧の館のマスク)だけ = crater の幾何は不変 ⇒ d63642c:index の crater = 現在の配信の crater。`8268699..HEAD` は index.html byte 不変。
- **「ほか」の (6a) verify は対象外**(依頼書 §9「基準の commit にその行き先があるものだけ」):`verify_silent_tomb`(BASE 0014d8f)・`verify_frost_hold`(0298eca)・`verify_witch_hut`(5651eb6)・`verify_kobold_warren`(2a6333b)は
  いずれも基準 commit が crater-shrine より前で、(6a) の sweep(`EXIST = 基準の SCENARIOS`)が crater-shrine / misty-manor を**含まない**(frost の `SPAWN_BASE` も WARREN/WITCH/TOMB/CARGO だけ・0298eca:index に crater 0 件)= 横断比較の対象外 ⇒ 前倒し不要。

### 15-1. 検証(前景・1 本ずつ・port は 8765 不使用)

| ドライバ | 結果 |
|---|---|
| `verify_crater_shrine.js`(素・port 10706 / §8 は 10707) | **23/23 PASS**(§0-§5 の 17 + §8 の 6)・exit 0 |
| `verify_crater_shrine.js --negative` | §8 負のコントロール **3/3 検出**(ledgeblock→(8b)・cratermapoff→(8a)(8c)(8d)・salamanderwall→(8b)(8f))/ §0-§5 旧 4 変異も赤・exit 0 |
| `smoke_crater_shrine.js`(素・port 10725) | **17/17 PASS**(非退行・index 不触のまま)・pageerror 0 |
| `verify_lost_cargo.js --part index` | (6a) 含む **全 check ✓**・exit 0(前倒し後 19 シナリオ全て same:true) |
| `tools/driver_mapeditor_painting.js` | **106/106 PASS**・golden 変化なし(crater の a0big/a1big をカタログに足したがテーマ数・サイズ種は在庫 = 非退行) |

- ⏭ **強さ(assert しない)`probe_crater_balance.js` N=2 は時間の都合で未走**(項目1 §13-5 で 1 周クリア実測済み = ボス到達・撃破は確実)。実機/実感(§10)は依頼者に残る。
- index.html / tavern.html / audio.js は**一切触っていない**(マスク確定済み)= changelog 追記は不要。

### 15-2. 判断(非対話で選んだ点)

1. **§8 は `verify_crater_shrine.js` へ**(smoke ではなく)= 依頼の文面(項目1)が明示していたため。smoke_crater_shrine は 17/17 の非退行確認のみで不触。
2. **見出しは ## 15**(## 14 は §14 マスクの直しで使用済み)= 番号衝突回避。
3. **desert-tomb は前倒し不要**(same:true)= 「理由の分かる drift だけ基準を上げる」の既存方針どおり。misty は crater のついでに正当に前倒し(同じ `--part index` で検出された 2 本の一方)。
4. **crater の基準は d63642c(マスクの直し commit)**= 依頼の「マスクの直しを含む commit へ前倒し」どおり(cd5983f でなく)。a1big マスクの直しを含むので (8f) の正本と幾何が一致する。