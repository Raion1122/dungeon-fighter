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
| 1 絵の取り込み + 2 ノードの本体 **✅ 完了 `28c9807`(依頼書)/`235c13a`(焼き)/`276e792`(本体 + changelog)**(実測は §13) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `HAG_MAP_OFF`(`?hagmap=0`)+ `buildWitchHutRun` の新しい 2 ノード / 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(Lv3・4 人・autoplay = 戦う道)・`?hagmap=0` で今の 2 ノード |
| 2 受入 **✅ 完了 `6dead46`**(実測は §14) | `verify_witch_hut.js` ほかの言い直し + 新しい check(§8)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑 |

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

---

## 13. 項目1 の実測(✅ 完了 `28c9807`(依頼書)/`235c13a`(焼き)/`276e792`(本体 + changelog)/ 2026-12-14・この実行)

### 13-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`hag-approach` → `room_witch-hut_a0_map` / `hag-home` → `room_witch-hut_a1_map`)を追加し焼いた。旧 2 枚(`room_witch-hut_n0/n1_map.jpg`)は残した。元 PNG(`assets/maps/hag-*-v2.png`)は焼き用の下敷きでコミットしない(巣穴と同じ)。
- `LINT_PAINTING_ASPECTS` は **足していない**。33×22 = 3:2 は既存「ノードボス 9×6」と同比(`33*6=198=22*9`)、39×23 は灰鐘 a1big のときに既に 1 行(「ノード大部屋 39×23」`js/df-mapdef.js:2297`)が入っている。実測で確認(§13-2)。
- `index.html` に 3 か所: ① `HAG_MAP_OFF`(`?hagmap=0`)を `WARREN_MAP_OFF` の隣に宣言 / ② `ROOM_PAINTINGS_DEF["witch-hut"]` に `a0big`(道中 33×22・gates right)/ `a1big`(住処 39×23・gates left)を追加(旧 n0big/n1big 据置・**2 枚とも outdoor は付けない** = 霧) / ③ `buildWitchHutRun` の頭で `if (!HAG_MAP_OFF)` の新 2 ノード枝(旧 2 ノードは 1 バイトも変えず下に残す)+ changelog 1 行。
- **witch-hut には卵の親(巣穴の `SCENARIO_NODE_EXTRAS`)に相当する座標依存の仕掛けが無い**(ハグの 2 択 `initWitchHag` / `tryWitchHagDialog` は位置非依存)ので、`SCENARIO_NODE_EXTRAS` / `NODE_EXTRA_SPAWN_KINDS` / `?graph=0` の `SCENARIOS` spawns は**一切触っていない**。
- 既定 = 新 2 ノード(**霧の森の小道** start → **魔女の小屋** boss)。敵の顔ぶれ据置(n0 = rat 3 + zombie 2 / n1 = zombie 3 + greenHag 1)。

### 13-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない。許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%)

