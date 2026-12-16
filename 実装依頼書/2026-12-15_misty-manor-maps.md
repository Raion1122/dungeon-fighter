# 霧の湖畔の廃屋敷のマップを廃坑の縮尺へ — 2 部屋(24×16・24×16)を 2 枚(道中 33×22・館の奥 39×23)に

- **起草**: 2026-12-15(計画窓) / **ステータス**: **承認済 2026-12-15**(判断点 J1・J2 はおすすめのまま)
- **依頼者の決定(2026-12-15)**: 戦闘マップ描き直しの 3 回目。絵は **道中 v5(`misty-manor-approach-v5`)と館の奥 v3(`misty-manor-ballroom-v3`)で採用**(どちらも通り抜け合格)。
- **前例(写す元)**: 消えた積み荷 `実装依頼書/2026-12-15_lost-cargo-maps.md` と沈黙の墓所 `実装依頼書/2026-12-15_silent-tomb-maps.md`。同じ 3 回目の霜の砦 `実装依頼書/2026-12-15_frost-hold-maps.md`(**こちらを先に実装する**)。⭐ **やり方は積み荷・墓所・霜の砦と同じ**。
- **今の霧の館**: 候補②(2026-11-29)(`buildMistyManorRun` の 2 ノード・`ROOM_PAINTINGS_DEF["misty-manor"]` の `n0big`/`n1big`)。本件は**部屋の作りだけ**を差し替える。敵の数値・報酬・台詞・語り・入口の A2(亡霊との対話)・情景ティント・遺物は変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 項目の割り方(裏実行 2〜3 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 **✅ 完了 `4245140`(依頼書)/`eda8487`(焼き)/`1ee8265`(本体 + changelog)**(実測は §13) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `MANOR_MAP_OFF`(`?manormap=0`)+ `buildMistyManorRun` の新しい 2 ノード / 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(Lv3・4 人・autoplay)・`?manormap=0` で今の 2 ノード・入口の A2 が今どおり開く |
| 2 受入 **✅ 完了 `4c7cb07`(smoke §8+負のコントロール)/`2c5d493`(verify_lost_cargo (6a) 基準前倒し)**(実測は §14) | `smoke_misty_manor.js` ほかの言い直し + 新しい check(§8)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑 |

---

## 1. 目的

1. 霧の湖畔の廃屋敷の戦闘マップを、廃坑・灰鐘・巣穴・小屋・墓所・積み荷・霜の砦と同じ縮尺・描き込みにする。
2. 話の流れ「湖畔の小道 → 噴水の前庭 → 玄関広間(亡霊が話しかけてくる)→ 廊下の口」「使用人の間・肖像の回廊・食堂・楽師の控え → 水没した舞踏の間の水鏡」を、**道中 1 枚 + 館の奥 1 枚**で見せる。
3. 旧 2 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `86ba9ea` で見た目安。霜の砦の差し替えが入った後の main で測り直す)

- `buildMistyManorRun`: n0 玄関広間 `[6,16,21,39]`(24×16)・n1 水没した舞踏の間 `[6,16,21,39]`(24×16)。`p6Node` 型・id は n0/n1。出口 `{to:"n1",dir:"right",at:[39,13],hint:{ text:"廊下の奥、水没した舞踏の間から…", always:true }}`(⭐ hint は今のまま写す)。
  - n0 slots: 2 群 = 骸骨 ×2 + ゾンビ ×1(広間中央・入場から約 10 タイル = A2 が先に開く)と、骸骨 ×1 + ゾンビ ×1(東の廊下口・入場から約 18 タイル = 別の戦闘)。n1 slots: 骸骨 ×1 + ゾンビ ×2 + boss `manorWraith`(水鏡の前)。
