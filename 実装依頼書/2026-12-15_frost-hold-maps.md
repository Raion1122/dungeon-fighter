# 霜の巨人の砦のマップを廃坑の縮尺へ — 2 部屋(24×16・24×16)を 2 枚(道中 33×22・砦の中 39×23)に

- **起草**: 2026-12-15(計画窓) / **ステータス**: **承認済 2026-12-15**(判断点 J1・J2 はおすすめのまま)
- **依頼者の決定(2026-12-15)**: 戦闘マップ描き直しの 3 回目。絵は **道中 v4(`frost-approach-v4`)と砦の中 v4(`frost-hall-v4`)で採用**。直した所に白く平らな四角が残るが、全体からの描き直しはしない。
- **前例(写す元)**: 消えた積み荷 `実装依頼書/2026-12-15_lost-cargo-maps.md`(`CARGO_MAP_OFF`・`a0big/a1big`)と沈黙の墓所 `実装依頼書/2026-12-15_silent-tomb-maps.md`。⭐ **やり方は積み荷・墓所と同じ**。迷ったら墓所・積み荷の実装と検証の直し方(特にボス戦の駆動・`--part`・変異のアンカーの一意性)を読んで同じ形にする。
- **今の霜の砦**: 依頼書 #107(`buildFrostHoldRun` の 2 ノード・`ROOM_PAINTINGS_DEF["frost-hold"]` の `n0big`/`n1big`)。本件は**部屋の作りだけ**を差し替える。敵の数値・報酬・台詞・語り(`tryFrostHallNarration`)・遺物は変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 項目の割り方(裏実行 2〜3 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 **✅ 完了 `94bd06a`(依頼書)/`1eb4500`(焼き)/`2fd0511`(本体 + changelog)**(実測は §13) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `FROST_MAP_OFF`(`?frostmap=0`)+ `buildFrostHoldRun` の新しい 2 ノード / 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(Lv3・4 人・autoplay)・`?frostmap=0` で今の 2 ノード |
| 2 受入 | `verify_frost_hold.js` ほかの言い直し + 新しい check(§8)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑 |

---

## 1. 目的

1. 霜の巨人の砦の戦闘マップを、廃坑・灰鐘・巣穴・小屋・墓所・積み荷と同じ縮尺・描き込みにする。
2. 話の流れ「雪の峠のふもと → 大岩に潰された荷車と雪崩の跡(道が北と南に分かれる)→ 砦の門 → 中庭」「詰め所 → 凍った廊下 / 奪った荷の倉 → 冬狼の寝床 → 玉座の大広間」を、**道中 1 枚 + 砦の中 1 枚**で見せる。
3. 旧 2 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `86ba9ea` で見た目安)

- `buildFrostHoldRun`: n0 雪の峠道 `[6,16,21,39]`(24×16)・n1 氷の砦の大広間 `[6,16,21,39]`(24×16)。`p6Node` 型・id は n0/n1。出口 `{to:"n1",dir:"right",at:[39,13],hint:null}`。
  - n0 slots: orcGrunt ×2 + orcArcher ×2(1 つの戦闘)。n1 slots: winterWolf ×1 + boss `frostGiant`(⚠ 巨人の体は縦 1×3 マス = 立つタイルとその上下が '.' であること)。
