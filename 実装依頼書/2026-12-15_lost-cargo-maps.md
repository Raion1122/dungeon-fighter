# 消えた積み荷のマップを廃坑の縮尺へ — 2 部屋(24×16・24×16)を 2 枚(道中 33×22・祠 39×23)に

- **起草**: 2026-12-15(計画窓) / **ステータス**: **承認済 2026-12-15**
- **依頼者の決定(2026-12-15)**: 戦闘マップ描き直しの 2 回目。絵は **道中 v4(`cargo-approach-v4`)と祠 v6(`cargo-shrine-v6`)で採用**。「墓所の差し替えが終わったら、積み荷(道中 v4 と祠 v6)のゲームへの差し替えに進めてください」。
- **前例(写す元)**: 沈黙の墓所 `実装依頼書/2026-12-15_silent-tomb-maps.md`(`TOMB_MAP_OFF`・`a0big/a1big`)と、霧の中の魔女の小屋 `実装依頼書/2026-12-14_witch-hut-maps.md`。⭐ **やり方は墓所と同じ**。迷ったら墓所の実装と検証の直し方(特にボス戦の駆動・`--part`・変異のアンカーの一意性)を読んで同じ形にする。
- **今の積み荷**: 依頼書 #104(`buildLostCargoRun` の 2 ノード・`ROOM_PAINTINGS_DEF["lost-cargo"]` の `n0big`/`n1big`)。本件は**部屋の作りだけ**を差し替える。敵の数値・報酬・台詞・語り・遺物は変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 項目の割り方(裏実行 2〜3 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `CARGO_MAP_OFF`(`?cargomap=0`)+ `buildLostCargoRun` の新しい 2 ノード / 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(Lv3・4 人・autoplay)・`?cargomap=0` で今の 2 ノード・沈没船が今のまま |
| 2 受入 | `verify_lost_cargo.js` ほかの言い直し + 新しい check(§8)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑 |

---

## 1. 目的

1. 消えた積み荷の戦闘マップを、廃坑・灰鐘・巣穴・小屋・墓所と同じ縮尺・描き込みにする。
2. 話の流れ「夜の波止場 → 荷捌きの広場 → 港の倉庫 → 床の穴と梯子 → 地下水道 → 汚水の水路の橋 → 祭壇の間」を、**道中 1 枚 + 祠 1 枚**で見せる。
3. 旧 2 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `996b9a4` で見た目安。墓所の差し替えが入った後の main で測り直す)

- `buildLostCargoRun`: n0 港の倉庫 `[6,16,21,39]`(24×16)・n1 地下水道の祠 `[6,16,21,39]`(24×16)。`p6Node` 型・id は n0/n1。出口 `{to:"n1",dir:"right",at:[39,13],hint:null}`。
  - n0 slots: rat ×3(積み荷の山のあいだ)+ zombie ×2(床の穴の前)。n1 slots: zombie ×1 + plagueFrog ×2 + boss `plaguePriest`。