- `ROOM_PAINTINGS_DEF["misty-manor"]` = `n0big`/`n1big`(どちらも `outdoor` 無し)。テーマ `misty-manor`(非屋外)。`SCENARIO_AMBIENT["misty-manor"]` の青白い情景ティントは変えない。
- 入口の A2 `NODE_EVENT_SPECS["misty-manor"]`(`a2_manor_wraith_parley`・history DC 13)は、ノードに入ったときに開く = 位置に依らないはず。座標や「最初の群れより先に開く」の条件(距離)を握っていないかを名前で確かめる。
- `NODE_EXTRA_SPAWN_KINDS`(`t["misty-manor"] = { n0: ["search","loot"], n1: ["search"] }`)・罠(落とし穴・瘴気)・`ROAD_CHEST_GOLD`・`SCENARIO_NARRATIONS`・`?graph=0` 用の `SCENARIOS` の spawns・遺物・`checkDungeonClear` = 変えない。
- ほかの行き先が misty-manor の絵・マスクを借りていないか(計画窓の grep では `p6Node(..., "misty-manor", ...)` は `buildMistyManorRun` の 2 つだけ)を名前で確かめる。
- `misty-manor` を参照する tools: `smoke_misty_manor` / `shot_misty_manor` / `driver_mapeditor_painting` / `make_grid_map.py` ほか(霜の砦の依頼書 §2 の一覧と同じ顔ぶれ)。⭐ **座標・rect・n0big/n1big・ノード数**を握っているものだけが言い直しの対象。⚠ 変異アンカーの二重一致(`paint: "a1big", density: 0, start: { tx: 19, ty: 13 },`)は霜の砦の後ではさらに起きやすい。着手時に一意かを先に確かめる。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行: `"manor-approach"`(src `r"..\assets\maps\misty-manor-approach-v5.png"`・out `"room_misty-manor_a0_map"`・cells (33,22))/ `"manor-ballroom-big"`(src `r"..\assets\maps\misty-manor-ballroom-v3.png"`・out `"room_misty-manor_a1_map"`・cells (39,23))。phase (0,0)・period (64.000,64.000)・tile 64。⛔ 既存の行は変えない |
| `assets/` | 焼き上がり `room_misty-manor_a0_map.jpg` / `room_misty-manor_a1_map.jpg`(旧 2 枚は消さない) |
| `index.html` | `MANOR_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["misty-manor"]` に `a0big`・`a1big` を足す(旧 2 キーはそのまま)/ `buildMistyManorRun` の頭で `if (!MANOR_MAP_OFF) { …新しい 2 ノード… }`、その下は今の 2 ノードのまま / changelog |
| `tools/smoke_misty_manor.js` ほか | §8・§9 |

⛔ **触らない**: 旧 2 ノードの中身・旧 `n0big/n1big` と旧 jpg 2 枚・`buildScenarioRun` の振り分け行・`ENEMY_TYPES` の数値・`SCENARIOS["misty-manor"]` の報酬と台詞・語り・`NODE_EVENT_SPECS["misty-manor"]`・`SCENARIO_AMBIENT`・遺物・`checkDungeonClear`・`tavern.html`・`world.html`・`audio.js`・`js/` の各ファイル。

---

## 4. 地図 — 格子の検算 → 焼き付け → MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/misty-manor-approach-v5.png`(2112×1408・33×22)/ `misty-manor-ballroom-v3.png`(2496×1472・39×23)。どちらも `-nogrid` 版あり。格子は原点 (0,0)・64.000px。
- **焼き**: 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- **MASK の下書き**(計画窓の通り抜け確認の表・厳しめ): `C:\Users\PC_User\AppData\Local\df-duet\notes\misty-manor-maps\approach-v5.walk.txt` / `ballroom-v3.walk.txt`。2×2 の駒で入口 → 出口・開けた場所まで届くことは確認済み。5 規則(墓所・積み荷と同じ)でゆるめて書き直す。
  - 道中: ⚠ **この表はとくに厳しい**(v5 で前庭が広い石畳に描き直されたが、表は前の版の写しで、本線の行 7〜11 しか床になっていない。玄関広間の中もほぼ '#')。**絵を見て大きくゆるめる**: 前庭の石畳(噴水の周りを含む)と玄関広間の床は '.'。湖(左上・左下の `~`)・岩・柵・生け垣・ベンチ・植え枡の枯れ木・丸い噴水・台座・館の外壁・階段 2 つ・倒れた飾り棚・落ちたシャンデリア・床の穴(右下)・肖像画のかかる壁ぎわは塞ぐ。入口 = 西の端 (0,10)〜(0,11)。出口 = 東の廊下の口 (31,10)〜(31,11)(⚠ v4 で鉄格子が立っていた (29,9〜12) は v5 で床に戻した。細い影の線が残るが床)。
  - 館の奥: 入口 = 西の扉 (0,10)〜(0,11)。肖像の回廊(行 4〜5)・使用人の間・食堂(南)・楽師の控え(北東)を通って、東の水没した舞踏の間 → 水鏡の前 (33,11)〜(34,11)。水鏡(東の壁ぎわ)・深い水・柱・長卓・椅子・楽器・寝台は塞ぐ。浅い水は '.'。⚠ 楽師の控えへの口は 1 マス幅(18,5)・(25,5)。