- `ROOM_PAINTINGS_DEF["frost-hold"]` = `n0big`(`outdoor: true`・`sealRing`)/ `n1big`(`outdoor` 無し)。新版も同じ: **`a0big` に `outdoor: true`、`a1big` には付けない**。テーマ `frost-hold`(非屋外・⛔ FIELD_THEMES に入れない)。
- `tryFrostHallNarration`(ボスノードに入ったとき 1 回の語り)は位置に依らない = 変えない。
- `NODE_EXTRA_SPAWN_KINDS`(`t["frost-hold"] = { n0: ["search","loot"], n1: ["search"] }`)・罠(雪崩・凍った床)・`ROAD_CHEST_GOLD`・`SCENARIO_NARRATIONS`・`?graph=0` 用の `SCENARIOS` の spawns・遺物・`checkDungeonClear` = 変えない。罠と宝箱の置き場が座標を握っていないかを名前で確かめる。
- ほかの行き先が frost-hold の絵・マスクを借りていないか(計画窓の grep では `p6Node(..., "frost-hold", ...)` は `buildFrostHoldRun` の 2 つだけ)を名前で確かめる。
- `frost-hold` を参照する tools(計画窓の grep・misty-manor と合わせた一覧): `verify_frost_hold` / `driver_mapeditor_painting` / `make_grid_map.py` / `probe_display_check` / `probe_phase2_live_narration` / `verify_clear_chests` / `verify_clear_narration` / `verify_clear_voice` / `verify_dragon_fold` / `verify_party_four` / `verify_quest_draw` / `verify_quest_visibility` / `verify_quest_walk` / `verify_world_map` / `verify_silent_tomb` / `verify_lost_cargo` / `verify_witch_hut` / `verify_kobold_warren` / `verify_swamp_novice` / `verify_tower_mother` ほか。⭐ このうち**座標・rect・n0big/n1big・ノード数**を握っているものだけが言い直しの対象。⚠ 墓所・積み荷で起きた「遠いボスに戦闘が届かない」「同じ rect・同じ INSET で `paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` の行が完全一致して変異アンカーが二重一致する」は、霜の砦でも起きる。着手時に `verify_*` の変異アンカーが一意かを先に確かめる。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行: `"frost-approach"`(src `r"..\assets\maps\frost-approach-v4.png"`・out `"room_frost-hold_a0_map"`・cells (33,22))/ `"frost-hall-big"`(src `r"..\assets\maps\frost-hall-v4.png"`・out `"room_frost-hold_a1_map"`・cells (39,23))。phase (0,0)・period (64.000,64.000)・tile 64。積み荷の 2 行の書き方に合わせる。⛔ 既存の行は変えない |
| `assets/` | 焼き上がり `room_frost-hold_a0_map.jpg` / `room_frost-hold_a1_map.jpg`(旧 2 枚は消さない) |
| `index.html` | `FROST_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["frost-hold"]` に `a0big`・`a1big` を足す(旧 2 キーはそのまま)/ `buildFrostHoldRun` の頭で `if (!FROST_MAP_OFF) { …新しい 2 ノード… }`、その下は今の 2 ノードのまま / changelog |
| `tools/verify_frost_hold.js` ほか | §8・§9 |

⛔ **触らない**: 旧 2 ノードの中身・旧 `n0big/n1big` と旧 jpg 2 枚・`buildScenarioRun` の振り分け行・`ENEMY_TYPES` の数値・`SCENARIOS["frost-hold"]` の報酬と台詞・語り・`tryFrostHallNarration`・遺物・`checkDungeonClear`・`tavern.html`・`world.html`・`audio.js`・`js/map-walk.js`・`js/npc-crowd.js`・`js/handout-cards.js`・`js/df-mapdef.js`。

---

## 4. 地図 — 格子の検算 → 焼き付け → MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/frost-approach-v4.png`(2112×1408・33×22)/ `frost-hall-v4.png`(2496×1472・39×23)。どちらも `-nogrid` 版あり。格子は原点 (0,0)・64.000px。
- **焼き**: 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- **MASK の下書き**(計画窓の通り抜け確認の表・厳しめ): `C:\Users\PC_User\AppData\Local\df-duet\notes\frost-hold-maps\approach-v4.walk.txt` / `hall-v4.walk.txt`。2×2 の駒で入口 → 出口・開けた場所まで届くことは確認済み。5 規則(墓所・積み荷と同じ)でゆるめて書き直す。
  - 道中: 西の端 (0,10)〜(0,11) が入口。峠のふもとの空き地 (5,11) → 潰れた荷車(列 8〜14・行 7〜13 = 塞ぐ)を北の道(行 4〜8)か南の道(行 12〜16)で回る → 分かれ道の合流 (17,10) → 開いた門(列 21〜24・行 9〜11)→ 中庭 (27,10) → 東の砦の口 (31,10)〜(31,11) が出口。岩・城壁・門扉・井戸・武器掛け・樽は塞ぐ。⚠ 道に白く平らな四角が残るが、絵の上は床(依頼者の判断で採用)。
  - 砦の中: 西の門 (0,9)〜(0,11) が入口。中央の通り(行 9〜11・列 0〜34)・北の凍った廊下(行 4〜5・列 9〜26)・南の倉と冬狼の寝床(列 9〜26・行 12〜20)→ 寝床から大広間への口 (27,15〜17)→ 玉座の大広間(列 28〜35)。玉座と青い火の火鉢(大広間の東の壁ぎわ・列 35〜37)・柱 4 本・木箱・樽・長机は塞ぐ。
