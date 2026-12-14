# 霧の中の魔女の小屋のマップを廃坑の縮尺へ — 2 部屋(24×16・24×16)を 2 枚(道中 33×22・住処 39×23)に

- **起草**: 2026-12-14(計画窓) / **ステータス**: **承認済 2026-12-14**
- **依頼者の決定(2026-12-14)**: 戦闘マップ描き直しの 1 回目。絵は **道中 v2(`hag-approach-v2`)と住処 v2(`hag-home-v2`)で採用**。「灰鐘と同じように、ゲームへの差し替えを 1 か所ずつ裏で進め、テストが全部通ったらプッシュまで」。
- **前例(写す元)**: 灰鐘 第1話 `実装依頼書/2026-12-13_haigane-ch1-maps.md` と、すぐ前のコボルドの巣穴 `実装依頼書/2026-12-14_kobold-warren-maps.md`(`WARREN_MAP_OFF`・`a0big/a1big`)。⭐ **やり方は巣穴と同じ**。迷ったら巣穴の実装を読んで同じ形にする。
- **今の小屋**: 依頼書 #106(`buildWitchHutRun` の 2 ノード・`ROOM_PAINTINGS_DEF["witch-hut"]` の `n0big`/`n1big`・ハグの 2 択 `initWitchHag` / `tryWitchHagDialog`)。本件は**部屋の作りだけ**を差し替える。敵の数値・報酬・台詞・語り・2 択の仕組みは変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 項目の割り方(裏実行 2 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `HAG_MAP_OFF`(`?hagmap=0`)+ `buildWitchHutRun` の新しい 2 ノード / 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(Lv3・4 人・autoplay = 戦う道)・`?hagmap=0` で今の 2 ノード |
| 2 受入 | `verify_witch_hut.js` ほかの言い直し + 新しい check(§8)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑 |

---

## 1. 目的

1. 魔女の小屋の戦闘マップを、廃坑・灰鐘・巣穴と同じ縮尺・描き込みにする。
2. 話の流れ「湖畔の集落の外れ → 霧の森 → 骨の門 → 霧の庭 → 小屋 → 大鍋の部屋」を、**道中 1 枚 + 住処 1 枚**で見せる。
3. 旧 2 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `91fd806` で見た目安)

- `buildWitchHutRun`: n0 霧の森の小道 `[6,16,21,39]`(24×16)・n1 魔女の小屋 `[6,16,21,39]`(24×16)。`p6Node` 型・id は n0/n1。出口 `{to:"n1",dir:"right",at:[39,13],hint:null}`。
  - n0 slots: rat ×3(西の空き地の霧の獣)+ zombie ×2(小屋の戸口の手前の溺れた村人)。n1 slots: zombie ×3 + boss `greenHag`。
- `ROOM_PAINTINGS_DEF["witch-hut"]` = `n0big`/`n1big`(⚠ どちらも `outdoor` 無し = 霧の暗幕を効かせる。新版も**付けない**)。テーマ `witch-hut`(非屋外・⛔ FIELD_THEMES に入れない)。
- ハグの 2 択: n1 の敵は全員 `initWitchHag()` が inactive にし、「n1 に入って落ち着いたら」`tryWitchHagDialog` が開く(**位置に依らない**)。⭐ 新版でもこの仕組みは 1 バイトも変えない。敵の置き場が遠くなるだけ。
- `NODE_EXTRA_SPAWN_KINDS`(`t["witch-hut"] = { n0: ["search","loot"], n1: ["search"] }`)・`ROAD_CHEST_GOLD`・`SCENARIO_NARRATIONS`・`?graph=0` 用の `SCENARIOS` の spawns・`checkDungeonClear` の灰鐘カード 1 の行(⛔ `verify_witch_hut` が逐語で握る)= 変えない。
- `witch-hut` を参照する tools(計画窓の grep): `verify_witch_hut` / `driver_mapeditor_painting` / `verify_swamp_novice` / `verify_clear_narration` / `verify_clear_voice` / `probe_phase2_live_narration` / `verify_quest_*` / `verify_world_map` / `make_grid_map.py`。⭐ このうち**座標・rect・n0big/n1big・ノード数**を握っているものだけが言い直しの対象。実装窓は grep で特定して報告に書く。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行: `"hag-approach"`(src `r"..\assets\maps\hag-approach-v2.png"`・out `"room_witch-hut_a0_map"`・cells (33,22))/ `"hag-home"`(src `r"..\assets\maps\hag-home-v2.png"`・out `"room_witch-hut_a1_map"`・cells (39,23))。phase (0,0)・period (64.000,64.000)・tile 64。巣穴の 2 行の書き方に合わせる |
| `assets/` | 焼き上がり `room_witch-hut_a0_map.jpg` / `room_witch-hut_a1_map.jpg`(旧 2 枚は消さない) |
| `index.html` | `HAG_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["witch-hut"]` に `a0big`・`a1big` を足す(旧 2 キーはそのまま)/ `buildWitchHutRun` の頭で `if (HAG_MAP_OFF) { …今の 2 ノードをそのまま… }` と新しい 2 ノード / changelog |
| `tools/verify_witch_hut.js` ほか | §8・§9 |