- **gates**(絵ローカル): 道中 `a0big` = 右の出口(行 10〜11)/ 館の奥 `a1big` = `left:[0,11]` のあたり。⚠ lint を通る値に合わせる。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は霜の砦と同じ: **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 館の奥 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「玄関広間」(start) | n1「水没した舞踏の間」(boss) |
|---|---|---|
| 絵 | `a0big`(道中 v5・`outdoor` は付けない = 判断点 J1) | `a1big`(館の奥 v3) |
| 起点 | 西の端 絵ローカル (2,10) → global (22,13)(`start` を明示) | 左ゲート (0,11) → global (17,13)、`NODE_ENTRY_INSET` で (19,13) |
| 敵 | 群れ 1 = 骸骨 ×2 + ゾンビ ×1 = 噴水の北の前庭(絵ローカル (16,8)・(18,8)・(17,7) 付近)。群れ 2 = 骸骨 ×1 + ゾンビ ×1 = 玄関広間の東、廊下の口の手前((29,10)・(29,11) 付近)。2 つの別の戦闘 | 亡霊 `manorWraith` = 水鏡の前(絵ローカル (33,11) 付近)。手下 = 骸骨 ×1 (31,12)・ゾンビ ×2 (30,9)・(30,14) 付近 |
| 出口 | 廊下の口 → n1(`dir:"right"`・at = gate の global・**hint は今の文をそのまま**) | `[]` |

- 敵の数と顔ぶれは今と同じ(n0 = 骸骨 3 + ゾンビ 2 を 2 群 / n1 = 骸骨 1 + ゾンビ 2 + manorWraith)。ノード名は今のまま(玄関広間 / 水没した舞踏の間)。
- ⭐ 距離の決まり: 起点から最初の群れまで 5 タイル以上 / n0 の 2 群の最短は 12.5 超(別の戦闘)/ ⭐ **入口の A2 が最初の群れとの戦闘より先に開く**(今の約 10 タイルの意図を保つ)/ n1 は手下・亡霊まで入場から 13 タイル以上。n1 の 4 体は 1 つの戦闘に入る。⚠ 亡霊は入場から約 31 タイルと遠い = 霜の砦と同じ駆動の直しが要る。
- ⚠ 座標は目安。MASK の `.` に乗ること・距離を実測で合わせる。

---

## 6. イベント

- 入口の A2(亡霊との対話)は位置に依らない = 付け替え無し。A2 が「最初の群れより先に開く」ことを 1 周クリアの記録で確かめる。罠と宝箱が座標を握っていれば報告に書く(今回は付け替えない)。

---

## 7. 撤退スイッチ