- **gates**(絵ローカル): 道中 `a0big` = 右の出口(行 10〜11 のあたり)/ 砦の中 `a1big` = `left:[0,11]` のあたり。⚠ lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通る値に合わせる。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は廃坑・灰鐘・巣穴・小屋・墓所・積み荷と同じ: **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 砦の中 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「雪の峠道」(start) | n1「氷の砦の大広間」(boss) |
|---|---|---|
| 絵 | `a0big`(道中 v4・`outdoor: true`) | `a1big`(砦の中 v4) |
| 起点 | 西の端 絵ローカル (2,10) → global (22,13)(`start` を明示) | 左ゲート (0,11) → global (17,13)、`NODE_ENTRY_INSET` で (19,13) |
| 敵 | 巨人に雇われたオーク 4 = 分かれ道の合流のあたり。前にオーク兵 orcGrunt ×2(絵ローカル (16,9)・(17,12) 付近)、後ろにオーク弓兵 orcArcher ×2((20,9)・(21,11) 付近)。1 つの戦闘 | 霜の巨人 `frostGiant` = 玉座の手前(絵ローカル (33,11) 付近。⚠ (33,10)〜(33,12) が '.')。冬狼 winterWolf ×1 = 巨人の左前((31,9) 付近) |
| 出口 | 東の砦の口 → n1(`dir:"right"`・at = gate の global・hint は今と同じ null) | `[]` |

- 敵の数と顔ぶれは今と同じ(n0 = orcGrunt 2 + orcArcher 2 / n1 = winterWolf 1 + frostGiant 1)。ノード名は今のまま(雪の峠道 / 氷の砦の大広間)。
- ⭐ 距離の決まり: 起点から最初の群れまで 5 タイル以上(目安 11〜15)/ n0 の 4 体は 1 つの戦闘に入る / n1 は冬狼・巨人まで入場から 13 タイル以上(入場の語りの最中に戦闘が始まらない)。n1 の 2 体は 1 つの戦闘に入る。⚠ 巨人は入場から約 30 タイルと遠い = 墓所・積み荷と同じ「遠いボスに戦闘が届かない」の駆動の直しが要る。
- ⚠ 座標は目安。MASK の `.` に乗ること・距離を実測で合わせる。`p6Node` は rect・`paint`・`density:0`・`start` を全部明示する。

---

## 6. イベント

- 入口の語りとボスノードの語り(`tryFrostHallNarration`)は位置に依らない = 付け替え無し。罠と宝箱が座標を握っていれば報告に書く(今回は付け替えない)。

---

## 7. 撤退スイッチ