- `ROOM_PAINTINGS_DEF["lost-cargo"]` = `n0big`/`n1big`(どちらも `outdoor` 無し。新版も**付けない**)。テーマ `lost-cargo`(非屋外・⛔ FIELD_THEMES に入れない)。
- ⚠ **近海の難破船(`buildSeaWreckRun`)**は、もとは themeId `lost-cargo` と絵を借りていた。今は自分の絵(`ROOM_PAINTINGS_DEF["sea-wreck"]`)を持ち、盤面(rect・敵タイル・入場・出口)は旧 `buildLostCargoRun` と同値。⛔ `buildSeaWreckRun`・`ROOM_PAINTINGS_DEF["sea-wreck"]`・旧 `n0big/n1big`・旧 jpg 2 枚は 1 バイトも変えない。`CARGO_MAP_OFF` は難破船に効かせない。実装窓は、ほかに lost-cargo の絵・マスクを借りているものが無いかを名前で確かめる。
- `NODE_EXTRA_SPAWN_KINDS`(`t["lost-cargo"] = { n0: ["search","loot"], n1: ["search"] }`)・`ROAD_CHEST_GOLD`・`SCENARIO_NARRATIONS`・`?graph=0` 用の `SCENARIOS` の spawns・遺物 `relic-lost-cargo`・`checkDungeonClear` = 変えない。
- `lost-cargo` を参照する tools(計画窓の grep): `verify_lost_cargo` / `driver_mapeditor_painting` / `verify_swamp_novice` / `verify_clear_narration` / `verify_clear_voice` / `probe_phase2_live_narration` / `verify_quest_walk` / `verify_quest_draw` / `verify_quest_visibility` / `verify_world_map` / `verify_silent_tomb` / `verify_witch_hut` / `make_grid_map.py` / `make_sea_wreck_maps.py`。⭐ このうち**座標・rect・n0big/n1big・ノード数**を握っているものだけが言い直しの対象。⚠ 墓所の差し替えで、ボス戦の駆動(遠いボスに戦闘が届かない)と、変異のアンカーの二重一致(同じ rect・同じ INSET で `paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` の行が完全一致する)が起きた。積み荷でも同じことが起きるので、着手時に `verify_*` の変異アンカーが一意かを先に確かめる。
- A2 の入口イベント・`registerNodeEvent` で lost-cargo の座標を握るものが無いことを名前で確かめる。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行: `"cargo-approach"`(src `r"..\assets\maps\cargo-approach-v4.png"`・out `"room_lost-cargo_a0_map"`・cells (33,22))/ `"cargo-shrine-big"`(src `r"..\assets\maps\cargo-shrine-v6.png"`・out `"room_lost-cargo_a1_map"`・cells (39,23))。phase (0,0)・period (64.000,64.000)・tile 64。墓所の 2 行の書き方に合わせる。⛔ 既存の積み荷・難破船の行は変えない |
| `assets/` | 焼き上がり `room_lost-cargo_a0_map.jpg` / `room_lost-cargo_a1_map.jpg`(旧 2 枚は消さない) |
| `index.html` | `CARGO_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["lost-cargo"]` に `a0big`・`a1big` を足す(旧 2 キーはそのまま)/ `buildLostCargoRun` の頭で `if (!CARGO_MAP_OFF) { …新しい 2 ノード… }`、その下は今の 2 ノードのまま / changelog |
| `tools/verify_lost_cargo.js` ほか | §8・§9 |

⛔ **触らない**: 旧 2 ノードの中身・旧 `n0big/n1big` と旧 jpg 2 枚・`buildSeaWreckRun` と難破船の絵・`buildScenarioRun` の振り分け行・`ENEMY_TYPES` の数値・`SCENARIOS["lost-cargo"]` の報酬と台詞・語り・遺物・`checkDungeonClear`・`tavern.html`・`world.html`・`audio.js`・`js/map-walk.js`・`js/npc-crowd.js`・`js/handout-cards.js`・`js/df-mapdef.js`。

---

## 4. 地図 — 格子の検算 → 焼き付け → MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/cargo-approach-v4.png`(2112×1408・33×22)/ `cargo-shrine-v6.png`(2496×1472・39×23)。どちらも `-nogrid` 版あり。格子は原点 (0,0)・64.000px。
- **焼き**: 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- **MASK の下書き**(計画窓の通り抜け確認の表・厳しめ): `C:\Users\PC_User\AppData\Local\df-duet\notes\lost-cargo-maps\approach-v4.walk.txt` / `shrine-v6.walk.txt`。2×2 の駒で入口 → 出口・開けた場所まで届くことは確認済み。5 規則(墓所・小屋と同じ)でゆるめて書き直す。
  - 道中: 西の桟橋の付け根 (1,10) が入口(海・小舟・杭は塞ぐ)。桟橋の空き地 (5,10) → 荷捌きの広場 (14,10) → 倉庫の中 → 床の穴と梯子 (28,10) が出口。木箱・樽・滑車・倉庫の壁は塞ぐ。⚠ 南の角(列 10〜15・行 12〜15 のあたり)は幅が約 1.3 マスと狭い(北の道は 2 マス以上)。
  - 祠: 西の端の格子戸 (0,11) が入口。西の広間 → 北の橋(行 7〜8)・南の橋(行 14〜15)で汚水の水路(列 9〜11)を渡る → 中央の広間 → 弧の壁の開口(列 24・行 9〜13)→ 丸い間 → 祭壇の前 (31,11)。水路は `~`(塞ぐ)。祭壇(列 33〜37・行 8〜13)・燭台の柱・崩れた煉瓦・木箱・樽・麻袋は塞ぐ。