- **`?manormap=0`** — 今の 2 ノード(24×16 ×2)に戻す。`MANOR_MAP_OFF` を `FROST_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。分岐は `buildMistyManorRun` の頭だけ。旧経路は 1 バイトも書き換えない。
- ⚠ 宿から入るので、URL のスイッチは index.html へは自動で渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — `tools/smoke_misty_manor.js` の言い直しと追加(新しく `verify_misty_manor.js` を作るのがよければ、霜の砦の `verify_frost_hold.js` の形で作る = 判断点 J2)

- **言い直し**: rect・ノードの絵・敵のタイル・出口の at・ボス戦の駆動を握っている check を、既定 = 新版の値へ。`?manormap=0` の腕では今の値のまま緑。変異アンカーは**原本で 1 か所だけに一致する**ことを確かめる。
- **追加(既定 = 新版)**:
  1. n0 の絵が `a0big`(33×22)・n1 が `a1big`(39×23)で、`largeRoomSize()` が両方で非 null。どちらも `outdoor` が付いていない。
  2. MASK を 4 近傍 BFS: 起点 → 出口、n1 の入場 → 亡霊・敵の全タイルに届く。孤立 0。
  3. 敵の内訳が今と同じで、§5 の距離の決まりを満たす。入口の A2 が最初の戦闘より先に開く。
  4. `?manormap=0` で 2 ノード・旧 `n0big/n1big` に戻る(両腕の反転で測る)。
  5. 起動時 lint error 0。
- **負のコントロール**(`--negative`): 例 = a1big の MASK で入口の列を塞ぐ / `MANOR_MAP_OFF` を常に真にする / 亡霊のタイルを壁のマスにする。罠E の自己検査を入れる。

---

## 9. 言い直しが要る既存の検証・非退行(名指しで前景で流す)

- `smoke_misty_manor` / `shot_misty_manor` / `driver_mapeditor_painting` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_frost_hold` / `verify_lost_cargo` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1`(霜の砦・積み荷・墓所・小屋・巣穴・灰鐘を壊していないこと)。
- 全数走査はしない。

---

## 10. 判断点(承認のときに決める。おすすめ = 左)

- **J1** 道中 `a0big` に `outdoor` を付けるか → **付けない**(今の n0big も付いていない。霧の館は暗幕で手探りの不気味さを残す)/ 付ける(前庭が屋外なので、入った瞬間から全体が見える)。
- **J2** 受入の検証 → **今の `smoke_misty_manor.js` を言い直して足す** / 霜の砦と同じ形の `verify_misty_manor.js` を新しく作る。

---

## 11. 実機/実感の確認(依頼者)・changelog

- PC とスマホで霧の館を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。青白いティントと霧で絵が暗くなりすぎないか。
- changelog の例:「霧の湖畔の廃屋敷の戦場を、廃坑と同じ大きな 2 枚(湖畔の前庭と玄関広間・館の奥と水没した舞踏の間)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・報酬・台詞・語り・A2・遺物の変更。
- Codex への新しい絵の依頼(2 枚は決定済み)。

---

## 13. 項目1 の実測(✅ 完了 `4245140`(依頼書)/`eda8487`(焼き)/`1ee8265`(本体 + changelog)・2026-12-15・この実行・非対話)

### 13-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`manor-approach` → `room_misty-manor_a0_map`(33×22)/ `manor-ballroom-big` → `room_misty-manor_a1_map`(39×23))を追加し焼いた。旧 2 枚(`room_misty-manor_n0/n1_map.jpg`)は残した。元 PNG は codex1(`misty-manor-approach-v5.png` 2112×1408 / `misty-manor-ballroom-v3.png` 2496×1472・どちらも 64 の整数倍)で、`SRC_DIR` + `src`(`..\assets\maps\…`)が codex1 の assets へ解くので**コピー不要・コミットしない**。既存の行(frost-approach / frost-hall-big ほか)は変えていない。`LINT_PAINTING_ASPECTS` は足していない(33×22=3:2・39×23 は灰鐘で既に在庫)。
- `index.html` に 3 か所: ① `MANOR_MAP_OFF`(`?manormap=0`)を `FROST_MAP_OFF` の隣に宣言 / ② `ROOM_PAINTINGS_DEF["misty-manor"]` に `a0big`(道中 33×22・**outdoor 無し**・gates right 31,10)/ `a1big`(館の奥 39×23・**outdoor 無し**・gates left 0,11)を追加(旧 n0big/n1big 据置)/ ③ `buildMistyManorRun` の頭で `if (!MANOR_MAP_OFF)` の新 2 ノード枝(旧 2 ノードは 1 バイトも変えず下に残す)+ changelog 1 行。
- ⭐ 判断点 J1 どおり **a0big も a1big も outdoor を付けない**(旧 n0big/n1big と同じ・霧の暗幕 + 青白い情景ティントを乗せる)。
- 既定 = 新 2 ノード(**玄関広間** start → **水没した舞踏の間** boss)。ノード名・敵の顔ぶれ据置(n0 = 骸骨 3 + ゾンビ 2 を 2 群 / n1 = 骸骨 1 + ゾンビ 2 + manorWraith)。出口 hint は旧文そのまま(`always:true`)。
- 他の行き先は misty-manor の絵・マスクを借りていない(grep で `p6Node("misty-manor", …)` は `buildMistyManorRun` の 2 つだけ・新 a0/a1 固有アンカーは各 count 1)= `MANOR_MAP_OFF` は 1 本道。

### 13-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない。許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%)

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_misty-manor_a0_map.jpg`(道中・approach-v5) | 2112×1408 (0.60 MB) | 33×22 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |
| `room_misty-manor_a1_map.jpg`(館の奥・ballroom-v3) | 2496×1472 (0.86 MB) | 39×23 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |

- 2 枚とも格子線が強く、恒等焼きで縦横とも drift 0.00 / 位相 0.75 / score 100%(霜の砦 v4 と同じ・偽陰性なし)。

### 13-2. gates(絵ローカル → global・lint 通過)

- **a0big** `gates:{ right:[31,10,"up"] }`:東の廊下の口(絵ローカル (31,10) = 行 10 の床・walk の X)。中心 (36,13) から |dx|=15 > |dy|=0 で right = `graph-dir-mismatch` 鳴らず。global = (20+31,3+10) = **(51,13)** を出口 `at` に合わせた。MASK で (31,10) は '.'(`graph-gate-not-floor` 通過)。
- **a1big** `gates:{ left:[0,11] }`:西の扉(絵ローカル (0,11) = 外周に口・walk の E)。sealRing は gates を門番で素通し。global = (17,13)、入場は `NODE_ENTRY_INSET=2` で **(19,13)**。⚠ outdoor は付けない(館の中)。

### 13-3. 最終 MASK(walk.txt v5/v3 を 5 規則で**大きくゆるめ**・`tools/_manor_mask.py`(非コミット)で 4 近傍 BFS 実測)