- **`?frostmap=0`** — 今の 2 ノード(24×16 ×2)に戻す。`FROST_MAP_OFF` を `CARGO_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。分岐は `buildFrostHoldRun` の頭だけ。旧経路は 1 バイトも書き換えない。
- ⚠ 宿から入るので、URL のスイッチは index.html へは自動で渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — `tools/verify_frost_hold.js` の言い直しと追加

- **言い直し**: rect・ノードの絵(n0big/n1big)・敵のタイル・出口の at・ボス戦の駆動(巨人が入場から遠い)を握っている check を、既定 = 新版の値へ。`?frostmap=0` の腕では今の値のまま緑。変異アンカーは行を変えずに残し、**原本で 1 か所だけに一致する**ことを確かめる。
- **追加(既定 = 新版)**:
  1. n0 の絵が `a0big`(33×22・`outdoor` 付き)・n1 が `a1big`(39×23・`outdoor` 無し)で、`largeRoomSize()` が両方で非 null。
  2. MASK を 4 近傍 BFS: 起点 → 出口、n1 の入場 → 巨人・冬狼の全タイルに届く。孤立 0。巨人の立つタイルの上下が '.'。
  3. 敵の内訳が今と同じで、§5 の距離の決まりを満たす。
  4. `?frostmap=0` で 2 ノード・旧 `n0big/n1big` に戻る(両腕の反転で測る)。
  5. 起動時 lint error 0。
- **負のコントロール**(`--negative`・予告の赤が欠けたら exit 1): 例 = a1big の MASK で入口の列を塞ぐ / `FROST_MAP_OFF` を常に真にする / 巨人のタイルの上を壁のマスにする。罠E の自己検査を入れる。
- 1 本が 10 分を超えるなら、墓所・積み荷と同じ `--part` で分けて流せるようにする。

---

## 9. 言い直しが要る既存の検証・非退行(名指しで前景で流す)

- `verify_frost_hold` / `driver_mapeditor_painting` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_lost_cargo` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1`(積み荷・墓所・小屋・巣穴・灰鐘を壊していないこと)。
- `driver_mapeditor_painting` の golden が変わるなら同期して理由を報告に書く。
- 全数走査はしない。

---

## 10. 実機/実感の確認(依頼者)

- PC とスマホで霜の砦を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。道の白い四角が気にならないか。巨人(縦 3 マス)が玉座の前で収まって見えるか。

---

## 11. changelog(index.html を触るので必須)

例:「霜の巨人の砦の戦場を、廃坑と同じ大きな 2 枚(雪の峠と砦の門・砦の中と玉座の大広間)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・報酬・台詞・語り・遺物の変更。
- 霧の湖畔の廃屋敷(別の依頼書 `2026-12-15_misty-manor-maps.md`。同じ 3 回目。実装は霜の砦の後)。
- Codex への新しい絵の依頼(2 枚は決定済み)。

---

## 13. 項目1 の実測(✅ 完了 `94bd06a`(依頼書)/`1eb4500`(焼き)/`2fd0511`(本体 + changelog)・2026-12-15・この実行)

### 13-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`frost-approach` → `room_frost-hold_a0_map`(33×22)/ `frost-hall-big` → `room_frost-hold_a1_map`(39×23))を追加し焼いた。旧 2 枚(`room_frost-hold_n0/n1_map.jpg`)は残した。元 PNG は codex1(`frost-approach-v4.png` 2112×1408 / `frost-hall-v4.png` 2496×1472・どちらも 64 の整数倍)で、`SRC_DIR`(`~/Desktop/codex1/maps`)+ `src`(`..\assets\maps\…`)が codex1 の assets へ解くので**コピー不要・コミットしない**。既存の行(frost-pass / frost-hall・積み荷・難破船ほか)は変えていない。`LINT_PAINTING_ASPECTS` は足していない(33×22=3:2・39×23 は既存)。
- `index.html` に 3 か所: ① `FROST_MAP_OFF`(`?frostmap=0`)を `CARGO_MAP_OFF` の隣に宣言 / ② `ROOM_PAINTINGS_DEF["frost-hold"]` に `a0big`(道中 33×22・**outdoor: true**・gates right 31,10)/ `a1big`(砦の中 39×23・**outdoor 無し**・gates left 0,11)を追加(旧 n0big/n1big 据置)/ ③ `buildFrostHoldRun` の頭で `if (!FROST_MAP_OFF)` の新 2 ノード枝(旧 2 ノードは 1 バイトも変えず下に残す)+ changelog 1 行。
- 既定 = 新 2 ノード(**雪の峠道** start → **氷の砦の大広間** boss)。ノード名は旧名のまま。敵の顔ぶれ据置(n0 = orcGrunt 2 + orcArcher 2 / n1 = winterWolf 1 + frostGiant 1)。
- 他の行き先は frost-hold の絵・マスクを借りていない(grep で `p6Node("frost-hold", …)` は `buildFrostHoldRun` の 2 つだけ)= `FROST_MAP_OFF` は 1 本道。

### 13-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない。許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%)

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_frost-hold_a0_map.jpg`(道中・frost-approach-v4) | 2112×1408 (0.80 MB) | 33×22 | 0.00 / 0.00 / 100.0% | 0.00 / 0.00 / 100.0% | **OK** |
| `room_frost-hold_a1_map.jpg`(砦の中・frost-hall-v4) | 2496×1472 (0.95 MB) | 39×23 | 0.00 / 0.00 / 100.0% | 0.00 / 0.00 / 100.0% | **OK** |

- ⭐ 積み荷の a0 で起きた「密な描き込みに comb-fit が吸われる偽陰性」は**起きなかった**(v4 の 2 枚は格子線が強く、恒等焼きで縦横とも drift 0.00 / 位相 0.00 / score 100%)。`verify_frost_hold (2a)` も a0/a1 の jpg を `make_grid_map --check` して縦横 OK。

### 13-2. gates(絵ローカル → global・lint 通過)

- **a0big** `gates:{ right:[31,10,"up"] }`:東の砦の口(絵ローカル (31,10) = 行 10 の床・walk の X)。中心 (36,13) から |dx|=15 > |dy|=0 で right = `graph-dir-mismatch` 鳴らず。global = (20+31,3+10) = **(51,13)** を出口 `at` に合わせた。MASK で (31,10) は '.'(`graph-gate-not-floor` 通過)。
- **a1big** `gates:{ left:[0,11] }`:西の門(絵ローカル (0,11) = 外周に口・walk の E)。sealRing は gates を門番で素通し。global = (17,13)、入場は `NODE_ENTRY_INSET=2` で **(19,13)**。⚠ outdoor は付けない(砦の中)。