- **gates**(絵ローカル): 道中 `a0big` = 右の出口(床の穴・行 10 のあたり)/ 祠 `a1big` = `left:[0,11]`。⚠ lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通る値に合わせる。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は廃坑・灰鐘・巣穴・小屋・墓所と同じ: **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 祠 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「港の倉庫」(start) | n1「地下水道の祠」(boss) |
|---|---|---|
| 絵 | `a0big`(道中 v4) | `a1big`(祠 v6) |
| 起点 | 桟橋の付け根 絵ローカル (2,10) → global (22,13)(`start` を明示) | 左ゲート (0,11) → global (17,13)、`NODE_ENTRY_INSET` で (19,13) |
| 敵 | ネズミ rat ×3 = 桟橋の空き地(絵ローカル (7,9)・(7,11)・(8,10) 付近)。ゾンビ zombie ×2 = 倉庫の床の穴の前(絵ローカル (25,9)・(25,11) 付近) | 疫病の司祭 `plaguePriest` = 祭壇の前(絵ローカル (31,11) 付近)。手下 = ゾンビ ×1 (28,11)・巨大ガエル plagueFrog ×2 (29,9)・(29,13) 付近 |
| 出口 | 床の穴 → n1(`dir:"right"`・at = gate の global・hint は今と同じ null) | `[]` |

- 敵の数と顔ぶれは今と同じ(n0 = rat 3 + zombie 2 / n1 = zombie 1 + plagueFrog 2 + plaguePriest 1)。ノード名は今のまま(港の倉庫 / 地下水道の祠)。
- ⭐ 距離の決まり: 起点から最初の群れまで 5 タイル以上 / n0 の 2 群の最短は 12.5 超(目安 17)/ n1 は手下・司祭まで入場から 13 タイル以上(入場の語りの最中に戦闘が始まらない)。n1 の 4 体は 1 つの戦闘に入る。
- ⚠ 座標は目安。MASK の `.` に乗ること・距離を実測で合わせる。`p6Node` は rect・`paint`・`density:0`・`start` を全部明示する。

---

## 6. イベント

- 入口の語りは位置に依らない = 付け替え無し。

---

## 7. 撤退スイッチ

- **`?cargomap=0`** — 今の 2 ノード(24×16 ×2)に戻す。`CARGO_MAP_OFF` を `TOMB_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。分岐は `buildLostCargoRun` の頭だけ。旧経路は 1 バイトも書き換えない。難破船には効かせない。
- ⚠ 宿から入るので、URL のスイッチは index.html へは自動で渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — `tools/verify_lost_cargo.js` の言い直しと追加

- **言い直し**: rect・ノードの絵(n0big/n1big)・敵のタイル・出口の at・ボス戦の駆動(司祭が入場から遠い)を握っている check を、既定 = 新版の値へ。`?cargomap=0` の腕では今の値のまま緑。変異アンカーは行を変えずに残し、**原本で 1 か所だけに一致する**ことを確かめる。
- **追加(既定 = 新版)**:
  1. n0 の絵が `a0big`(33×22)・n1 が `a1big`(39×23)で、`largeRoomSize()` が両方で非 null。どちらも `outdoor` が付いていない。
  2. MASK を 4 近傍 BFS: 起点 → 出口、n1 の入場 → 司祭・敵の全タイルに届く。孤立 0。
  3. 敵の内訳が今と同じで、§5 の距離の決まりを満たす。
  4. `?cargomap=0` で 2 ノード・旧 `n0big/n1big` に戻る(両腕の反転で測る)。
  5. 難破船(`buildSeaWreckRun`)の盤面と絵が今のまま(既定でも `?cargomap=0` でも)。
  6. 起動時 lint error 0。
- **負のコントロール**(`--negative`・予告の赤が欠けたら exit 1): 例 = a1big の MASK で入口の列を塞ぐ / `CARGO_MAP_OFF` を常に真にする / 司祭のタイルを壁のマスにする。罠E の自己検査を入れる。
- 1 本が 10 分を超えるなら、墓所・小屋と同じ `--part` で分けて流せるようにする。

---

## 9. 言い直しが要る既存の検証・非退行(名指しで前景で流す)

- `verify_lost_cargo` / `verify_wreck_fixes`・`smoke_sea_wreck`(難破船を壊していないこと)/ `driver_mapeditor_painting` / `verify_swamp_novice` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1`(墓所・小屋・巣穴・灰鐘を壊していないこと)。
- `driver_mapeditor_painting` の golden が変わるなら同期して理由を報告に書く。
- 全数走査はしない。

---

## 10. 実機/実感の確認(依頼者)

- PC とスマホで積み荷を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。祠の汚水の光が見づらくないか。

---

## 11. changelog(index.html を触るので必須)

例:「消えた積み荷の戦場を、廃坑と同じ大きな 2 枚(夜の波止場と倉庫・地下水道の祠)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・報酬・台詞・語り・遺物の変更。
- 近海の難破船の変更。
- ほかの行き先(3 回目以降は別の依頼書)。
- Codex への新しい絵の依頼(2 枚は決定済み)。