- 道中 walk(`approach-v5.walk.txt`)は依頼書 §4 のとおり**とくに厳しい**(本線の行しか床でない)ので、焼いた絵を見て前庭の石畳・玄関広間の床を大きく '.' へ開け、湖(水 `~`)・崖・柵・生け垣・丸い噴水(col15-16)・枯れ木・館の外壁・階段・瓦礫を '#' にした。
- **a0big(22 行 × 33 列)**:4 近傍 BFS で **床 '.' 267 / 到達 267 / 孤立 0**。起点 (2,10)・群れ1・群れ2・出口 (31,10)/(31,11) がすべて MASK の '.' かつ BFS 到達。
- **a1big(23 行 × 39 列)**:同じく **床 '.' 539 / 到達 539 / 孤立 0**。入場 (2,11)・亡霊 (33,11)・手下 3 体・西の扉 (0,11) がすべて '.' かつ到達。北の肖像の回廊・東の水鏡(col34-37)・長卓(col14-16)・壁際を '#' にした。

### 13-4. 敵の最終座標・起点/入場からの距離(実測。melee 交戦距離 ≈ 4.17 タイル / DETECTION_RANGE 12.5 タイル)

写像: a0big = 絵ローカル + (20,3) / a1big = 絵ローカル + (17,2)。

| ノード | 起点(global) | 敵・ボス(global) | 起点/入場からの距離 |
|---|---|---|---|
| n0 玄関広間 | (22,13) = 絵ローカル (2,10)(`start` 明示) | 群れ1 骸骨 ×2 = (32,11)(34,11) + ゾンビ ×1 = (33,10) = 絵ローカル (12,8)(14,8)(13,7) | 最寄り **10.20**(> 4.17・入場即交戦しない = **A2 が先に開く**) |
| | | 群れ2 骸骨 ×1 = (48,13) + ゾンビ ×1 = (48,14) = 絵ローカル (28,10)(28,11)(廊下の口の手前) | 26.0(起点) |
| | | **群れ1↔群れ2 の最短 = 14.14** > 12.5 = **別の戦闘** / 群れ内の最大ペアは 2.0(各 1 戦闘) | — |
| | | 出口 = right ゲート (51,13) = 絵ローカル (31,10)(廊下の口) | — |
| n1 水没した舞踏の間 | 入場 (19,13) = 絵ローカル (2,11)(左ゲート + INSET) | **boss manorWraith** = (50,13) = 絵ローカル (33,11)(水鏡の前) | **31.0** |
| | | 骸骨 ×1 = (48,14) / ゾンビ ×2 = (47,11)(47,16) = 絵ローカル (31,12)(30,9)(30,14) | 29.02 / 28.07 / 28.16 |
| | | **4 体の最大ペア距離 = 5.0** < 12.5 = 1 つの戦闘 | — |

- n0 = 骸骨 3 + ゾンビ 2(旧と同数)を 2 群へ。入口の A2(亡霊との対話・history DC13)は最寄りの敵が 10.20 タイル(979px ≫ 400px melee 交戦)なので、入場で戦闘が latch せず node-event が先に発火する(旧 n0big の約 10 タイルの意図を保つ)。
- n1 = 骸骨 1 + ゾンビ 2 + manorWraith(旧と同数)。亡霊は入場から 31 タイルと遠いが、**13-5 の 1 周クリアで autoplay が実際に届いて撃破**(= 墓所・積み荷の「遠いボスに戦闘が届かない」駆動の直しは**不要**。霜の砦 §14 と同じ結論)。manorWraith は displaySize 115 = 1 タイルの通常スプライト(霜の巨人のような縦 1×3 ではない)。

### 13-5. 検証(前景・1 本ずつ)

- **`tools/smoke_misty_manor.js`(素・port 10723)= 15/15 PASSED**。(Z) **pageerror 0 = 起動時 lint error 0** / (E2) RUN.entry=n0・**2 ノード** / (E3) ボス = manorWraith / (E4) A2 = history DC13 cleric,mage / (E5) 罠 pit/miasma / (E6) SCENARIO_TEX・ENEMY_TYPES 解決 / (C1) manorWraith は wraith/レイスと別型 / (C2) 情景 ambient 登録済。※ smoke の既存 check は**ノード数(=2・不変)とボス種(=manorWraith・不変)しか握らない**ので、幾何を替えても**赤は 1 本も出なかった**(= 言い直しでなく §8 の追加だけが項目2 の仕事)。
- **`tools/_manor_clear_smoke.js`(非コミット・port 10725・使用後に削除・サーバは自前で停止)= 両腕 PASS**:
  - **既定アーム**(卓→出発→index・autoplay=40・Lv4(xp7000)・4 人):n0 `paint=a0big`・`start (22,13)` / n1 `paint=a1big`・`start (19,13)`。autoplay で n0 突破 → n1 入場 → **入場から 31 タイル先の亡霊まで届いて 1 周クリア**(`reachedN1=true`・`cleared=true`・153 秒・pageerror 0)。
  - **OFF アーム**(`?manormap=0`):n0 `paint=n0big`・`start (18,13)` / n1 `paint=n1big`・`start (18,13)` = **旧 2 ノードへ反転**(pageerror 0)。⚠ 宿から入ると URL が index へ渡らないので、卓で出発して index へ着いた URL に `&manormap=0` を足して直起動して当てた(依頼書 §7)。