### 13-3. 最終 MASK(walk.txt v4 を 5 規則でゆるめ・`tools/_frost_mask.py`(非コミット)で 4 近傍 BFS 実測)

- walk.txt(`approach-v4.walk.txt` 33×22 / `hall-v4.walk.txt` 39×23・厳しめ)を土台に、5 規則(① 外周 → '.'(sealRing が別に塞ぐ)/ ② E/X/O → '.' / ③ 水 `~` → '#'(霜には無い)/ ④ 内側は walk.txt のまま / ⑤ 到達不能な '.' → '#')を機械で適用。両 walk.txt とも全行が規定長。
- **a0big(22 行 × 33 列)**:規則⑤前 床 '.' 214 / 到達 209 / 孤立 5(北東の袋小路 (27,2)(28,2)(29,2)(25,4)(25,5))→ 規則⑤ で '#' 化 → **孤立 0(床 209/209 到達)**。
- **a1big(23 行 × 39 列)**:規則⑤前 床 '.' 378 / 到達 365 / 孤立 13(経路外の小部屋)→ 規則⑤ で '#' 化 → **孤立 0(床 365/365 到達)**。
- 起点/入場・全敵・出口・巨人の 3 タイルがすべて MASK の '.' かつ BFS 到達(下表)。`verify_frost_hold (2b)` の本番 aStar でも `wall:[]`・`giantBody` の 3 タイル `wall:0`。

### 13-4. 敵の最終座標・起点/入場からの距離(実測。melee 交戦距離 ≈ 4.17 タイル / DETECTION_RANGE 12.5 タイル)

写像: a0big = 絵ローカル + (20,3) / a1big = 絵ローカル + (17,2)。

| ノード | 起点(global) | 敵・ボス(global) | 起点/入場からの距離 |
|---|---|---|---|
| n0 雪の峠道 | (22,13) = 絵ローカル (2,10)(`start` 明示) | オーク兵 orcGrunt ×2 = (36,12)(37,15) = 絵ローカル (16,9)(17,12) | 14.04 / 15.13(> 4.17・> 12.5 = 入場即交戦しない) |
| | | オーク弓兵 orcArcher ×2 = (40,12)(41,14) = 絵ローカル (20,9)(21,11) | 18.03 / 19.03 |
| | | 出口 = right ゲート (51,13) = 絵ローカル (31,10)(砦の口) | — |
| | | **n0 4 体の最大ペア距離 = 5.39 タイル** < 12.5 = 1 つの戦闘 | — |
| n1 氷の砦の大広間 | 入場 (19,13) = 絵ローカル (2,11)(左ゲート + INSET) | **boss frostGiant** = (50,13) = 絵ローカル (33,11)(玉座の手前) | **31.0** |
| | | 冬狼 winterWolf ×1 = (48,11) = 絵ローカル (31,9)(巨人の左前) | **29.07** |
| | | 巨人の縦 1×3 = (50,12)(50,13)(50,14) = 絵ローカル (33,10)(33,11)(33,12) すべて '.' | — |

- n1 は入場から全員 29 タイル以上 ≥ 13 = 入場の語り(`tryFrostHallNarration`)の最中に戦闘が始まらない。2 体(巨人 + 冬狼)は 2.83 タイル(< 12.5)= 1 つの戦闘に入る。巨人の縦 1×3 タイルが全部 '.'(`verify_frost_hold (2b)` の `giantBody wall:0` で実測)。
- ⚠⚠ 巨人は入場から 31 タイルと遠い = 墓所・積み荷と同じ「遠いボスに戦闘が届かない」懸念があるが、`verify_frost_hold` 自体の (3a)〜(3i) は**巨人へ直接ワープする probe** で岩投げ・冷気の息・耐性をすべて緑に実測(= 巨人は到達可能で戦える)。end-to-end の **Lv3・4 人・autoplay 1 周クリア**(autoplay が 31 タイル先の巨人まで歩いて交戦し切るか)は本実行では未実施 = **項目2 の申し送り**(墓所 `8842a2d` / 積み荷 (3a-3d) と同型のボス戦駆動の直しが要る可能性)。

### 13-5. 検証(前景・1 本ずつ)