⛔ **触らない**: 旧 2 ノードの中身(`HAG_MAP_OFF` の枝)・旧 `n0big/n1big` と旧 jpg 2 枚・`buildScenarioRun` の振り分け行・`initWitchHag` / `tryWitchHagDialog` / `runWitchHagDialog`・`ENEMY_TYPES` の数値・`SCENARIOS["witch-hut"]` の報酬と台詞・語り・`checkDungeonClear`・`tavern.html`・`world.html`・`audio.js`・`js/map-walk.js`・`js/npc-crowd.js`・`js/handout-cards.js`。

---

## 4. 地図 — 格子の検算 → 焼き付け → MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/hag-approach-v2.png`(2112×1408・33×22)/ `hag-home-v2.png`(2496×1472・39×23)。どちらも `-nogrid` 版あり。格子は原点 (0,0)・64.000px。
- **焼き**: 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- **MASK の下書き**(計画窓の通り抜け確認の表・厳しめ): `C:\Users\PC_User\AppData\Local\df-duet\notes\witch-hut-maps\approach-v2.walk.txt` / `home-v2.walk.txt`。2×2 の駒で入口 → 出口・開けた場所まで届くことは確認済み。5 規則(巣穴・灰鐘と同じ)でゆるめて書き直す。
  - 道中: 西の端 (0,10) が入口(石垣の木戸は開いていて通れる扱い)。東の骨の門 (30,10) の先が出口。門の扉の板は平置き = 通れる。
  - 住処: 西の端 (0,11) が入口(敷地の門の内側・木戸は通れる扱い)。西の板壁の戸口(絵ローカル 列 19・行 7〜9)の細い板は**開いた扉 = 通れる**。南の裏口(列 23〜24・行 17)は 2 マスで開ける。池(列 2〜7・行 16〜20)・畑・薪の山・切り株・棚・寝床・大鍋の石の輪(列 31〜35・行 10〜14 のあたり)は塞ぐ。
- **gates**(絵ローカル): 道中 `a0big` = 右の出口(骨の門・行 10 のあたり)/ 住処 `a1big` = `left:[0,11]`。⚠ lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通る値に合わせる。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は廃坑・灰鐘・巣穴と同じ: **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 住処 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「霧の森の小道」(start) | n1「魔女の小屋」(boss) |
|---|---|---|
| 絵 | `a0big`(道中 v2) | `a1big`(住処 v2) |
| 起点 | 西の道 絵ローカル (1,10) → global (21,13)(`start` を明示) | 左ゲート (0,11) → global (17,13)、`NODE_ENTRY_INSET` で (19,13) |
| 敵 | 霧の獣 rat ×3 = 森の入口の空き地(絵ローカル (7,5)・(8,6)・(7,7) 付近)。溺れた村人 zombie ×2 = 骨の門の前の空き地(絵ローカル (25,9)・(25,11) 付近) | ハグ `greenHag` = 大鍋の前(絵ローカル (32,15) 付近)。手下 zombie ×3 = その脇((30,15)・(31,14)・(33,16) 付近) |
| 出口 | 骨の門 → n1(`dir:"right"`・at = gate の global・hint は今と同じ null) | `[]` |