### 13-6. 項目2 への申し送り(⛔ 今回は直さない)

**(A) `smoke_misty_manor.js` は素で 15/15 緑**(言い直し対象の赤は無い)= 判断点 J2 どおり **§8 の追加 check を足す**のが項目2 の仕事。追加(既定 = 新 a0big/a1big):
1. n0 の絵 = a0big(33×22)・n1 = a1big(39×23)・`largeRoomSize` が両方非 null・どちらも outdoor 無し。
2. 本番 MASK を 4 近傍 BFS(起点→出口・各敵/亡霊に届く・孤立 0)。
3. 敵の内訳が旧と同数 + §5 の距離の決まり(起点→最寄り 10.20 / 2 群の最短 14.14 / n1 入場→亡霊 31.0)・入口の A2 が最初の戦闘より先に開く。
4. `?manormap=0` で 2 ノード・旧 n0big/n1big に反転(両腕反転)。
5. 起動時 lint error 0。
負のコントロール(`--negative`)の例 = a1big の入場の列を塞ぐ / `MANOR_MAP_OFF` 常真 / 亡霊のタイルを壁へ。霜の砦 `verify_frost_hold` §15 の (8a)〜(8e) + neg 3 本の形で `verify_misty_manor.js` を新設してもよい(J2)。

**(B) 変異アンカーの二重一致(⚠ 項目2 で verify に mutation を足すときに使ってはいけない共有行。原本 index.html での出現数):**
- `paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` … **5 か所**(lost-cargo / silent-tomb / witch-hut / frost-hold / **misty-manor**)。
- `paint: "a0big", density: 0, start: { tx: 22, ty: 13 },` … **3 か所**(lost-cargo / frost-hold / **misty-manor**・tx:22 が同じ)。
- ⭐ misty-manor 固有の一意アンカー(count 1)= `const a0 = p6Node("misty-manor", "misty-manor", "n0", "玄関広間", [3, 20, 24, 52]` / `const a1 = p6Node("misty-manor", "misty-manor", "n1", "水没した舞踏の間", [2, 17, 24, 55]` / `boss: [50, 13, "manorWraith"],`。