- **`tools/_frost_smoke.js`(非コミット・port 10707)= 両腕のノード構造 PASS**:
  - **Arm A(既定)**: 2 ノード / n0 `a0big` rect [3,20,24,52] → n1 `a1big` rect [2,17,24,55] / 出口 right@[51,13]。pageerror 0(資源 404 の console 行が 1 件出るが pageerror ではない = (0c) が別途 pageerror 0 を保証)。
  - **Arm B(`?frostmap=0`)**: 2 ノード / 旧 `n0big`(rect [6,16,21,39])→ 旧 `n1big` へ**反転**・frostGiant 健在・pageerror 0。
  - ⚠ smoke の「boss/敵 NG」は smoke が `mapDef.enemies` という**無い欄**を読んだ偽陰性(slots/boss は別欄)。敵の内訳は `verify_frost_hold (0a)` が台帳と実体で**正しく緑**(n0 = オーク / n1 = frostGiant 1 + winterWolf 1)。
- **`verify_frost_hold.js`(素) = 26/28 PASSED**(124.2 秒・port 10690・exit 1)。赤 2 本は項目2 の言い直し対象(§13-6):
  - 成功した肝: **(0c)** 起動 38 回 pageerror 0(= **lint error 0**)/ **(2a)** a0/a1 jpg の `--check` 縦横 OK / **(2b)** 本番 aStar で n0 起点→出口 35 ホップ・各敵到達・`wall:[]`・n1 の巨人の体 3 タイル `wall:0` / **(0a)** 2 ノード・slots ⊆ 4 型・n1 = frostGiant 1 + winterWolf 1 / **(4a)** 開幕 4 行・大広間の語り 1 回 / **(3a)〜(3i)** 岩投げ・冷気の息・Recharge・冷気完全耐性すべて緑。

### 13-6. 項目2 への申し送り(⛔ 今回は直さない)

**(A) `verify_frost_hold.js`(素で赤い 2 本 — 言い直し対象。地図の欠陥ではない):**
1. **(2d) 霧**:旧 n0big/n1big の paint を握る check。実測は `a0big outdoor=true`(out0 rooms:1)/ `a1big outdoor=無し`(out1 rooms:0・暗幕が効く)で**両方とも設計どおり**だが、check が旧キーの live paint を見るため赤。言い直し = 既定 = 新版(a0big 屋外 / a1big 屋内)の値へ(`?frostmap=0` 腕では旧値のまま緑)。
2. **(6a) spawnTraps 基準**:赤は `kobold-warren / lost-cargo / silent-tomb / witch-hut` の 4 本だけ(`same:false`)= 巣穴・積み荷・墓所・小屋の縮尺化(本件より前)で RNG が正当に drift したもの。**frost-hold 自身の 7 シナリオは `same:true`(= 本件は新規 drift 0)**。言い直し = (6a) の比べる基準を本体コミット `2fd0511`(または各縮尺化の版)へ前倒し(積み荷 §15-3・巣穴・墓所でやった形と同型・閾値は緩めず)。

**(B) 変異アンカーの二重一致(⚠ 項目2 で verify_frost_hold に mutation を足すときに使ってはいけない共有行):**
- `paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` … **4 か所**(lost-cargo / silent-tomb / witch-hut / **frost-hold**)。
- `paint: "a0big", density: 0, start: { tx: 22, ty: 13 },` … **2 か所**(lost-cargo / **frost-hold**・tx:22 が同じ)。
- ⭐ frost-hold 固有の一意アンカー(count 1)= `const a1 = p6Node("frost-hold", "frost-hold", "n1", "氷の砦の大広間", [2, 17, 24, 55]` / `const a0 = p6Node("frost-hold", "frost-hold", "n0", "雪の峠道", [3, 20, 24, 52]` / `boss: [50, 13, "frostGiant"],`。

**(C) §8 の追加 check(a0big 33×22 / a1big 39×23・largeRoom 非 null / 4 近傍 BFS / 敵の内訳と §5 距離 / `?frostmap=0` 反転 / 巨人のタイルの上下 '.' / 起動時 lint 0)+ 負のコントロール 3 本 + 罠E** = 未実装(項目2)。

**(D) §9 の名指し非退行**(`driver_mapeditor_painting` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_lost_cargo` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1`)= 本実行では未走(時間)= 項目2 で前景で流す。

**(E) end-to-end の Lv3・4 人・autoplay 1 周クリア** = 未実施(§13-4 の「遠いボス」懸念の実地確認)。
