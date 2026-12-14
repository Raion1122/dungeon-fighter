# 沈黙の墓所のマップを廃坑の縮尺へ — 2 部屋(24×16・24×16)を 2 枚(道中 33×22・玄室 39×23)に

- **起草**: 2026-12-15(計画窓) / **ステータス**: **承認済 2026-12-15**
- **依頼者の決定(2026-12-15)**: 戦闘マップ描き直しの 2 回目。絵は **道中 v3(`tomb-approach-v3`)と玄室 v3(`tomb-crypt-v3`)で採用**。「1 回目と同じように、ゲームへの差し替えを 1 か所ずつ進めてください」。
- **前例(写す元)**: 霧の中の魔女の小屋 `実装依頼書/2026-12-14_witch-hut-maps.md`(`HAG_MAP_OFF`・`a0big/a1big`)と、その前のコボルドの巣穴 `実装依頼書/2026-12-14_kobold-warren-maps.md`。⭐ **やり方は小屋と同じ**。迷ったら小屋の実装を読んで同じ形にする。
- **今の墓所**: 依頼書 #105(`buildSilentTombRun` の 2 ノード・`ROOM_PAINTINGS_DEF["silent-tomb"]` の `n0big`/`n1big`)。本件は**部屋の作りだけ**を差し替える。敵の数値・報酬・台詞・語り・遺物は変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 項目の割り方(裏実行 2 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 **✅ 完了 `5599df0`(依頼書)/`9103965`(焼き)/`4574425`(本体 + changelog)**(実測は §13) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `TOMB_MAP_OFF`(`?tombmap=0`)+ `buildSilentTombRun` の新しい 2 ノード / 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(Lv3・4 人・autoplay)・`?tombmap=0` で今の 2 ノード・塔が今のまま |
| 2 受入 **✅ 完了 `6f6ba7c`→`6d6dfb9`→`8842a2d`→`27c8376`→`547f63f`→`5de1769`→`3b19577`→`5066f64`→`dcaa625`(2d 仕上げ)**(実測は §14〜§16) | `verify_silent_tomb.js` ほかの言い直し + 新しい check(§8)/ 名指しの既存の検証(§9) | 素 PASS(index 21/21・world 10/10)・`--negative` 3/3 予告どおり赤・非退行緑 |

---

## 1. 目的

1. 沈黙の墓所の戦闘マップを、廃坑・灰鐘・巣穴・小屋と同じ縮尺・描き込みにする。
2. 話の流れ「渡し守の舟 → 小島の舟着き場 → 墓地 → 両開きの門 → 中庭の下り階段 → 控えの間 → 回廊と脇の墓室 → 石棺の間」を、**道中 1 枚 + 玄室 1 枚**で見せる。
3. 旧 2 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `996b9a4` で見た目安)