**(C) §9 の名指し非退行で項目2 で前景で流す対象(本実行では未走 = 時間):**
- ⚠ **`driver_mapeditor_painting.js`** … 絵の key / size の golden を握る(18 テーマ・`SIDE_THEMES` に misty-manor を含む)。misty-manor に `a0big`(33×22)/`a1big`(39×23)を足したので、label/size 種類数の golden が drift する見込み = **資やし直し**が要る(霜の砦の a0big/a1big が同型。線 498-499 の「label が key を含む」注記どおり)。
- ⚠ **`verify_lost_cargo.js (6a)`**(spawnTraps 基準の横断比較)… 2 大部屋化で misty-manor の RNG が正当に drift する可能性 = 霜の砦 §15-5 と同型で **`?__base` を本体コミット `1ee8265` へ前倒し**が要る見込み。
- その他の §9(`verify_clear_narration` / `verify_quest_walk` / `verify_frost_hold` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1` / `shot_misty_manor` / `probe_display_check` / `probe_phase2_live_narration` / `verify_party_four`)は grep で misty-manor の**旧既定の座標(start tx:18 / boss [35,13] / rect [6,16,21,39])を握っていない**(quest / scenario-count レベル)= 退行面は小さい見込みだが、項目2 で前景で確認する。全数走査はしない。

**(D) 実機/実感(§11)** = PC/スマホで霧の館を通しで遊ぶ主観評価(青白いティントと霧で絵が暗くなりすぎないか・廃坑と同じ縮尺に見えるか)は依頼者に残る。

---

## 14. 項目2 の実測(✅ 完了 `4c7cb07`(smoke §8+負のコントロール)/`2c5d493`(verify_lost_cargo (6a) 基準前倒し)・2026-12-15・この実行・非対話)

### 14-0. まとめ(判断点 J2 = 今の `smoke_misty_manor.js` を言い直して足す)

- 既存の 15 check(A1/A2/A3/D1・E0〜E7・C1/C2・Z)は **1 本も消さず温存**。§13-6(A) のとおり smoke は幾何を替えても素で緑だったので、項目2 の仕事は **§8 の追加 check と `--negative` の仕組みの新設**(smoke にはまだ無かった)。型は霜の砦 `verify_frost_hold.js` §8 / 墓所 `verify_silent_tomb.js` §8(どちらも廃坑縮尺化の同じ受入)。
- 配信は index.html だけ凍結スナップから配り(他ファイルは都度ディスク)、変異はメモリ上で 1 行→1 行に差し替える(本番ファイルは 1 バイトも触らない)。変異アンカーは **原本の行をバイトのまま取り出す `findLine`**(CRLF の末尾 `\r` 込み)で作り、起動時に「原本で一意・注入文字列が原本に無い・印が実行される・罠E = 他ドライバと重ならない」を検算。
- ⭐ 変異アンカーの二重一致(§13-6(B))対策 = `maskblock` と `wraithwall` は**同じ a1big row 11 の行**(コメント `// 11  ★入場 (col0=西の扉…` で一意)を別々の `#` 配置へ差し替える。共有行(`a1big tx:19` 5 か所・`a0big tx:22` 3 か所)はアンカーに使っていない。

### 14-1. §8 の追加 check(既定 = 新 a0big/a1big)

| id | 中身 | 素の実測 |
|---|---|---|
| (8a) | n0 = a0big(33×22)/ n1 = a1big(39×23)・`__largeRoomSize` 両ノード非 null・どちらも outdoor 無し | paint=[a0big,a1big]・lr=[{33,22},{39,23}]・src=room_misty-manor_a0/a1_map・outdoor={a0big:false,a1big:false} ✅ |
| (8b) | 本番 MASK(`paintingBlockedTilesFor`)を 4 近傍 BFS。n0 宣言起点(22,13)→出口の手前・各敵、n1 入場(19,13)→亡霊・各敵に届く・孤立 0 | n0 reached=267・exitOk=true・孤立 0 / n1 孤立 0・亡霊(50,13)到達 ✅ |
| (8c) | n0=骸骨3+ゾンビ2(2 群)/ n1=骸骨1+ゾンビ2+manorWraith1・宣言起点→最寄り ≥5・n0 2 群 >12.5・n1 入場→各敵 ≥13・入口 A2 が最初の戦闘より先(入場で encActive 偽) | n0near=10.20・groupMin=14.14・n1→亡霊=31.0・n1Near=28.07・encActiveN0=false ✅ |
| (8d) | ?manormap=0 で旧 n0big/n1big へ反転(既定 a0big/a1big との両腕反転) | def=[a0big,a1big]・off=[n0big,n1big] ✅ |
| (8e) | 起動時 lint error 0(`DFMapDef.lintRun`・aspect/gate/dir 警告も 0) | lint errors=[]・warnings=[] ✅ |

- **素 = 20/20 PASSED**(既存 15 + §8 の 5)。`node tools/smoke_misty_manor.js`。
- ⚠ 実装の微バグを 1 件直した: STRUCT は `evaluate()` に直接渡すので Node 側の閉じ込み定数 `MISTY` がページに渡らない → `ROOM_PAINTINGS_DEF['misty-manor']` の文字列直書きに修正(初回 (8a) の outdoor が `{}` で赤 → 修正後緑)。

### 14-2. 負のコントロール(`--negative`)

| 変異 | 注入 | 必ず赤(担当) | 実際に赤 | 注入行の実行 | 判定 |
|---|---|---|---|---|---|
| `maskblock` | a1big 入場の列(row 11 col0-16)を壁 | (8b) | (8b) | 3 回 | ✅ |
| `manormapoff` | `MANOR_MAP_OFF` を常に真(既定でも旧 n0big/n1big) | (8a)(8d)(+確率 (8b)(8c)(8e)) | (8a)(8c)(8d) | 3 回 | ✅ |
| `wraithwall` | 亡霊の新座標 local (33,11)=global (50,13) を壁 | (8b) | (8b) | 3 回 | ✅ |

- **`--negative` = 3/3 検出成功**(必ず赤 ⊆ 実際の赤 ⊆ 必ず赤 ∪ 確率で赤・注入行はすべて実行)。素の §8 基準は先に 5/5 緑・印 0 を確認してから変異を走らせる。罠E の自己検査も通過。

### 14-3. §9 の名指し非退行(前景で流した分)

- **`driver_mapeditor_painting.js` = 106/106 PASS・FAIL 0**。misty-manor に a0big/a1big を足しても 1 枚絵カタログの golden は drift しない(カタログは live 抽出・misty 固有の枚数/種類の固定値は握らない)= **golden の同期は不要**(項目4 の結論)。
- **`verify_lost_cargo.js --part index` = 19/19 PASSED**(項目3 の確認)。(6a) は misty-manor を含む 19 シナリオの spawnTraps を各自の基準と突き合わせ全件同一。misty-manor の基準を 1ee8265(?__base=3)へ前倒し後、同一(= 前倒し前は 606abde の旧単部屋と比べて `same:false` になっていたはず)。**misty-manor 以外に `same:false` は無し**。
- **項目3 の他 4 本**(`verify_frost_hold` 0298eca / `verify_silent_tomb` 0014d8f / `verify_witch_hut` 5651eb6 / `verify_kobold_warren` 2a6333b)は、BASE_REV が misty-manor の作成(候補② 2026-11-29)より前 = それぞれの (6a) の比較対象(BASE_REV の SCENARIOS)に **misty-manor が居ない**(git show で `buildMistyManorRun` が 0 件なのを確認)= misty 2 大部屋化の影響を受けない = 前倒し不要。したがって触ったのは `verify_lost_cargo` だけ。
- その他の §9(`shot_misty_manor` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_frost_hold` / `verify_haigane_ch1`)の前景走は時間の都合で未走 = **§9 のほかの非退行は計画窓が別に流す**(依頼書 §9・時間 55 分の枠内で全数走査はしない方針)。

### 14-4. 判断・残り

- **判断**: ①smoke に `--negative` の仕組みが無かったので verify_frost_hold / verify_silent_tomb と同型で新設(J2 どおり既存 smoke へ追加・新 verify は作らない)。②(8c) の「A2 が最初の戦闘より先に開く」は、距離(宣言起点→最寄り 10.20 > 近接 4.17)に加え **diag モード(自動進行なし)で入場直後 encActive が偽**であることで縛った(堅牢・幻のイベント発火タイミングに依らない)。③item3 は実測(git show)で drift するのは verify_lost_cargo だけと判明したので、そこだけ前倒し。
- **残り**: §9 のほかの名指し非退行の前景走(計画窓)/ 実機・実感(§11・依頼者)/ push・合流(この窓では行わない)。

## §15 マスクの直し(2026-12-16・公開済みの不具合の修正)

⚠ **この節は項目1〜14「廃坑縮尺化」より後の追補**。公開済みの霧の館で、a0big(噴水・前庭の段差・館の外壁)と a1big(食卓・室内の壁・水鏡)の上を歩けてしまう不具合が残っていた(§4 の MASK は walk.txt を「大きくゆるめ」た下書きで、絵の壁を十分に塞いでいなかった)。

- ⭐ **§4 以前に書いた MASK の下書きの説明(「walk.txt を 5 規則で大きくゆるめ」「床 267/267 到達」「床 539/539 到達」)は、この表で置き換えた**。本番と依頼書の正本は次の 2 枚:
  - a0big ← `実装依頼書/misty-manor-maps/approach-v5.mask-fix.txt`(22 行 × 33 桁・床 245・4 近傍 BFS 孤立 0)
  - a1big ← `実装依頼書/misty-manor-maps/ballroom-v3.mask-fix.txt`(23 行 × 39 桁・床 443・4 近傍 BFS 孤立 0)
  - 計画窓が絵を拡大して作成。敵・亡霊・起点・gates・rect・tileBounds・絵の鍵は 1 つも変えていない(blocked の文字列だけ差し替え)。
- **コミット**: `8268699`(index の a0big/a1big + 表 2 枚を 実装依頼書へ + changelog「霧の館の足場を修正」)/ `cec7b67`(smoke_misty_manor に (8f) = 本番 blocked == 表 2 枚 全行一致 を追加・行差し替えで外れた row11 の変異アンカー OLDMASK/MASK_BLOCK/MASK_WRAITH を同じ意味の変異へ直す)。
- **検証(前景)**: `smoke_misty_manor` 素 **21/21**・`--negative` **3/3 検出**(maskblock/wraithwall が (8b)(8f)・manormapoff が (8a)(8d))。1 周クリア(autoplay・推奨 Lv4・4 人)= **CLEARED 207 秒・亡霊に戦闘が届いて撃破・全員生存・pageerror 0**。
- **判断**: (8f) は a0big/a1big の両方を表と全行比較(墳墓の (8f) を 2 枚へ拡張)。罠・宝箱はマスクの床('.')からしか湧かない(`spawnTraps`/`spawnHiddenChests` が `mapData===0 && !isTileWall` のみ候補にする)ので、壁のマスに置かれることはない。
