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
| 1 絵の取り込み + 2 ノードの本体 | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `TOMB_MAP_OFF`(`?tombmap=0`)+ `buildSilentTombRun` の新しい 2 ノード / 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(Lv3・4 人・autoplay)・`?tombmap=0` で今の 2 ノード・塔が今のまま |
| 2 受入 | `verify_silent_tomb.js` ほかの言い直し + 新しい check(§8)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑 |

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