- `buildSilentTombRun`: n0 墓所の前室 `[6,16,21,39]`(24×16)・n1 魔法使いの玄室 `[6,16,21,39]`(24×16)。`p6Node` 型・id は n0/n1。出口 `{to:"n1",dir:"right",at:[39,13],hint:null}`。
  - n0 slots: skeleton ×3(控えの間)+ tombArmor ×2(石段の前)。n1 slots: tombArmor ×1 + tombGargoyle ×2 + boss `mummy`。
  - ⚠⚠⚠ 敵の鍵は**墓所専用**(`tombArmor` / `tombGargoyle`)のまま。⛔ `animatedArmor` / `gargoyle` を置かない(砦の守護者の仕掛けが起きる・#105 §2-12)。
- `ROOM_PAINTINGS_DEF["silent-tomb"]` = `n0big`/`n1big`(どちらも `outdoor` 無し = 霧。新版も**付けない**)。テーマ `silent-tomb`(非屋外・⛔ FIELD_THEMES に入れない)。
- ⚠⚠⚠ **崩れた魔術師の塔(`buildArcaneTowerRun`)が `themeId = "silent-tomb"` で `n0big`/`n1big` を借りている**。新版は `a0big`/`a1big` を**足すだけ**で、旧 `n0big`/`n1big`・旧 jpg 2 枚・`buildArcaneTowerRun` は 1 バイトも変えない。`TOMB_MAP_OFF` は塔に効かせない(塔は今のまま)。
- `NODE_EXTRA_SPAWN_KINDS`(`t["silent-tomb"] = { n0: ["search","loot"], n1: ["search"] }`)・`ROAD_CHEST_GOLD`・`SCENARIO_NARRATIONS`・`?graph=0` 用の `SCENARIOS` の spawns・遺物 `relic-silent-tomb`・`checkDungeonClear` = 変えない。
- `silent-tomb` を参照する tools(計画窓の grep): `verify_silent_tomb` / `driver_mapeditor_painting` / `verify_swamp_novice` / `verify_clear_narration` / `verify_clear_voice` / `probe_phase2_live_narration` / `verify_quest_walk` / `verify_quest_draw` / `verify_quest_visibility` / `verify_witch_hut` / `make_grid_map.py`。⭐ このうち**座標・rect・n0big/n1big・ノード数**を握っているものだけが言い直しの対象。実装窓は grep で特定して報告に書く。
- A2 の入口イベント・`registerNodeEvent` で silent-tomb の座標を握るものが無いことを名前で確かめる(計画窓の grep では無し)。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行: `"tomb-approach"`(src `r"..\assets\maps\tomb-approach-v3.png"`・out `"room_silent-tomb_a0_map"`・cells (33,22))/ `"tomb-crypt-big"`(src `r"..\assets\maps\tomb-crypt-v3.png"`・out `"room_silent-tomb_a1_map"`・cells (39,23))。phase (0,0)・period (64.000,64.000)・tile 64。小屋の 2 行の書き方に合わせる。⛔ 既存の `tomb-hall` / `tomb-crypt` の行は変えない |
| `assets/` | 焼き上がり `room_silent-tomb_a0_map.jpg` / `room_silent-tomb_a1_map.jpg`(旧 2 枚は消さない・塔が使う) |
| `index.html` | `TOMB_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["silent-tomb"]` に `a0big`・`a1big` を足す(旧 2 キーはそのまま)/ `buildSilentTombRun` の頭で `if (!TOMB_MAP_OFF) { …新しい 2 ノード… }`、その下は今の 2 ノードのまま / changelog |
| `tools/verify_silent_tomb.js` ほか | §8・§9 |

⛔ **触らない**: 旧 2 ノードの中身・旧 `n0big/n1big` と旧 jpg 2 枚・`buildArcaneTowerRun`・`buildScenarioRun` の振り分け行・`ENEMY_TYPES` の数値・`SCENARIOS["silent-tomb"]` の報酬と台詞・語り・遺物・`checkDungeonClear`・`tavern.html`・`world.html`・`audio.js`・`js/map-walk.js`・`js/npc-crowd.js`・`js/handout-cards.js`・`js/df-mapdef.js`。

---

## 4. 地図 — 格子の検算 → 焼き付け → MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/tomb-approach-v3.png`(2112×1408・33×22)/ `tomb-crypt-v3.png`(2496×1472・39×23)。どちらも `-nogrid` 版あり。格子は原点 (0,0)・64.000px。
- **焼き**: 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- **MASK の下書き**(計画窓の通り抜け確認の表・厳しめ): `C:\Users\PC_User\AppData\Local\df-duet\notes\silent-tomb-maps\approach-v3.walk.txt` / `crypt-v3.walk.txt`。2×2 の駒で入口 → 出口・開けた場所まで届くことは確認済み。5 規則(巣穴・小屋と同じ)でゆるめて書き直す。
  - 道中: 西の舟着き場 (2,10) が入口(舟と湖の水は塞ぐ・係留の柱 (2,8)(4,8)(2,12)(4,12) も塞ぐ)。西の広場 → 扇の石段 → 中央の広場 → **両開きの門(列 19〜20・行 9〜11 が開口。開いた扉の板 (19,7)〜(19,8)・(19,12) は塞ぐ)** → 中庭 → 東の下り階段(列 30〜31・行 7〜12)が出口。墓標・石碑・石の台座・崩れた石垣・墓荒らしの梯子と角灯は塞ぐ。
  - 玄室: 西の端の入口の階段(列 0〜2・行 9〜12)が入口。控えの間 → 北の回廊(行 4〜7)と、中央の瓦礫の南を回る道 → 石棺の間。魔法使いの大きな石棺(列 31〜35・行 10〜14)・台座・燭台・脇の墓室の小さな石棺(行 13〜16)・壁龕・瓦礫は塞ぐ。
- **gates**(絵ローカル): 道中 `a0big` = 右の出口(下り階段・行 10 のあたり)/ 玄室 `a1big` = `left:[0,11]`。⚠ lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通る値に合わせる。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は廃坑・灰鐘・巣穴・小屋と同じ: **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 玄室 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「墓所の前庭」(start) | n1「魔法使いの玄室」(boss) |
|---|---|---|
| 絵 | `a0big`(道中 v3) | `a1big`(玄室 v3) |
| 起点 | 舟着き場 絵ローカル (3,10) → global (23,13)(`start` を明示) | 左ゲート (0,11) → global (17,13)、`NODE_ENTRY_INSET` で (19,13) |
| 敵 | 墓荒らしの骸骨 skeleton ×3 = 西の広場(絵ローカル (8,9)・(8,11)・(9,10) 付近)。動く鎧 tombArmor ×2 = 中庭の下り階段の手前(絵ローカル (26,9)・(26,11) 付近) | マミー `mummy` = 石棺の前(絵ローカル (29,12) 付近)。手下 = 動く鎧 tombArmor ×1 (28,10)・石像 tombGargoyle ×2 (27,12)・(28,14) 付近 |
| 出口 | 下り階段 → n1(`dir:"right"`・at = gate の global・hint は今と同じ null) | `[]` |

- 敵の数と顔ぶれは今と同じ(n0 = skeleton 3 + tombArmor 2 / n1 = tombArmor 1 + tombGargoyle 2 + mummy 1)。名前の n0 のノード名は「墓所の前庭」とするが、今の名前のままのほうが検証の言い直しが少なければ今の名前でよい(判断を報告に書く)。
- ⭐ 距離の決まり: 起点から最初の群れまで 5 タイル以上 / n0 の 2 群の最短は 12.5 超(目安 17)/ n1 はマミーまで入場から 13 タイル以上(入場の語りの最中に戦闘が始まらない)。n1 の 4 体は 1 つの戦闘に入る。ガーゴイルは休眠させない(今のまま)。
- ⚠ 座標は目安。MASK の `.` に乗ること・距離を実測で合わせる。`p6Node` は rect・`paint`・`density:0`・`start` を全部明示する。

---

## 6. イベント

- 入口の語り(渡し守・碑文)は位置に依らない = 付け替え無し。

---

## 7. 撤退スイッチ

- **`?tombmap=0`** — 今の 2 ノード(24×16 ×2)に戻す。`TOMB_MAP_OFF` を `HAG_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。分岐は `buildSilentTombRun` の頭だけ。旧経路は 1 バイトも書き換えない。塔には効かせない。
- ⚠ 宿から入るので、URL のスイッチは index.html へは自動で渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — `tools/verify_silent_tomb.js` の言い直しと追加

- **言い直し**: rect・ノードの絵(n0big/n1big)・敵のタイル・出口の at を握っている check を、既定 = 新版の値へ。`?tombmap=0` の腕では今の値のまま緑。変異アンカーは行を変えずに残す。
- **追加(既定 = 新版)**:
  1. n0 の絵が `a0big`(33×22)・n1 が `a1big`(39×23)で、`largeRoomSize()` が両方で非 null。どちらも `outdoor` が付いていない。
  2. MASK を 4 近傍 BFS: 起点 → 出口、n1 の入場 → マミー・敵の全タイルに届く。孤立 0。
  3. 敵の内訳が今と同じ(墓所専用の鍵)で、§5 の距離の決まりを満たす。
  4. `?tombmap=0` で 2 ノード・旧 `n0big/n1big` に戻る(両腕の反転で測る)。
  5. 塔(`buildArcaneTowerRun`)の n0/n1 の絵が旧 `n0big/n1big` のまま(既定でも `?tombmap=0` でも)。
  6. 起動時 lint error 0。
- **負のコントロール**(`--negative`・予告の赤が欠けたら exit 1): 例 = a1big の MASK で入口の列を塞ぐ / `TOMB_MAP_OFF` を常に真にする / マミーのタイルを壁のマスにする。罠E の自己検査を入れる。

---

## 9. 言い直しが要る既存の検証・非退行(名指しで前景で流す)

- `verify_silent_tomb` / `verify_arcane_tower`(塔を壊していないこと)/ `driver_mapeditor_painting` / `verify_swamp_novice` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_haigane_ch1` / `verify_kobold_warren` / `verify_witch_hut`(灰鐘・巣穴・小屋を壊していないこと)。
- `driver_mapeditor_painting` の golden が変わるなら同期して理由を報告に書く。
- 1 本が 10 分を超えるものは、パートに分けられるなら分けて流す(小屋の `--part world|index` と同じ)。
- 全数走査はしない。

---

## 10. 実機/実感の確認(依頼者)

- PC とスマホで墓所を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。夜の墓所が暗すぎないか。

---

## 11. changelog(index.html を触るので必須)

例:「沈黙の墓所の戦場を、廃坑と同じ大きな 2 枚(小島の墓地・魔法使いの玄室)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・報酬・台詞・語り・遺物の変更。
- 崩れた魔術師の塔の変更(旧の絵を借りたまま)。
- ほかの行き先(消えた積み荷は祠の直しを待って別の依頼書)。
- Codex への新しい絵の依頼(2 枚は決定済み)。

---

## 13. 項目1 の実測(✅ 完了 `5599df0`(依頼書)/`9103965`(焼き)/`4574425`(本体 + changelog)/ 2026-12-15・この実行)

### 13-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`tomb-approach` → `room_silent-tomb_a0_map` / `tomb-crypt-big` → `room_silent-tomb_a1_map`)を追加し焼いた。旧 2 枚(`room_silent-tomb_n0/n1_map.jpg`)は残した(⚠⚠⚠ 旧 jpg は崩れた魔術師の塔が借りるので**絶対に消さない**)。元 PNG(`codex1/assets/maps/tomb-*-v3.png`)は焼き用の下敷きでコミットしない。既存の `tomb-hall` / `tomb-crypt` の行は変えていない。
- `LINT_PAINTING_ASPECTS` は **足していない**。33×22 = 3:2 は既存「ノードボス 9×6」と同比(`33*6=198=22*9`)、39×23 は既に 1 行(「ノード大部屋 39×23」`js/df-mapdef.js:2297`)が在る。実測で確認(§13-2)。
- `index.html` に 3 か所: ① `TOMB_MAP_OFF`(`?tombmap=0`)を `HAG_MAP_OFF` の隣に宣言(⚠⚠⚠ **塔には効かせない** = `buildArcaneTowerRun` は読まない)/ ② `ROOM_PAINTINGS_DEF["silent-tomb"]` に `a0big`(道中 33×22・gates right)/ `a1big`(玄室 39×23・gates left)を追加(旧 n0big/n1big 据置・**2 枚とも outdoor を付けない** = 霧) / ③ `buildSilentTombRun` の頭で `if (!TOMB_MAP_OFF)` の新 2 ノード枝(旧 2 ノードは 1 バイトも変えず下に残す)+ changelog 1 行。
- 既定 = 新 2 ノード(**墓所の前室** start → **魔法使いの玄室** boss)。⭐ **ノード名は旧名のまま**(n0「墓所の前室」/ n1「魔法使いの玄室」)= §5 が許した「検証の言い直しが少ない方」を採用(巣穴・小屋も旧名を据置)。敵の顔ぶれ据置(n0 = skeleton 3 + tombArmor 2 / n1 = tombArmor 1 + tombGargoyle 2 + mummy 1・墓所専用の鍵のまま)。
- 塔は `buildArcaneTowerRun` が旧 n0big/n1big を themeId silent-tomb で借りたまま(1 バイトも触らない)。`TOMB_MAP_OFF` は塔に無関係(スモークで両腕とも n0big/n1big を実測)。

### 13-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない。許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%)

元画像はどちらも codex がコードで重ねた原点 0・64px 丁度の格子。等倍の恒等焼き。`make_grid_map.py --name` が焼き後に自動で測った値:

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_silent-tomb_a0_map.jpg`(道中・小島の墓地) | 2112×1408 | 33×22 | 1.53 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | OK |
| `room_silent-tomb_a1_map.jpg`(玄室) | 2496×1472 | 39×23 | 0.00 / 0.75 / 100.0% | 2.10 / 0.75 / 97.1% | OK |

両軸・両枚とも許容内(verify_silent_tomb (2a) も焼き直さず本番の `make_grid_map.py --check` で縦横とも OK を再確認)。

### 13-2. `LINT_PAINTING_ASPECTS`(足していない。実測で確かめた)

- **33×22(a0big)= 3:2** は既存「ノードボス 9×6 (3:2)」と同比(`33*6 = 198 = 22*9`)→ 足さない。
- **39×23(a1big)= 1.6957** は既に `{ w: 39, h: 23, label: "ノード大部屋 39×23 (39:23)" }`(`js/df-mapdef.js:2297`)が在る → 足さない。
- 起動時 lint error 0:`driver_graph_p6` **250/250 PASS**(E1 ページ例外 / console.error 0)・スモークで silent-tomb の RUN に `DFMapDef.lintRun` を掛け error 0 / `[graph]` 警告 0。

### 13-3. gates(絵ローカル → global・lint 通過)

- **a0big** `gates:{ right:[30,10,"up"] }`:東の下り階段(絵ローカル (30,10) = 行 10 の床)。中心 (36,13) から |dx|=14 > |dy|=0 で right = `graph-dir-mismatch` 鳴らず。global = (20+30,3+10) = **(50,13)** を出口 `at` に合わせた。MASK で (30,10) は '.'(`graph-gate-not-floor` 通過)。小屋 a0big と同位置。
- **a1big** `gates:{ left:[0,11] }`:西の入口の階段(絵ローカル (0,11) = 外周に口・bandits n7big の left:[0,14] と同型)。sealRing は gates を門番で素通し。global = (17,13)、入場は `NODE_ENTRY_INSET=2` で **(19,13)**。⚠ outdoor は付けない(地の底)。

### 13-4. 最終 MASK(walk.txt を 5 規則でゆるめ・`tools/_tomb_mask_check.py`(非コミット)で 4 近傍 BFS 実測)

- walk.txt(`approach-v3.walk.txt` / `crypt-v3.walk.txt`・厳しめ)を土台に、5 規則(① 外周 → '.'(sealRing が別に塞ぐ)/ ② E/X/O → '.' / ③ 水 `~` → '#' / ④ 内側は walk.txt のまま / ⑤ 到達不能な '.' → '#')を機械で適用。walk.txt は 2 枚とも全行が規定長(a0big = 33 列 × 22 行 / a1big = 39 列 × 23 行)だった。
- **a0big(22 行 × 33 列)**:孤立 **0**(床 '.' = 322 / 到達 322)。規則⑤ で塞いだマス 0。
- **a1big(23 行 × 39 列)**:孤立 **0**(床 '.' = 420 / 到達 420)。規則⑤ で塞いだマス 0。
- 両 MASK は `index.html` の `ROOM_PAINTINGS_DEF["silent-tomb"]` の a0big/a1big に貼った(コメント付き)。内容は `_tomb_mask_check.py` の dump と同一。
- 焼き後の本番 aStar(verify_silent_tomb (2b))でも、n0 入口 → 出口・各敵・n1 入口 → マミー・各敵が全部通り、敵のタイルは壁に乗っていない(`wall:[]`)ことを再確認。

### 13-5. 敵の最終座標・起点からの距離(実測。melee 交戦距離 ≈ 4.17 タイル / DETECTION_RANGE 12.5 タイル)

写像: a0big = 絵ローカル + (20,3) / a1big = 絵ローカル + (17,2)。

| ノード | 起点(global) | 敵・ボス(global) | 起点/入場からの距離 |
|---|---|---|---|
| n0 墓所の前室 | (23,13) = 絵ローカル (3,10)(舟着き場・`start` 明示) | 控えの間の骸骨 skeleton ×3 = (28,12)(28,14)(29,13) = 絵ローカル (8,9)(8,11)(9,10) | 5.10 / 5.10 / 6.00 タイル(全部 > 4.17 = 入場即交戦しない) |
| | | 石段の前の動く鎧 tombArmor ×2 = (46,12)(46,14) = 絵ローカル (26,9)(26,11) | 23.02 / 23.09 タイル |
| | | 出口 = right ゲート (50,13) = 絵ローカル (30,10)(下り階段) | 27.0 タイル |
| | | **n0 2 群の最短距離 = 17.03 タイル** > DETECTION_RANGE 12.5(目安 12.5 超)= 別々の戦闘 | — |
| n1 魔法使いの玄室 | 入場 (19,13) = 絵ローカル (2,11)(左ゲート + INSET) | **boss mummy** = (46,14) = 絵ローカル (29,12)(大きな石棺の前) | 27.02 タイル |
| | | 手下 = 動く鎧 tombArmor ×1 (45,12) / 石像 tombGargoyle ×2 (44,14)(45,16) = 絵ローカル (28,10)(27,12)(28,14) | 26.02 / 25.02 / 26.17 タイル |

- 全敵・ボスのタイルが MASK の '.'・4 近傍 BFS で到達(n0 = 322/322・n1 = 420/420・孤立 0)。本番 aStar でも壁に乗らず(`wall:[]`)。
- n1 は入場から全員 25 タイル以上 ≥ 13 = 入場の語りの最中に戦闘が始まらない。4 体(マミー + 手下 3)はマミーから 2.0〜2.24 タイル(< 12.5)= 1 つの戦闘に入る。ガーゴイルは休眠させない(今のまま・verify_silent_tomb (0c) で dormant/faction 0 を再確認)。
- 大部屋ズーム = `window.__largeRoomSize()` が実プレイ中に n0 で **33x22** / n1 で **39x23** を返した(非 null・スモーク Arm Clear)。

### 13-6. スモーク・1 周クリア・検証の本数(すべて前景・1 本 10 分以内)

- **`tools/_tomb_smoke.js`(非コミット・port 8993)= 29/29 PASS**:
  - **Arm A(既定)**: 2 ノード / a0big(33×22 rect [3,20,24,52])→ a1big(39×23 rect [2,17,24,55])/ boss mummy (46,14) / 出口 right@50,13 / n0 slots = skeleton×3+tombArmor×2・n1 slots = tombArmor+tombGargoyle×2(墓所専用のみ)/ lint error 0・`[graph]` 0・pageerror 0。
  - **Arm B(`?tombmap=0`)**: 2 ノード / 旧 n0big・n1big(rect [6,16,21,39])/ boss mummy (31,13) へ**反転**。
  - **Arm Tower(`buildArcaneTowerRun`)**: 既定でも `?tombmap=0` でも n0big/n1big・boss arcaneGuardian (31,13)(塔は不変)。
  - **Arm Clear(Lv3・4 人・autoplay x20)**: 起点 → n0 → n1 を巡り、両部屋とも大部屋(33x22 / 39x23)、**VICTORY**(pageerror 0)。= 地図の配線が端から端まで通り、Lv3 でも 1 周が完走した(小屋 Lv3 は敗北だったので墓所はやや楽)。
- **検証(前景・1 本ずつ)**:
  - `driver_graph_p6` **250/250 PASS**(起動時 lint error 0・E1 console.error 0)。
  - `verify_arcane_tower` **23/23 PASS**(塔を壊していない = entry n0 / boss arcaneGuardian / 1 周クリア可・旧 n0big/n1big のまま)。
  - `verify_silent_tomb`(素) **18/24 PASS**(333.8 秒)。赤 6 は全部**旧幾何を握る既存 check**(§13-7)で、新幾何の地図は (2a) 焼き 3 指標・(2b) aStar 全経路・(2c) 罠と語り・(2d) 霧・(4a) 語り・(4c) retire sha1・世界地図 (1a〜1g) は**全部 ✓**。
  - `verify_witch_hut`:**走れず**(下記 §13-7 の装置衝突で vet exit 3)。小屋の**振る舞いは無傷**(本コミットの index.html 差分は silent-tomb / TOMB_MAP_OFF 領域だけ = `buildWitchHutRun` と小屋の ROOM_PAINTINGS はバイト不変・`driver_graph_p6` とスモークで頁は正常)。

### 13-7. 項目2 への申し送り(⛔ 今回は直さない。言い直しが要る check の一覧)

**(A) `verify_silent_tomb.js`(自前ドライバ)の素で赤い 6 本 — 全部「旧 2 ノード幾何を握る」ための言い直し(地図の欠陥ではない):**
1. **(0c)** 守護者不在 — 実アサート(`awakenGuardians` 0 回・「古代王国の守護者」バナー 0・dormant/faction beast 0)は**満たした**が、n0 の番人との 2 手番戦闘を回す駆動(`approach:"tombArmor"`)が旧敵タイル前提で `ended:false`(120 秒で未決着)。言い直し = 新 tombArmor タイル (46,12)/(46,14) へ寄せて 2 手番を完走させる。
2. **(2b)** aStar — 実経路は**全部通る**(n0 各敵・出口、n1 各敵・マミーに到達・`wall:[]`)が、`from`(旧 (24,13))・石棺台座の矩形(旧 col16-20/row5-9 = 25 マス)が**旧 n1big 前提**で、新 a1big に当てると 22 壁 + 3 床。言い直し = `from`=(23,13)・新敵タイル・石棺台座を新 a1big の実際の '#' 矩形(絵ローカル col31-35/row10-14)へ。
3. **(3a)(3b)(3e)** 恐怖のまなざし — まなざしの**仕組みは不変**(3b の直接呼び 6 ケースは個別に ok:true・3e で `glareDC` を持つ型 = mummy だけを再確認)が、戦闘を駆動してマミー(今は入場から 27 タイル東)の手番に届く前に打ち切る(`first:null` / `glareTurn:null`)。言い直し = 新座標までの駆動の間合い・待ちを合わせる。
4. **(6a)** spawnTraps 基準 — `kobold-warren` だけ `same:false`(calls 102→190)。これは **本件とは無関係の既存ドリフト**(巣穴の 2 大部屋化 `67cbacf` で RNG が正当に変わった・小屋 §14-4 `c0f2fb6` と同根)。残り 8 シナリオは `same:true`。言い直し = 巣穴だけ基準を `67cbacf` へ前倒し(小屋と同型)。

**(B) `verify_witch_hut.js` の装置衝突(exit 3・最優先で直す):**
- 変異 `hagwall` の注入アンカー `          paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` が、**新しい silent-tomb の a1 ノード(index.html:47541)と小屋の a1 ノード(:47625)の 2 か所**に一致(同じ rect [2,17,24,55] → 左ゲート INSET (19,13) で行が完全一致)。そのため vet(装置検算)が「注入点が 1 か所でない」で **exit 3**(素でも全 part でも走れない)。言い直し = `hagwall` のアンカーを小屋固有へ(例: 直前の `p6Node("witch-hut"...` を含める / より長い一意の前後文脈にする)。⚠ 衝突するのは `verify_witch_hut` のみ(巣穴 a1 は tx:19 **ty:12** でアンカーが違う)。

**(C) たぶん緑(超集合 / 例外表 / 幾何非依存 = 項目2 で素を一度流して確認):**
- `driver_mapeditor_painting` … カタログは SIDE_THEMES に **n0big/n1big を含むことだけ**要求(超集合「増えても緑」)で、a0big/a1big が増えても緑の見込み(小屋 §14-1 で a0big/a1big 追加後 106/106 だった)。golden 言い直し不要の見込み。
- `verify_swamp_novice` … silent-tomb を**例外表 / `node:true` 計数**で持つだけ(幾何非依存・小屋と同型)。
- `verify_clear_narration` / `verify_clear_voice` / `probe_phase2_live_narration` … silent-tomb は汎用 quest_complete + Phase2 締めナレ = 地図幾何に依らない。
- `verify_quest_draw` / `verify_quest_visibility` / `verify_quest_walk` … 札・受注導線・歩行 = 地図幾何に依らない(`verify_silent_tomb` の 1a〜1g で緑を確認済み)。
- ⭐ **ノード数を握る check は赤にならない**(新旧とも 2 ノードで不変・(0a) の `nodes:["n0:start","n1:boss"]` は ✓)。

**項目2 の追加(§8):**新しい check 6 本(n0=a0big 33×22 / n1=a1big 39×23・largeRoom 非 null / 4 近傍 BFS で起点→出口・入場→マミー/敵 到達・孤立 0 / 敵の内訳と §5 距離 / `?tombmap=0` で旧 n0big/n1big へ反転 / 塔が両腕とも n0big/n1big のまま / 起動時 lint 0)+ 負のコントロール 3 本(a1big 入口列を塞ぐ / `TOMB_MAP_OFF` 常真 / マミーのタイルを壁へ)+ 罠E の自己検査。

---

## 14. 項目2 の実測(🟡 一部完了 `6f6ba7c` / `6d6dfb9` ・2026-12-15・この実行・時間制約 55 分で裏実行)

### 14-0. まとめ(やったこと)

- **申し送り B(最優先)= `verify_witch_hut.js` の hagwall アンカー衝突を解消 ✅ `6f6ba7c`**。
  変異 `hagwall` の第 2 アンカー `paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` が、墓所の新 a1 と小屋の a1 の
  2 か所(同じ rect [2,17,24,55] → 左ゲート INSET (19,13))に一致していた。小屋だけに在る `boss: [49, 17, "greenHag"],`
  1 本へ畳み、ハグを壁マス `(49,12)`(大鍋の石の輪 '#')へ寄せつつ **同じ行で HIT を打つ**(slots/boss は同じ
  オブジェクトリテラルで評価 = start 行のときと発火は同値)。⛔ 小屋の挙動・(8c) の意味・本番 index.html は不変。
- **申し送り A(一部)= `verify_silent_tomb.js` の (2b) と (6a) を言い直し ✅ `6d6dfb9`**。
  - (2b) 石棺の台座 `SARC` を旧 n1big(global col32-36/row11-15)から **新 a1big の大きな石棺**(絵ローカル
    col31-35/row10-14 → global col48-52/row12-16・25 マス)へ。`SARC_OLD` は `?tombmap=0` 用に温存。
  - (6a) 巣穴 `kobold-warren` だけ基準を **`67cbacf`**(巣穴の 2 大部屋化・`WARREN_MAP_OFF`)へ前倒し
    (小屋 verify_witch_hut の `?__base=2` / `SPAWN_BASE` を同型でコピー: `BASE_INDEX_WARREN` の git show +
    `WARREN_MAP_OFF` 検算・`?__base=2` 配信・(6a) ループで `SPAWN_BASE[sid] ? 2 : 1`)。閾値は不変。

### 14-1. `verify_witch_hut.js --part index` = **24/26 PASSED(exit 1・545 秒・port 10677)**

- ⭐⭐⭐ **装置検算を通過**(「変異 15 本の注入点はすべて原本で 1 箇所(配信 5 ファイル合算)・行数不変・他ドライバとアンカーの重なり 0」)。
  = **アンカー衝突(旧 exit 3)は解消**。これが申し送り B の直接の達成。
- **緑 24 本**: (0a)(0b)(0c)(2a)(2b)(2c)(2d)(8a)(8b)(8c)(8d)(8e)(8f)(3a)(3b)(3c)(3d)(3e)(4a)(4d)(4e)(4f)(6b)(0d)。
  特に **(8c)**(a1big の入場 → ハグ+手下 BFS 孤立 0)が緑 = hagwall の畳み直しで小屋の既定の腕は無傷。
- **赤 2 本**(どちらも hagwall の修正とは無関係・**項目1 の墓所 2 大部屋化が exit 3 に隠れて見えなかった余波**):
  - **(6a)**: `silent-tomb` の行が `same:false・calls [101,161]`。= 項目1(`4574425`)で墓所の `spawnTraps` の RNG が
    正当に drift(巣穴と同じ型)。他 9 シナリオ(巣穴は `67cbacf` 基準で `same:true`)は全部緑。
  - **(3f)**: 墓所の `tomb` 小ケースが `turns:[]`。= 新しい墓所 n1 で**マミーの手番までの戦闘駆動が届かない**
    (下記 14-3 の silent_tomb (3a)(3e) と同根)。
- ⛔ `--part world` と `--negative --only hagwall` は **未実行**(1 本 ≈ 9 分・55 分の枠で予算切れ)= 残り(14-4)。

### 14-2. `verify_silent_tomb.js`(素)

- `node -c` 構文 OK・装置検算の机上確認 OK。⛔ **素の再実行は未実施**(1 本 ≈ 9 分・予算切れ)。
  (2b) は `SARC` を新 a1big の実 '#' 矩形に合わせたので緑の見込み(旧は 22 壁 +3 床で赤だった = §13-7)。
  (6a) は巣穴を `67cbacf` 基準へ前倒し = 緑の見込み(verify_witch_hut の同型 (6a) 行で巣穴 `67cbacf same:true` を実測)。

### 14-3. ⚠ まだ赤いはず・項目2 の残り(次の窓へ正直に申し送り)

- **(0c)(3a)(3b)(3e)(silent_tomb)/(3f)(witch_hut) = マミーの戦闘駆動**: `battle()` はターゲットの**実座標**を読んで
  プレイヤーを 2 タイル脇へワープさせる(= 幾何非依存のはず)のに、新 n1(マミーが入場から 27 タイル東)では
  マミーの手番に届かず `turns:[]` / `ended:false` になる。§13-7 の「新座標までの駆動の間合い・待ちを合わせる」の未着手分。
  **要調査**(なぜ started:true なのに enemyAttackTurn が 0 回か)。← **最優先の残り**。
- **§8 の追加 check 6 本・負のコントロール 3 本・罠E** = 未実装。
- **`--part`(world|index)分割** = 未実装(verify_silent_tomb は今も 1 本 ≈ 9 分)。
- **(6a) witch_hut の `silent-tomb` 前倒し**: 本来は小屋の (6a) も `silent-tomb` 基準を `4574425`(項目1 本体 =
  index.html が最後に変わった commit)へ前倒しすべき(巣穴 base=2 と同型の base=3)。= 低リスクの定型だが、
  再実行(9 分)で確かめられないため**本実行では触らず**残した。
- **非退行(§9 の 8 本)** = 未実行(予算切れ)。

### 14-4. 判断

- 時間の硬い上限(55 分)と 1 本 ≈ 9 分の実測から、**全部を書いて検証**は 1 窓では収まらないと判断。
  最優先(申し送り B)を**完了+実測で検証**し、低リスクで確実な (2b)(6a) を書いてコミット、残りは正直に申し送った。
- `verify_witch_hut` の赤 2 本(6a)(3f)は hagwall の修正の退行ではなく、**項目1 の墓所幾何の余波**(exit 3 で隠れていた)。
  = 本件(アンカー衝突の解消)は達成しており、(6a)(3f)は項目2 の残り(マミー駆動・base 前倒し)で閉じる筋。

---

## 15. 項目2(2b)の続きの実測(✅ 一部 `8842a2d`/`27c8376`/`547f63f`/`5de1769`・2026-12-15・この実行・裏実行)

### 15-0. まとめ(やったこと・3 つ)

1. **マミー等の戦闘駆動の言い直し `8842a2d` + `5de1769`**(申し送り A の最優先・(0c)(3a)(3b)(3e) + 小屋 (3f))。
   - ⭐ まずドライバの駆動の問題かを確認 = 非コミットの `tools/_tomb_combat_probe.js`(read-only・detectEngaged を直接呼ぶ)で実測。
     - **真因①(交戦の取りこぼし)**: `battle()` は「見張る型 W の脇でなく**最初の手下の脇**」へワープしていた。新 a1big ではボスが手下から
       離れ、交戦距離(melee engagePx=400=4.17 タイル)の境界で W を落とす(プローブ実測: 巣穴の族長 **4.33**・倉庫街の司祭 **5.17** で
       `wEngaged=false`・マミーも石像 1 体が外れる)。→ **W の個体の脇**へワープ(全ノードで MASK の '.' に着地)+ ワープ後に
       `computeVisibleTiles()` で即フォグ再計算(伏兵 gating を開く)。`?tombmap=0` の値・east/nonboss の退避は不変。
     - **真因②(共有ページの間違った戦闘)**: `verify_silent_tomb` の index 区は 1 枚の `ip` ページを n0→n1 と使い回す。autobattler の
       英雄AIが startGame 後に**近い群れ(大部屋 n0 の舟着き場すぐ東の骸骨)へ自動で交戦**し、`battle()` 到達時に `encounterActive=true`。
       見張る W(東の番人/マミー)がその戦闘に居ないため warp が skip され、finish が W の手番を待っても来ず **120 秒で打ち切り**、
       共有ページの後続(n1 のマミー戦)まで壊れていた(実測: (0c) `turns:0` 18R / (3a) `first:null` ended 2.8s)。→ `battle()` で
       「`encounterActive` かつ W が今の encounter に居なければ、参加中の非 W の敵を倒して畳んでから W の脇で始め直す」(`5de1769`)。
       enterNode 直後で敵が遠い fresh ページの他ボス戦は `encounterActive=false` なので**不変**。
   - ⛔ ゲーム側は不具合でない(autoplay は VICTORY = 項目1 の `_tomb_smoke.js`)。閾値・check は 1 つも緩めていない・消していない。
2. **小屋 (6a) の silent-tomb 基準を 4574425 へ前倒し `27c8376`**(巣穴と同型の第 3 基準 `?__base=3`)。`SPAWN_BASE`/`SPAWN_BASE_ARM` に
   `[TOMB]=4574425`/腕 3、`BASE_INDEX_TOMB` を git show し `TOMB_MAP_OFF` 在りを vet、配信 `?__base=3` と bq/baseArmOf に腕 3 を追加。
   `4574425..HEAD` で index.html は byte 不変(diff 空・実測)= 現在の配信と一致。
3. **`verify_silent_tomb` に `--part world|index` を追加 `547f63f`**(小屋と同型・既定不変)。WORLD_IDS/INDEX_IDS(+(0d) は両方)・
   ACTIVE_IDS・起動時の節分け vet・DO_WORLD/DO_INDEX でスキップ。MINE は index 区 (6a) が使うので hoist(未実行時は 'goblin-mine')。

### 15-1. 検証(前景・1 本ずつ)

- **`verify_silent_tomb --part index` = 15/15 PASSED(exit 0・182.9 秒・port 10664)**。マミーの駆動 (0c)(3a)(3b)(3e) すべて緑に。
  ((3e) は `cryptOther.turns:7`・`glareTurn` も埋まった / (2b)(6a) も緑 = 先行の `6d6dfb9` の仕事も非退行)。
- **`verify_witch_hut --part index` = 25/26 PASSED(exit 1・508.8 秒・port 10677)**。**(6a) 緑**(項目2 の前倒しが効いた・silent-tomb が
  `rev` 行で基準と一致)。(3f) は **warren/cargo が各 3 手番を取れるようになった**(`turns:[0,0,0]・other.turns 7/9` = warp 修正が効いた)が、
  **(3f) は 1 本だけ赤のまま**: 墓所のマミー(FM)が `tomb:{started:true, turns:[], other:0}`(0 手番)。

### 15-2. ⚠ 残り(次の窓へ正直に申し送り)

- **小屋 (3f) のマミー sub-case(FM)だけ赤**。silent-tomb の (3a) が緑なのは、silent_tomb の index 区が n1 で**長い前処理**
  (直接呼び 8 + settle 30 秒)を回す間に**英雄AIがクラスタへ自然に交戦**し、`battle()` が本物の複数手番戦を観測するため
  (真因②の畳み直しも効く)。一方 `verify_witch_hut` の `otherBoss(TOMB)` は enterNode 後 **1.2 秒**しか待たないので warp 経路を使い、
  warp+`tryStartEncounter` だと**マミーだけ 0 手番**になる(同経路で warren/cargo は 3 手番取れる = マミー固有)。
  **要追加調査**(なぜ warp 経路でマミーだけ 0 手番か = プローブでは warp-to-mummy が 4 体を交戦と出る)。筋 = 小屋の `otherBoss(TOMB)` にも
  silent_tomb と同じ「自然交戦の間合い/畳み直し」を持たせる、または warp 経路のマミーの即時終了の原因を潰す。時間上限(55 分)で未着手。
- **§8 の追加 check 6 本・負のコントロール 3 本・罠E** = 未実装(今回の範囲外・次の実行)。
- **`verify_silent_tomb --part world`・非退行(§9 の 8 本)** = 未実行(予算切れ)。

### 15-3. 判断

- `_tomb_combat_probe.js`(非コミット)で「ドライバの駆動の問題」であることを read-only で特定してから直した(ゲーム側は触らない)。
- 共有ページの真因②は warp だけでは閉じず、**間違った戦闘を畳む**手当てが要った(`5de1769`)= silent_tomb は 15/15 に到達。
- 小屋 (3f) のマミーは silent_tomb と**文脈(前処理の長さ)が違う**ため 1 本だけ残した。退行はしていない(小屋は 24→25・(6a) は新たに緑)。

---

## 16. 項目2 の仕上げ(2c の記録 + 2d の実測)

### 16-1. 2c の実測(計画窓が前景で流した結果・ログ = `logs/20261215-013902/tests/`)

2c で §8 の追加 check(8a)〜(8f)と負のコントロール 3 本の骨格を入れ(`3b19577`)、(8c) の距離を宣言起点
(MAPDEF.start)で測るよう直した(`5066f64`)。計画窓の前景実行:

- **`verify_silent_tomb --part index` 21/21**(2c の中で)・**`--part world` 10/10**・**`verify_witch_hut --part index` 26/26**(2c の中で)。
- **非退行**: `verify_arcane_tower` 23/23・`driver_graph_p6` 250/250・`driver_mapeditor_painting` 106/106・
  `verify_swamp_novice` 34/34・`verify_clear_narration` 30/30・`verify_quest_walk` 25/25・
  `verify_kobold_warren` 27/27・`verify_haigane_ch1` 61/61。
- ⛔ **負のコントロール = `--negative --part index --only maskblock,tombmapoff,mummywall` = 1/3**(ログ `neg_tomb.log`)。
  `tombmapoff` は (8a)(8e) が赤で**成功**。だが **maskblock は (8b) が赤にならない**(赤なし・注入行 16 回)・
  **mummywall は (2b) は赤だが (8b) が赤にならない**。= (8b) の空振り。これが 2d の宿題。

### 16-2. 2d の実測(✅ `dcaa625`・2026-12-15・この実行)

**真因**: (8b) は「MASK を 4 近傍 BFS」と謳いながら、実際には**本番の carved `mapData` / `isTileWall`** を舐めていた。
本番の壁貼りは門番(`startKey` / `doorKeys` / `spawnKeys` / `corridorKeys` / `gateKeys`・`index.html:8712-8716`)が
マスクの壁を**上書きして開ける**ため、maskblock(a1big の入場の行を壁に)も mummywall(マミーを石棺の壁マスへ)も、
その穴を門番が埋めてしまい carved mapData の BFS は孤立 0 のまま緑だった。さらに起点が **live の playerX/Y** で、
入場タイルが MASK で壁だと本番が隣の床へ**退避させる**ので、起点自体が変異を避けていた(= 依頼の「起点の決め方が変異を避けている」)。

**直し(check の意味を強める方向だけ・閾値/担当表は不変)**:
1. (8b) の BFS を**本番の MASK そのもの**(`ROOM_PAINTINGS_DEF` の `blocked`)で張り直す。本番と同じ 1 本
   `DFMapDef.paintingBlockedTilesFor(blocked, rect, W, H)` で貼り先 rect へ解いて壁集合を作り、`sealRing` の外周と
   「絵の外」も壁にして**絵の中だけ**を舐める(dev の `_tomb_mask_check.py` の 322/322・420/420 と同型)。
2. 起点を live の playerX/Y から、**宣言された入場タイル `MAPDEF.start`**(門 + `NODE_ENTRY_INSET`・(8c) が距離に使うのと同じ・
   変異で動かない固定データ)へ。これで「MASK の入場タイルそのものが床で、そこから全敵/出口へ届く」ことを縛れる。
   敵・出口は従来どおり**本番の実座標**を読む。

**検証(前景・1 本ずつ・ログ = `logs/20261215-013902/tests/`)**:

- **`verify_silent_tomb --part index`(素)= 21/21 PASSED**(exit 0・約 200 秒・`tomb_index_2d.log`)。
  新しい MASK + 宣言起点の BFS でも (8b) は緑(n0 reached 216 / 全敵・出口 ok、n1 も孤立 0)。
- **`--negative --part index --only maskblock` = 1/1 検出成功**(`neg_maskblock_2d_b.log`)。素 21/21 → 変異 maskblock で
  **(8b) が赤**(20/21・担当どおり・担当外の赤 0・注入行 16 回)。
- **`--negative --part index --only mummywall` = 1/1 検出成功**(`neg_mummywall_2d.log`)。素 21/21 → 変異 mummywall で
  **(2b)(8b) が赤**(19/21・担当どおり・担当外の赤 0・注入行 7 回)。
- `tombmapoff` は 2c で既に **(8a)(8e) 赤で成功**。(8b) 変更は tombmapoff の担当((8a)(8e))に無関係なので再走不要
  = **負のコントロールは 3/3** が予告どおり赤になる。
- ⚠ `--only maskblock,mummywall` を 1 発で流す代わりに**2 回に分けて**流した(各 = 素 + 変異 1 本 ≈ 400 秒で
  10 分枠に収める判断)。素の腕が両方で 21/21 = clean 再確認も二重に取れている。

**非退行**: (8b) の変更は `verify_silent_tomb.js` の index 区の bfs4 **だけ**に閉じる(world 区・他ドライバは別ファイル/別 check)。
16-1 の非退行 8 本と `--part world` 10/10・`verify_witch_hut --part index` は 2c(`5066f64`)時点で緑、本変更の影響外。

### 16-3. 残り(§8 の本線は満たした・この後の課題)

- 小屋 `verify_witch_hut` (3f) のマミー sub-case は §15-2 のとおり 1 本だけ赤のまま(silent_tomb の (3a) は緑)。
  本件(2d = (8b) の空振り)とは別系統(小屋の `otherBoss(TOMB)` の warp 経路でのマミー 0 手番)。
- 実機/実感の確認(§10)= 依頼者。