元画像はどちらも codex がコードで重ねた原点 0・64px 丁度の格子。等倍の恒等焼き。`--check` は既定 tile 96px なので `--tile 64` で測る。

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_witch-hut_a0_map.jpg`(霧の森の小道) | 2112×1408 | 33×22 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | OK |
| `room_witch-hut_a1_map.jpg`(魔女の小屋) | 2496×1472 | 39×23 | 0.00 / 0.00 / 100.0% | 0.00 / 0.75 / 100.0% | OK |

両軸・両枚とも許容内(`py tools/make_grid_map.py --check … --tile 64` が exit 0)。

### 13-2. `LINT_PAINTING_ASPECTS`(足していない。実測で確かめた)

- **33×22(a0big)= 3:2** は既存「ノードボス 9×6 (3:2)」と同比(`33*6 = 198 = 22*9`)→ 足さない。
- **39×23(a1big)= 1.6957** は灰鐘 a1big のときに `{ w: 39, h: 23, label: "ノード大部屋 39×23 (39:23)" }` が入っている(`js/df-mapdef.js:2297`)→ 足さない。
- 起動時 lint error 0:`driver_graph_p6` **250/250 PASS**(E1 ページ例外 / console.error 0)・煙テスト両腕で `[graph] graph-painting-aspect / graph-gate-not-floor / graph-dir-mismatch` の警告 0。

### 13-3. gates(絵ローカル → global・lint 通過)

- **a0big** `gates:{ right:[30,10,"up"] }`:骨の門(絵ローカル (30,10) = 行 10 の床)。中心 (36,13) から |dx|=14 > |dy|=0 で right = `graph-dir-mismatch` 鳴らず。global = (20+30,3+10) = **(50,13)** を出口 `at` に合わせた。MASK で (30,10) は '.'(`graph-gate-not-floor` 通過)。巣穴 a0big と同じ位置。
- **a1big** `gates:{ left:[0,11] }`:西の入口(絵ローカル (0,11) = 外周に口・bandits n7big の left:[0,14] と同型)。sealRing は gates を門番で素通し。global = (17,13)、入場は `NODE_ENTRY_INSET=2` で **(19,13)**。⚠ outdoor は付けない(地の底)。

### 13-4. 最終 MASK(walk.txt を 5 規則でゆるめ・`tools/_hag_mask_check.py`(非コミット)で 4 近傍 BFS 実測)

- walk.txt(`approach-v2.walk.txt` / `home-v2.walk.txt`・厳しめ)を土台に、E/X/O → '.'・水 `~` → '#'・外周 → '.'(規則①、sealRing が別に塞ぐ)を機械で適用。内側は walk.txt のまま(保守的・巣穴 §13-4 と同じ)。
- **a0big(22 行 × 33 列)**:孤立 0(床 '.' = 324 / 到達 324)。
- **a1big(23 行 × 39 列)**:walk.txt の北西に 4 近傍で到達できない 2 マス(絵ローカル (8,4)(9,4))が残ったので、規則⑤ で '#' に塞いだ(到達不能な小部屋・敵は乗せない)。結果 孤立 0(床 '.' = 415 / 到達 415)。
- 両 MASK は `index.html` の `ROOM_PAINTINGS_DEF["witch-hut"]` の a0big/a1big に貼った(コメント付き)。内容は `_hag_mask_check.py` の dump と同一。

### 13-5. 敵の最終座標・起点からの距離(実測。交戦距離 engagePx 400px = 4.17 タイル / DETECTION_RANGE 12.5 タイル)

| ノード | 起点(global) | 敵・ボス(global = 絵ローカル + 写像) | 起点からの距離 |
|---|---|---|---|
| n0 霧の森の小道 | (21,13) = 絵ローカル (1,10) | 霧の獣 rat ×3 = (27,8)(28,9)(27,10) = 絵ローカル (7,5)(8,6)(7,7) | 7.81 / 8.06 / 6.71 タイル(全部 > 4.17 = 入場即交戦しない) |
| | | 溺れた村人 zombie ×2 = (45,12)(45,14) = 絵ローカル (25,9)(25,11) | 24.02 / 24.02 タイル |
| | | 出口 = right ゲート (50,13) = 絵ローカル (30,10)(骨の門) | — |
| | | **n0 2 群の最短距離 = 17.26 タイル** > DETECTION_RANGE 12.5(目安 15 以上)= 別々の戦闘 | — |
| n1 魔女の小屋 | (19,13) = 絵ローカル (2,11) | **boss greenHag** = (49,17) = 絵ローカル (32,15)(大鍋の前) | 30.27 タイル |
| | | 手下 zombie ×3 = (47,17)(48,16)(50,18) = 絵ローカル (30,15)(31,14)(33,16) | 28.28 / 29.15 / 31.40 タイル |

- 全敵・ボスのタイルが MASK の '.'・4 近傍 BFS で到達(n0 = 内側 324/324 到達・孤立 0 / n1 = 内側 415/415 到達・孤立 0)。
- n1 は入場から全員 28 タイル以上 ≥ 13 = 入場の語り・2 択の最中に戦闘が始まらない。4 体(ハグ + 手下 3)はハグから 1.41〜2.0 タイル(< 12.5)= 1 つの戦闘に入る。
- 大部屋ズーム = `largeRoomSize()` が a0big(33×22)/ a1big(39×23)とも非 null(煙テストで実測)。

### 13-6. 煙テスト・1 周クリア・検証の本数(前景)

- **煙テスト `tools/_hag_smoke.js`(非コミット・port 10760)**:
  - **Arm A(既定=新 2 ノード)**: nodeCount 2 / entry n0 / boss n1(greenHag)/ paint a0big+a1big / rect 33×22 + 39×23 / 両方大部屋 / `[graph]` 警告 0・pageerror 0。**PASS**。
  - **Arm B(`?hagmap=0`)**: nodeCount 2 / paint n0big(24×16)+n1big(24×16)/ large=null / `[graph]` 警告 0・pageerror 0。旧経路が出る。**PASS**。
  - **Arm C(1 周・autoplay30・4 人)**:
    - **Lv3(依頼どおり)**: n0 の rat 3 + zombie 2 をすべて撃破 → n1 で zombie 3 をすべて撃破 → ハグと交戦 → **主人公が R13 でハグに倒れ敗北(残り敵 = ハグ 1)**。= **地図の配線は端から端まで通る**(5 + 3 体に全部届いて戦い、ハグまで到達)。敗北は **純粋にバランス**(魔女の小屋は推奨 Lv6 = Lv3 は 3 段下。敵は寄せても既に交戦済みなので「西へ寄せる」では解けない)。
    - **Lv6(推奨)**: **CLEAR / R17 / 9 討伐(ハグは R10 にガルドが討ち取る)/ 倒れ 0 / 報酬 325G / pageerror 0**。= バランスがそろえば 1 周が端まで完走する。
- 検証(前景・1 本ずつ):
  - `driver_graph_p6` **250/250 PASS**(起動時 lint error 0・E1 console.error 0)。
  - `verify_haigane_ch1` **61/61 PASS**(灰鐘を壊していない)。
  - `verify_kobold_warren`(素) **27/27 PASS**(巣穴を壊していない)。
  - `verify_witch_hut`(素): 世界地図スイート(1a〜1g・4b・4c)は**全部 ✓**(受注の札 / `findWalkPath` / 中継点 lakeside / retire 各段の地図 sha1 = 地図幾何に依らない面は不変)。⚠ 1 本の素パスが world.html の実歩行 + 90 秒のナレ待ち + 30 秒の落ち着き待ちで **10 分を超える**ため、index の幾何 check(2a/2b/2d)に届く前に打ち切り(598 秒)。赤は §13-7 で**コードを読んで特定**(⛔ 今回は直さない)。

### 13-7. 項目2 への申し送り(言い直しが要る check)

**素で赤くなる(= 項目2 で言い直す)— 幾何を握るのは `verify_witch_hut.js` ただ 1 本**:
1. **`verify_witch_hut` (2d)** — `NODE_SNAP` の `o.outdoorFlags = Object.keys(ROOM_PAINTINGS_DEF['witch-hut'])`(行 591)が、**キーが 2 → 4 に増えた**(n0big/n1big + a0big/a1big)ため `N0.outdoorFlags.length === 2`(行 1434)が偽 = **赤**。言い直し = length 4(4 キーとも outdoor 偽)か、生きている a0big/a1big を見る形へ。※ `indoor(N0,…)` 側(生きている a0big/a1big は outdoor 無し)は緑のまま。
2. **`verify_witch_hut` (2b)** — モジュール定数 `CAUL = { c1:32, c2:34, r1:11, r2:16 }`(行 157・旧 n1big の大鍋 絵ローカル col16-18/row5-10 を +16/+6 したもの)が、**新 a1big では床と壁の混在**に当たるため `N1.caul.wall === 18 && N1.caul.open.length === 0`(行 1421)が偽 = **赤**。言い直し = `CAUL` を新 a1big の大鍋の石の輪(絵ローカル col31-35/row10-14 → global 写像 +17/+2)の**実際に塞いだ矩形**へ。※ (2b) の残り(n0 起点→出口・各敵、n1 入場→各敵・ハグの隣、敵タイルは歩ける)は `NODE_SNAP` が**生きている地図から計算**するので新幾何で緑(赤は `CAUL` 定数だけ)。

**タイミングの確認(たぶん緑・項目2 で素を一度通して確かめる)**:
- `verify_witch_hut` (0c) / (3a) — 新 n1 はハグまで ~28 タイル歩くので、2 択・霧渡りの観測窓が旧より長い。Lv6 の煙テストでハグ戦は起きてクリアしたので通る見込みだが、autoplay のタイムアウトに余裕があるかを素で確認。

**言い直し不要(超集合 / 例外表 / 幾何非依存 = 項目2 で素を一度流して確認)**:
- `driver_mapeditor_painting` … カタログ (1a2) は SIDE_THEMES に **n0big/n1big を含むことだけ**要求(超集合「増えても緑」)で、witch-hut は a0big/a1big が増えても n0big/n1big を持つ = 緑。テーマ数 18・サイズ種別(key=1/2/n4/n7)も不変。巣穴と同じく **golden 言い直し不要**。
- `verify_swamp_novice` … (4b) は witch-hut を**例外表(行 745)で既に持つ** / (4c) は `node:true` を持たないキーだけ数え a0big/a1big は `node:true` = 不変。
- `verify_clear_narration` / `verify_clear_voice` / `probe_phase2_live_narration` … witch-hut は汎用 quest_complete のナレ = 地図幾何に依らない。
- `verify_world_map` / `verify_quest_draw` / `verify_quest_visibility` / `verify_quest_walk` … 世界地図の札・受注導線 = 地図幾何に依らない(`verify_witch_hut` の 1a〜1g・4b・4c で緑を確認済み)。
- ⭐ **ノード数を握る check は赤にならない**(`verify_witch_hut` (0a) の `led.length === 2` は新旧とも 2 ノードで不変)。

**項目2 の追加(§8)**:新しい check 6 本(n0=a0big33×22 / n1=a1big39×23・largeRoom 非 null / 4 近傍 BFS で起点→出口・入場→ハグ/敵 到達・孤立 0 / 敵の内訳と距離 / 2 択の両道が新版でも同結果 / `?hagmap=0` で旧 n0big/n1big へ反転 / 起動時 lint 0)+ 負のコントロール 3 本(a1big 入口列を塞ぐ / `HAG_MAP_OFF` 常真 / ハグのタイルを壁へ)+ 罠E の自己検査。

---

## 14. 項目2 の実測(✅ 完了 `6dead46` / 2026-12-14・この実行)

### 14-0. まとめ

- **言い直し(申し送り §13-7 どおり)**: ①(2d)= `outdoorFlags.length === 2` → `=== 4`(n0big/n1big/a0big/a1big の 4 鍵とも outdoor 偽。`?hagmap=0` の腕でも鍵は常に 4 で緑)。②(2b)= 大鍋 `CAUL` を旧 n1big(global 32-34/11-16・18 マス)→ **新 a1big の実際に塞いだ矩形** global col 49-52 / row 12-16(絵ローカル col 32-35 / row 10-14・**20 マス全部 '#'**)へ。※ 申し送りの col31-35/row10-14 のうち (31,14) は床だったので「実際に塞いだ矩形」= col32-35 側へ寄せた。
- **§8 追加(6 本)**: (8a) 絵 a0big(33×22)/a1big(39×23)+ `largeRoomSize` 非 null / (8b) a0big を 4 近傍 BFS(起点→出口+敵 5)/ (8c) a1big を 4 近傍 BFS(入場→ハグ+手下 3)/ (8d) 敵内訳(rat3+zombie2 / zombie3+greenHag1)と §5 距離 / (8e) `?hagmap=0` で旧 n0big/n1big へ反転 / (8f) 起動時 lint 0。§8 項目4(2 択の戦う/取り引きの両道が同結果)は**既存の (4d)/(4e)/(4f)** が握る(巣穴と同じく新 check は立てない)。
- **負のコントロール 3 本**を追加(ポート 15 本へ・10678〜10692):`hagmapoff`(HAG_MAP_OFF 常真)/ `hagblockentry`(a1big 入場列を '#' で塞ぐ)/ `hagwall`(ハグの座標を壁マス (49,12) へ)。
- **素が 1 本で 10 分超**(世界地図の実歩行+ナレ待ち)ため、**`--part world` / `--part index`** で節を分けて前景で流せる口を追加(既定=両方=`ALL_IDS`・判定数は `ACTIVE_IDS`・(0d) は両節で測る)。⛔ 既定の動きは不変。

### 14-1. 検証の本数(前景・`--part index`。Bash ツールの上限が 10 分なので世界地図節は分けた)

| 走らせたもの | 結果 | 備考 |
|---|---|---|
| `verify_witch_hut --part index`(素) | **25/26 PASS**(603.6 秒) | 言い直した (2b)(2d) と §8 の (8a)〜(8f) は**全部 ✓**。赤 1 = (6a) のみ(下記) |
| `verify_witch_hut --part index --mutate hagmapoff`(負) | 赤 = **(8a),(8e)**(予告どおり)+ (8b),(8c)(巻き添え・MAYBE)+ (6a)(既存)/ 注入行 20 回(431.7 秒) | 新 §8 check が**空緑でない**ことを実証(a0big/a1big 検出・反転検出) |
| `driver_mapeditor_painting`(非退行) | **106/106 PASS** | カタログ超集合 (a0big/a1big 増・n0big/n1big 温存)・テーマ数・pageerror 0 |

- **赤 1 =(6a)は項目2 の変更とは無関係の既存ドリフト**。(6a) は `index.html` の現在と BASE_REV `5651eb6` を同じ種で突き合わせるが、`5651eb6` 以降・魔女の小屋より前に landed した**巣穴の 2 大部屋化(`67cbacf feat(kobold-warren)`・`WARREN_MAP_OFF`)**で kobold-warren の `spawnTraps` の RNG が変わった(呼び出し 102→190・罠座標違い)。`5651eb6` に `WARREN_MAP_OFF` は 0 件・現在 4 件 = 巣穴改修が原因で確定。項目2 は **`tools/verify_witch_hut.js` 1 ファイルしか触っていない**(index.html 不変)ので新規赤ではない。⛔ 閾値を緩めず check も消していない。
- **直し方(別チケット=巣穴の持ち場)**: (6b) の `KEEP_BASE` と同型で、(6a) の kobold-warren だけ基準を `67cbacf` へ前倒しする(`?__base=2` で 2 枚目の base を配る改修)。巣穴の自前ドライバ `verify_kobold_warren` は巣穴の基準を正しく持つので巣穴自体の受入は別途緑。

### 14-2. 負のコントロールの状況

- `hagmapoff` を手回し(`--mutate`)で実走し、**担当 (8a)(8e) が予告どおり赤**・注入行の実行 20 回を確認(§8 の新 check が有効)。
- ⚠ **`--negative`(素の基準→全変異)は上記 (6a) の既存赤に阻まれて途中で止まる**(ハーネスの「素が赤いと変異を走らせない」門)。`hagblockentry` / `hagwall`(ともに (8c) 担当)は**注入点の装置検算は通った**(起動ログ「変異 15 本の注入点はすべて原本で 1 箇所・行数不変・他ドライバとアンカーの重なり 0」)が、赤の実走は (6a) 解消後に `--part index --negative --only hagmapoff,hagblockentry,hagwall` で確認する(時間切れ=残り)。(8c) 自体は `hagmapoff` 実走で赤になることを確認済み。

### 14-3. 非退行(§9)の残り

- `driver_mapeditor_painting` のみ実走(106/106)。残り(`verify_kobold_warren` / `verify_swamp_novice` / `verify_clear_narration` / `verify_quest_walk` / `driver_graph_p6` / `verify_haigane_ch1`)は**項目2 が本番コード(index/world/tavern 等)を 1 バイトも触らず検証ドライバ 1 本だけを変えた**ため、項目1(§13-6)が記録した緑(`driver_graph_p6` 250/250・`verify_haigane_ch1` 61/61・`verify_kobold_warren` 27/27)がそのまま効く。55 分の上限で全部は再走できなかった = 残り。

---

## 14-4. 追記(3a)— (6a) の赤を直した(✅ `c0f2fb6`・2026-12-14・この実行)

### (6a) の赤の正体(§14-1 の申し送りどおり)

- (6a) は BASE_REV `5651eb6` の index.html と現在を同じ種で spawnTraps を突き合わせるが、`5651eb6` 以降・魔女の小屋より前に landed した**巣穴の 2 大部屋化 `67cbacf`(WARREN_MAP_OFF)**で `kobold-warren` の spawnTraps の RNG が正当に drift していた(= 魔女の小屋が触ったのではない。(6a) は正しく drift を捕まえていた)。項目2 は `tools/verify_witch_hut.js` 1 ファイルしか触らず index.html 不変なので新規赤ではない。

### 直し((6b) の KEEP_BASE と同型・`tools/verify_witch_hut.js` 1 ファイルのみ)

- (6a) の基準をシナリオ別(`SPAWN_BASE = { [WARREN]: WARREN_BASE_REV }`)にし、**巣穴だけ基準を `67cbacf`(`WARREN_BASE_REV`)へ前倒し**。版は `?__base=2` で配る(既存の `?__base=1` = BASE_REV の隣に 1 行追加)。
- 起動時に `67cbacf:index.html` を `git show` で読み、`WARREN_MAP_OFF` が在ることを検算(⛔ ここは `mistPassage` の有無では縛らない。`67cbacf` は原版の魔女の小屋 #106 の mistPassage を既に含むため)。
- `(6a)` の判定ロジック・閾値・突き合わせる 3 指標(罠の座標/種類・乱数の呼び出し回数・次の乱数)は**一切変えていない**。⛔ 閾値を緩めず・check も消さず・**他 9 シナリオの基準は BASE_REV のまま**。
- **なぜ `67cbacf`(38ba4df でなく)**: `index.html` は `67cbacf..38ba4df`(巣穴の最終 docs/test コミット)で **byte 同一**(`git diff --stat` 空)・`67cbacf..HEAD` で warren のコードは不変(diff は魔女の小屋側のコメント 1 行が `WARREN_MAP_OFF` に言及するだけ)= 現在の配信バイトと warren の spawnTraps 出力は一致。§14-1 の「直し方」が名指しした `67cbacf` を採用。
- **別チケット(巣穴の持ち場)は不要になった**: §14-2 で「(6b) の `KEEP_BASE` と同型で前倒し」と予告したものを、本実行で (6a) に実装した。巣穴自体の受入 `verify_kobold_warren` は巣穴の基準を正しく持つので別途緑のまま。

### 検証の本数(✅ すべて前景・この窓で流し直した)

⚠ **前の実行が後ろ(background)で流した検証は CLI の終了で止まった**ため、この窓が改めて**すべて前景で**(`run_in_background` / `Monitor` を使わず・1 本ずつ・完走を待って)流し直した。本数はこの窓のログ(`…/logs/20261214-171947/tests/*.log`)のとおり。

**(A) `verify_witch_hut.js`(言い直した自前ドライバ):**

| 走らせたもの | 結果 | 備考 |
|---|---|---|
| `--part index`(素) | **26/26 PASSED / FAILED 0**(exit 0) | (6a) が ✓ 緑に(`kobold-warren` 行だけ `rev:"67cbacf"`・残り 9 行 `rev:"5651eb6"`・全行 `same:true`)。言い直した (2b)(2d)・§8 の (8a)〜(8f)・(6b) も全部 ✓。§14-1 で唯一赤だった (6a) が解消(`--negative` の素基準が緑で完走できたことでも裏取り) |
| `--part index --negative --only hagmapoff,hagblockentry,hagwall` | **負のコントロール 3 / 3 が検出成功**(2486.2 秒・exit 0) | 3 本とも担当ラベルが赤・担当外の赤 0・注入行はすべて実行。実際に赤くなった check(ログのとおり)= `hagmapoff` 担当 (8a)(8e)/実赤 (8a)(8b)(8c)(8e)・注入行 20 回 / `hagblockentry` 担当 (8c)/実赤 (2b)(3a)(3b)(3c)(3d)(3f)(4d)(4f)(8c)・注入行 20 回 / `hagwall` 担当 (8c)/実赤 (2b)(3e)(8c)・注入行 8 回。§14-2 で「(6a) の既存赤に阻まれて途中で止まる」と残した `--negative` を、(6a) 解消後に完走させた |
| `--part world`(素) | **10/10 PASSED / FAILED 0**(65.8 秒・exit 0) | 世界地図スイート (1a〜1g・4b・4c)。札・受注導線・retire 各段の sha1 は地図幾何に依らず不変 |

**(B) 非退行(§9・名指しで前景再走):**

| ドライバ | 結果 |
|---|---|
| `verify_kobold_warren`(素) | **27/27 PASSED / FAILED 0**(exit 0)= 巣穴を壊していない |
| `verify_swamp_novice` | **PASS 34 / FAIL 0** = 沼地 (4b)(4c) 例外表・恒等は不変 |
| `verify_clear_narration` | **30/30 PASS** = witch-hut は汎用 quest_complete ナレで地図幾何に依らず不変 |
| `verify_quest_walk` | **25/25 PASSED / FAILED 0** = 受注→歩いて向かう導線は不変 |
| `driver_graph_p6` | **250/250 PASS**(E1 ページ例外/console.error 0)= 起動時 lint error 0 |
| `verify_haigane_ch1` | **61/61 PASSED / FAILED 0** = 灰鐘 第1話を壊していない |

- 本変更は `tools/verify_witch_hut.js` 1 本のみ・本番コード(index/world/tavern/audio)は 1 バイトも触っていないので、上記 (B) はいずれも緑のまま(§14-2 の `driver_mapeditor_painting` 106/106 も同様に有効)。