- 敵の数と顔ぶれは今と同じ(n0 = rat 3 + zombie 2 / n1 = zombie 3 + greenHag 1)。
- ⭐ 距離の決まり: 起点から最初の群れまで 5 タイル以上 / n0 の 2 群の最短は 15 以上(今は余裕 0.5 で 13.00 = 新版で広げる)/ n1 は入場から 13 タイル以上(2 択の前に戦闘が始まらない)。4 体は 1 つの戦闘に入る。
- ⚠ 座標は目安。MASK の `.` に乗ること・距離を実測で合わせる。`p6Node` は rect・`paint`・`density:0`・`start` を全部明示する。
- ⭐ 戦う道では、ハグと手下が遠い(大鍋の部屋)ので主人公が歩いて近づく。autoplay の 1 周で、2 択(先頭 = 戦う)→ 大鍋の部屋で戦闘 → クリアまで届くことを実測する(届かなければ報告し、敵を少し西へ寄せる)。

---

## 6. イベント

- ハグの 2 択は位置に依らない(§2)= 付け替え無し。取り引きの道(passiveNpc でその場でクリア)も今のまま。
- A2 の入口イベントは witch-hut には無い(計画窓の grep)。実装窓は `A2_EVENTS` と `registerNodeEvent` で witch-hut の座標を握るものが無いことを名前で確かめる。

---

## 7. 撤退スイッチ

- **`?hagmap=0`** — 今の 2 ノード(24×16 ×2)に戻す。`HAG_MAP_OFF` を `WARREN_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。分岐は `buildWitchHutRun` の頭だけ。旧経路は 1 バイトも書き換えない。
- ⚠ 宿から入るので、URL のスイッチは index.html へは自動で渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — `tools/verify_witch_hut.js` の言い直しと追加

- **言い直し**: rect・ノードの絵(n0big/n1big)・敵のタイル・出口の at を握っている check を、既定 = 新版の値へ。`?hagmap=0` の腕では今の値のまま緑。変異アンカーは行を変えずに残す。
- **追加(既定 = 新版)**:
  1. n0 の絵が `a0big`(33×22)・n1 が `a1big`(39×23)で、`largeRoomSize()` が両方で非 null。どちらも `outdoor` が付いていない。
  2. MASK を 4 近傍 BFS: 起点 → 出口、n1 の入場 → ハグ・敵の全タイルに届く。孤立 0。
  3. 敵の内訳が今と同じで、§5 の距離の決まりを満たす。
  4. 2 択(戦う / 取り引き)の両方の道が新版でも今と同じ結果になる(戦う = 戦闘してクリア / 取り引き = その場でクリア・礼金 0)。
  5. `?hagmap=0` で 2 ノード・旧 `n0big/n1big` に戻る(両腕の反転で測る)。
  6. 起動時 lint error 0。
- **負のコントロール**(`--negative`・予告の赤が欠けたら exit 1): 例 = a1big の MASK で入口の列を塞ぐ / `HAG_MAP_OFF` を常に真にする / ハグのタイルを壁のマスにする。罠E の自己検査を入れる。

---

## 9. 言い直しが要る既存の検証・非退行(名指しで前景で流す)

- `verify_witch_hut` / `driver_mapeditor_painting` / `verify_swamp_novice`(4b)(4c) / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_haigane_ch1` / `verify_kobold_warren`(灰鐘・巣穴を壊していないこと)。
- `driver_mapeditor_painting` の golden が変わるなら同期して理由を報告に書く。
- 全数走査はしない。

---

## 10. 実機/実感の確認(依頼者)

- PC とスマホで小屋を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。2 択で戦うを選んだあと、大鍋の部屋まで歩くのが長すぎないか。

---

## 11. changelog(index.html を触るので必須)

例:「霧の中の魔女の小屋の戦場を、廃坑と同じ大きな 2 枚(霧の森の小道・魔女の住処)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・報酬・台詞・語り・2 択の仕組みの変更。
- ほかの行き先(2 回目以降は別の依頼書)。
- Codex への新しい絵の依頼(2 枚は決定済み)。
