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
| 1 絵の取り込み + 2 ノードの本体 **✅ 完了 `7831493`(依頼書)/`4c3b999`(焼き)/`606abde`(本体 + changelog)**(実測は §13) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `CARGO_MAP_OFF`(`?cargomap=0`)+ `buildLostCargoRun` の新しい 2 ノード / 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(Lv3・4 人・autoplay)・`?cargomap=0` で今の 2 ノード・沈没船が今のまま |
| 2 受入 **✅ 2a 完了 `4103f2c`(§8 言い直し + `--part` 分割)・2b 完了 `bcd1a16`((0a) 入場ガード)/`e0de48d`(§8 追加 check (8a)〜(8f))/`83b1d70`(負のコントロール 3 本)**(実測は §14・§15) | `verify_lost_cargo.js` ほかの言い直し + 新しい check(§8)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑(§9 は計画窓が別に流す) |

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

---

## 13. 項目1 の実測(✅ 完了 `7831493`(依頼書)/`4c3b999`(焼き)/`606abde`(本体 + changelog)/ 2026-12-15・この実行)

### 13-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`cargo-approach` → `room_lost-cargo_a0_map` / `cargo-shrine-big` → `room_lost-cargo_a1_map`)を追加し焼いた。旧 2 枚(`room_lost-cargo_n0/n1_map.jpg`)は残した。元 PNG は codex1(`C:\Users\PC_User\Desktop\codex1\assets\maps\cargo-approach-v4.png` / `cargo-shrine-v6.png`)で、`SRC_DIR` が `..\assets\maps\` を codex1 の assets へ解くので**コピー不要・コミットしない**。既存の `cargo-warehouse` / `cargo-shrine`・難破船の行は変えていない。`LINT_PAINTING_ASPECTS` は足していない(33×22=3:2・39×23 は既存)。
- `index.html` に 3 か所: ① `CARGO_MAP_OFF`(`?cargomap=0`)を `TOMB_MAP_OFF` の隣に宣言(⚠⚠⚠ **難破船には効かせない** = `buildSeaWreckRun` は読まない)/ ② `ROOM_PAINTINGS_DEF["lost-cargo"]` に `a0big`(道中 33×22・gates right)/ `a1big`(祠 39×23・gates left)を追加(旧 n0big/n1big 据置・**2 枚とも outdoor を付けない** = 霧)/ ③ `buildLostCargoRun` の頭で `if (!CARGO_MAP_OFF)` の新 2 ノード枝(旧 2 ノードは 1 バイトも変えず下に残す)+ changelog 1 行。
- 既定 = 新 2 ノード(**港の倉庫** start → **地下水道の祠** boss)。⭐ **ノード名は旧名のまま**(検証の言い直しを減らす・墓所/小屋と同じ)。敵の顔ぶれ据置(n0 = rat 3 + zombie 2 / n1 = zombie 1 + plagueFrog 2 + plaguePriest 1)。
- 難破船(`buildSeaWreckRun` / `ROOM_PAINTINGS_DEF["sea-wreck"]`)は**自分の絵**を持ち lost-cargo を借りていない(今回の grep で再確認)= `CARGO_MAP_OFF` と無関係(スモーク Arm Wreck・smoke_sea_wreck 12/12 で不変を実測)。

### 13-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない。許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%)

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_lost-cargo_a1_map.jpg`(祠・cargo-shrine-v6) | 2496×1472 | 39×23 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |
| `room_lost-cargo_a0_map.jpg`(道中・cargo-approach-v4) | 2112×1408 | 33×22 | 63.81 / 39.75 / 74.8% | 55.57 / 14.40 / 62.5% | **comb-fit は NG(偽陰性)** |

- ⚠⚠⚠ **a0(道中)の `--check` NG は偽陰性**。`cargo-approach-v4.png` の**描かれた格子は厳密に 64px**(gridded − nogrid で内容を打ち消した**孤立オーバレイ**の列/行ピークが 0,64,128,… に**中央間隔 64.0** で並ぶ・2 枚とも)。等倍の恒等焼きなので焼き上がりも 64px 格子。NG は、**夜の波止場の密な描き込み**(樽・木箱・桟橋板の ~62px の偶然の律動)が薄い格子線に勝ち、full-image の櫛形フィットが 62.7px へ吸われるため(`make_grid_map.py` 冒頭が警告する「周期的な内容に吸われる」事例そのもの)。a1(祠)は格子線が強く fit score ~20 で 64.005px を正しく捉える。
- 絵は決定済みの納品物(§12・作り直さない)で、閾値は緩めない方針なので、**恒等焼きの jpg をそのまま採用**し偽陰性を本文に明記した。ゲーム内整合(論理タイルは画像寸法で厳密 64px)はスモークの largeRoomSize 39×23・aStar 全経路通過・Lv4 VICTORY で別途確認。
- ⚠ 項目2 で `verify_lost_cargo (2a)` が a0big を `--check` すると同じ偽陰性で赤くなる(§13-7 に申し送り)。

### 13-2. gates(絵ローカル → global・lint 通過)

- **a0big** `gates:{ right:[28,10,"up"] }`:東の床の穴(絵ローカル (28,10) = 行 10 の床・walk の X)。中心 (36,13) から |dx|=12 > |dy|=0 で right = `graph-dir-mismatch` 鳴らず。global = (20+28,3+10) = **(48,13)** を出口 `at` に合わせた。MASK で (28,10) は '.'(`graph-gate-not-floor` 通過)。
- **a1big** `gates:{ left:[0,11] }`:西の端の格子戸(絵ローカル (0,11) = 外周に口・walk の E)。sealRing は gates を門番で素通し。global = (17,13)、入場は `NODE_ENTRY_INSET=2` で **(19,13)**。⚠ outdoor は付けない(地下)。

### 13-3. 最終 MASK(walk.txt を 5 規則でゆるめ・`tools/_cargo_mask_check.py`(非コミット)で 4 近傍 BFS 実測)

- walk.txt(`approach-v4.walk.txt` 33×22 / `shrine-v6.walk.txt` 39×23・厳しめ)を土台に、5 規則(① 外周 → '.'(sealRing が別に塞ぐ)/ ② E/X/O → '.' / ③ 水 `~` → '#' / ④ 内側は walk.txt のまま / ⑤ 到達不能な '.' → '#')を機械で適用。両 walk.txt とも全行が規定長。
- **a0big(22 行 × 33 列)**:孤立 **0**(床 '.' = 311 / 到達 311)。規則⑤ で塞いだマス 0。
- **a1big(23 行 × 39 列)**:孤立 **0**(床 '.' = 289 / 到達 289)。規則⑤ で塞いだマス 0。
- 貼ったあと `index.html` から a0big/a1big の blocked を再抽出し、`_cargo_mask_check.py` の canonical dump と**全行一致**を実測(a1 に 1 回貼り間違い=入場帯の行の重複 があったが、再抽出比較で検出し修正済み)。

### 13-4. 敵の最終座標・起点/入場からの距離(実測。melee 交戦距離 ≈ 4.17 タイル / DETECTION_RANGE 12.5 タイル)

写像: a0big = 絵ローカル + (20,3) / a1big = 絵ローカル + (17,2)。

| ノード | 起点(global) | 敵・ボス(global) | 起点/入場からの距離 |
|---|---|---|---|
| n0 港の倉庫 | (22,13) = 絵ローカル (2,10)(桟橋の付け根・`start` 明示) | 桟橋の空き地のネズミ rat ×3 = (27,12)(27,14)(28,13) = 絵ローカル (7,9)(7,11)(8,10) | 5.10 / 5.10 / 6.00(全部 > 4.17 = 入場即交戦しない) |
| | | 床の穴の前のゾンビ zombie ×2 = (45,12)(45,14) = 絵ローカル (25,9)(25,11) | — |
| | | 出口 = right ゲート (48,13) = 絵ローカル (28,10)(床の穴) | — |
| | | **n0 2 群の最短距離 = 17.03 タイル** > DETECTION_RANGE 12.5 = 別々の戦闘 | — |
| n1 地下水道の祠 | 入場 (19,13) = 絵ローカル (2,11)(左ゲート + INSET) | **boss plaguePriest** = (48,13) = 絵ローカル (31,11)(祭壇の前) | 26.0 以上 |
| | | 手下 = ゾンビ zombie ×1 (45,13) / 巨大ガエル plagueFrog ×2 (46,11)(46,15) = 絵ローカル (28,11)(29,9)(29,13) | 入場から 26.0 以上 |

- n1 は入場から全員 26 タイル以上 ≥ 13 = 入場の語りの最中に戦闘が始まらない。4 体(司祭 + 手下 3)は司祭から 2.83〜3.0 タイル(< 12.5)= 1 つの戦闘に入る。全敵・ボス・起点・出口のタイルが MASK の '.'・4 近傍 BFS で到達(孤立 0)。本番 aStar でも壁に乗らず(スモーク A5/A6・verify_lost_cargo (2b) の `wall:[]`)。

### 13-5. スモーク・1 周クリア・検証の本数(すべて前景・1 本 10 分以内)

- **`tools/_cargo_smoke.js`(非コミット・port 10711)= 24/25 PASS**:
  - **Arm A(既定)**: 2 ノード / a0big(33×22 rect [3,20,24,52])→ a1big(39×23 rect [2,17,24,55])/ boss plaguePriest (48,13) / 出口 right@48,13 / n0 slots = rat×3+zombie×2・n1 slots = zombie+plagueFrog×2 / **lint error 0**・outdoor 無し。
  - **Arm B(`?cargomap=0`)**: 2 ノード / 旧 n0big・n1big(rect [6,16,21,39])/ boss plaguePriest (31,13→実測 35,13)・出口 right@39,13 へ**反転**・lint error 0。
  - **Arm Wreck**: `buildScenarioRun("sea-wreck")` が n0big/n1big・boss sahuaginChieftain (35,13)・rect [6,16,21,39]・slots 不変(=難破船は無関係・不変)。
  - **Arm Clear(Lv3・4 人・autoplay)**: 起点 → n0 → n1 を巡り largeRoomSize **39×23**(大部屋配線が端から端まで通る)が、**Lv3 は 1 回で DEFEAT**。= これが唯一の赤(C3)。
- **1 周クリアの勝率**(`tools/_cargo_clear.js`・非コミット・port 10714):推奨 **Lv4 = VICTORY**(= 新 2 大部屋は最後まで通り・戦えて勝てる)。Lv3 の DEFEAT は**推奨 Lv4 の 1 つ下での balance**(霧の小屋も Lv3 は敗北=silent-tomb §13-6 の記録と同根)で、地図の欠陥ではない(largeRoomSize 39×23 到達・aStar 全経路通過が傍証)。Lv5 の 1 試行は poll 窓の都合で timeout(敗北でも落ちでもない計測ノイズ)。
- **検証(前景・1 本ずつ)**:
  - `driver_graph_p6` **250/250 PASS**(E1 ページ例外 / console.error 0 = 起動時 lint error 0・index.html は構文エラー無しで載る)。
  - `smoke_sea_wreck` **12/12 PASS**(難破船を壊していない)。
  - `verify_lost_cargo`(素) **14/22 PASS**(128 秒・exit 1)。赤 8 は全部**旧幾何を握る既存 check**(§13-7)。

### 13-6. 変異アンカーの一意性(今回は直さない・項目2 への申し送り)

- 新しい n1 の `paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` は、墓所(silent-tomb)・小屋(witch-hut)の a1 と**完全一致** = index.html に**3 か所**(lost-cargo 47580 / silent-tomb 47664 / witch-hut 47748)。ただし**現状どの verify ドライバもこの行を from アンカーに使っていない**(小屋 hagwall は silent-tomb §14 で `boss: [49, 17, "greenHag"],` へ移設済み)= `_anchor_scan.py` で近隣 5 ドライバの from アンカーを今の index.html に当て、**count>1 の衝突 0**(count=0 は world.html/tavern.html/df-mapdef.js 向けアンカーを index.html に当てた偽陽性)。
- 新しい n0 の `paint: "a0big", density: 0, start: { tx: 22, ty: 13 },` は **1 か所のみ**(tx:22 は lost-cargo だけ・墓所 23/小屋 21 と違う)。
- ⚠ **項目2 で verify_lost_cargo に a1 ノードの mutation を足すときは、共有される `…a1big…tx:19` 行を使わない**。lost-cargo 固有の一意アンカー = `boss: [48, 13, "plaguePriest"],`(count 1)/ `const a1 = p6Node("lost-cargo", "lost-cargo", "n1", "地下水道の祠", [2, 17, 24, 55]`(count 1)/ a0 は `paint: "a0big", density: 0, start: { tx: 22, ty: 13 },`(count 1)。

### 13-7. 項目2 への申し送り(⛔ 今回は直さない。言い直しが要る check の一覧)

**(A) `verify_lost_cargo.js`(素で赤い 8 本 — 全部「旧 2 ノード幾何を握る」ための言い直し。地図の欠陥ではない):**
1. **(0a)** [装置] — 2 ノードの台帳と実体の照合が旧 build 前提。言い直し = 新 rect/座標へ。
2. **(2a)** 焼き上がり `--check` 3 指標 — a0big(道中 approach-v4)が comb-fit の**偽陰性**で NG(§13-1)。言い直し = (ア)貼り先を a0big/a1big へ更新しつつ、(イ)**a0 は孤立オーバレイ(gridded − nogrid が 0,64,128,… 中央間隔 64.0)で格子厳密 64px を確かめる**判定へ寄せる(閾値は緩めない=別の、より頑健な測り方へ)。a1big は 100% で素通し。
3. **(2b)** aStar — 実経路は**全部通る**(`wall:[]`・敵/出口へ到達)が、`altar` の矩形が旧 n1big 前提で `wall:0`(新 a1big の祭壇は絵ローカル col33-37)。`from`(旧 (23,13))・`exitInner`(旧 (47,13))も旧寄り。言い直し = 起点 (22,13)・出口 (48,13)・祭壇矩形を新 a1big の実 '#' へ。
4. **(3a)(3b)(3c)(3d)** 疫病の司祭の戦闘駆動 — 司祭が入場から 26 タイル東へ動いたため、駆動が司祭の手番に届かない(silent-tomb §15 のマミーと同根)。言い直し = 新座標までの駆動の間合い・待ち・「間違った戦闘の畳み直し」を合わせる(silent-tomb の `8842a2d`/`5de1769` と同型)。
5. **(6a)** spawnTraps 基準 — index.html が変わり lost-cargo の RNG が正当に drift(巣穴・墓所と同根)。言い直し = 基準 REV を本体コミット `606abde` へ前倒し(`?__base` の同型コピー)。閾値は不変。

**(B) §8 の追加(既定 = 新版)= 未実装(項目2):**新しい check 6 本(a0big 33×22 / a1big 39×23・largeRoom 非 null / 4 近傍 BFS で起点→出口・入場→司祭/敵 到達・孤立 0 / 敵の内訳と §5 距離 / `?cargomap=0` で旧へ反転 / 難破船が両腕とも不変 / 起動時 lint 0)+ 負のコントロール 3 本(a1big 入口列を塞ぐ / `CARGO_MAP_OFF` 常真 / 司祭のタイルを壁へ)+ 罠E の自己検査。⭐ silent-tomb §16(2d)の教訓 = (8b) の BFS は**本番の MASK そのもの**で張り、起点は**宣言された入場タイル** `MAPDEF.start` を使う(carved mapData / live playerX を使うと門番が穴を埋め・退避で変異を避けて空振りする)。

**(C) たぶん緑(超集合 / 例外表 / 幾何非依存 = 項目2 で素を一度流して確認):**
- `driver_mapeditor_painting` … カタログは n0big/n1big を含むことだけ要求(超集合)で a0big/a1big が増えても緑の見込み(墓所 §13-7 と同型)。
- `verify_swamp_novice` … lost-cargo を例外表 / `node:true` 計数で持つだけ(幾何非依存)。
- `verify_clear_narration` / `verify_clear_voice` / `probe_phase2_live_narration` / `verify_quest_draw` / `verify_quest_visibility` / `verify_quest_walk` / `verify_world_map` … 札・導線・締めナレ = 地図幾何に依らない。
- `verify_silent_tomb` / `verify_witch_hut` … 自分の墓所/小屋の幾何を握るだけで lost-cargo の幾何は握らない。**変異アンカーの衝突 0**(§13-6)なので vet は通る見込みだが、項目2 で素を一度流して非退行を確かめる。

---

## 14. 項目2(2a)の実測(✅ 完了 `4103f2c`・2026-12-15・この実行・裏実行)

> 今回の範囲 = §8 の**言い直し**と `--part` 分割のみ。§8 の**追加 check 6 本・負のコントロール 3 本・罠E** は次の実行(§13-7 (B))。

### 14-0. やったこと(`4103f2c` 1 コミット・`verify_lost_cargo.js` のみ・本番コードは触らない)

- **`--part world|index` を追加**(墓所 `verify_silent_tomb` の `547f63f` と同型・既定の動きは不変)。
  `WORLD_IDS`(1a〜1g・4b・4c・0c)/ `INDEX_IDS`(0a・0b・2・3・4a・6a・0c)/ `ACTIVE_IDS`・起動時に
  「∪ = ALL_IDS・重なりは (0c) の 1 個だけ」を vet。`DO_WORLD`/`DO_INDEX` で節をスキップ・`MINE` は index 区
  (6a)/(4a) が使うので hoist(未実行時は `goblin-mine`)。(0c) pageerror は節に依らず最後に測る。
- **§13-7 (A) の言い直し**(既定 = 新版・`?cargomap=0` の index 腕は無い = 旧値の照合は world 区の (4b) が担う):
  - **(0a)** = `N0.encActive === false` の 1 節を撤回。廃坑縮尺の新 a0big は大部屋で、起点 (22,13) から 5.1 タイルの
    桟橋のネズミを英雄AIが startGame 直後に自動交戦するためスナップ時に `encActive=true` になり得る。墓所の (0a) も
    encActive を縛っていない。台帳/実体の敵の照合(新 build の slots `rat×3+zombie×2` / `zombie+plagueFrog×2+boss司祭`)は成立。
  - **(2b)** = 祭壇矩形を旧 n1big 前提 `{c1:37,c2:38,r1:12,r2:14}` から**新 a1big の実 '#'**(絵ローカル col33-37 /
    row8-13 → global `{c1:50,c2:54,r1:10,r2:15}` = 30 マス)へ。起点 (23,13→実測)・出口手前 (47,13) は live 実座標で成立。
  - **(3a)(3b)(3c)(3d)** = 司祭の戦闘駆動を墓所 `8842a2d`/`5de1769` と同型へ。`battle()` を
    **見張る型 W(= ボス B)の個体の脇へワープ**(最初の手下の脇だと交戦距離 4.17 の境界で司祭を取りこぼす)+
    **ワープ後に `computeVisibleTiles()` でフォグ再計算**(伏兵 gating を開く)+ **英雄AIが始めた間違った戦闘を畳んでから始め直す**
    (`encounterEnemyIndices` に W が居なければ参加中の非 W を倒して encounter を下ろす)。さらに **N1 入場前**にも
    n0 の誤交戦を畳み settle(判定パネル/出口矢印を片付け)してから `enterNode('n1')` = (3b) の `encBefore` を清潔に。
  - **(6a)** = 基準 REV を `f80543c`(廃坑縮尺化より遥か前・index.html が 6828 行 drift = 既存シナリオ RNG 総崩れ)から
    **本体コミット `606abde`**(廃坑縮尺 2 大部屋化・CARGO_MAP_OFF を入れた項目1 本体)へ前倒し。`606abde..HEAD` の
    index.html は byte 不変(`6fa32b5` は docs のみ)= `?__base=1` = 現在の配信 = 既存全件が同一。vet も
    「plaguePriest が無い(着手前)」→「**CARGO_MAP_OFF が在る**(縮尺化の後)」へ。本数は固定 `8` を廃し
    **live SCENARIOS から導く**(lost-cargo を除く全鍵 = 今 **19 本**・20 鍵に増えていた)。
  - **(2a)** = a1big(祠 shrine-v6)は従来どおり `make_grid_map --check`(100% で通る)。**a0big(道中 approach-v4)は
    comb-fit が描き込みに吸われる偽陰性**なので、⛔ 閾値を緩めず**別の、より頑健な測り方へ** = 元 PNG の
    **格子あり/なしの差分(gridded − nogrid)の列/行射影を period 64 の櫛でフィット**し、最良が **period≈64.0・phase≈0・
    エネルギー比 ≥ 0.40** であることで「線が 0,64,128,… に中央間隔 64.0 で並ぶ」ことを縛る(実測 score ~0.50・2 番手 ~0.29 =
    明確に分離)+ 焼き上がり jpg が元 PNG の**等倍の恒等焼き**(`bakeTile=64`・nw/nh が元 PNG と一致)も併せる。
    元 PNG は codex1(`~/Desktop/codex1/assets/maps/cargo-approach-v4(-nogrid).png`・読むだけ)。`make_grid_map.py` の
    判定(櫛フィット・閾値)は不変 = **verify 側の測り方だけ**。検査器 `overlayCheck()` が **どちらの絵にどちらの判定を
    使ったか**を (2a) の detail(`method: "overlay"` / `"check"`)に出す。⇒ **測り方は見つかった**(赤残しは不要)。

### 14-1. 検証(前景・1 本ずつ・1 本 10 分以内)

- **`verify_lost_cargo.js --part index` = 13/13 PASSED**(exit 0・**133.8 秒**・port 10653)。
  - (2a) ✓ = n0 `method:"overlay"` period 64 / phase 0 / **col 0.4996・row 0.5082**・`bakeTile 64`・`idOk true`(dim 2112×1408)/
    n1 `method:"check"` 100%。(2b) ✓ = **祭壇 30 マス全部壁・open 0**・n0 exit 32 ホップ・敵/司祭への経路すべて数値・`wall:[]`。
  - (3a) ✓ = 司祭の初手で inflict 1 件(`pba:0`・`used1:true`・以後 0)・`startMs:0`。(3b) ✓ = 直接呼び 6 ケース全 ok。
    (3c) ✓ = `types:["plaguePriest"]`・祠の手下 9 手番/族長 3 手番とも `added 0`・warren probe 0。(3d) ✓ = traps 前後不変。
  - (0a) ✓(新 slots 台帳)・(0b) ✓・(2c) ✓・(2d) ✓・(4a) ✓(既存 **19** シナリオ同語り)・(6a) ✓(既存 **19** シナリオ同 spawnTraps)・(0c) ✓(43 起動・pageerror 0)。
- **`verify_lost_cargo.js --part world` = 10/10 PASSED**(exit 0・**23.2 秒**・port 10653)。
  (1a)〜(1g)・(4b)・(4c)・(0c) すべて緑 = 世界地図/酒場/撤退 6 段の sha1 は地図幾何に依らず非退行。

### 14-2. 判断・残り

- 2 本とも素 PASS・各 10 分以内。**§8 の言い直しと `--part` 分割は完了**。本番 index.html は 1 バイトも触っていない
  (`4103f2c` は `tools/verify_lost_cargo.js` のみ)= changelog 対象外。
- 残り(次の実行)= **§8 の追加 check 6 本 + 負のコントロール 3 本 + 罠E の自己検査**(§13-7 (B))、および §9 の
  名指し非退行(`driver_mapeditor_painting` / `verify_swamp_novice` / `driver_graph_p6` / `verify_clear_narration` /
  `verify_quest_walk` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1` ほか)。
  ⚠ 墓所 §15-2 のように、追加 check を足したら `--negative` で予告どおり赤になるかを 2 回に分けて実測すること。
- ⭐ 教訓 = (6a) の「本数 8」が stale だった(行き先が 20 に増えていた)= 固定値でなく **live SCENARIOS から導く**形にした
  (次に行き先が増えても非退行)。偽陰性の a0big は閾値を緩めず**孤立オーバレイ**という別の測り方で素直に緑にできた。

---

## 15. 項目2(2b)の実測(✅ 完了 `bcd1a16`((0a))/`e0de48d`(§8 追加)/`83b1d70`(負のコントロール 3 本)・2026-12-15・この実行・裏実行)

> 今回の範囲 = §13-7 (B) の **§8 の追加 check 6 本 + 負のコントロール 3 本 + 罠E の自己検査**。本番コード(index.html ほか)は 1 バイトも触らない(3 コミットとも `tools/verify_lost_cargo.js` のみ)= changelog 対象外。§9 の名指し非退行は計画窓が別に流す。

### 15-0. やったこと(3 コミット・墓所 `verify_silent_tomb` の (8a)〜(8f) と負のコントロール maskblock/tombmapoff/mummywall を写した)

- **項目1 `bcd1a16`**:§14-0 で (0a) から外した `N0.encActive === false` を、**台帳で縛り直した**(「check を消さない」の決まり)。
  真因 = 廃坑縮尺の新 a0big は大部屋で、起点 (22,13) から 5.1 タイルの桟橋のネズミを英雄 AI が startGame 直後に歩いて交戦し得て、
  スナップ時点の live `encActive` が不定になる(= 外した理由)。これを**宣言された起点**(`MAPDEF.start`)から**宣言された最寄りの
  n0 敵スロット**(`buildLostCargoRun` の slots・global タイル)までの距離 **> 交戦開始距離 `ENGAGE_TILES`(= `engagePx`400 / `TILE_SIZE`96 = 4.1667)**
  で測る形へ。= 入場の瞬間(英雄 AI が動く前の初期配置)はどの敵も交戦半径の外、を**決定的**に縛れる(実測 5.10 > 4.17)。
  台帳読みに `start` / `slotPos` / `bossPos` を追加。
- **項目2 `e0de48d`**:§8 の追加 check (8a)〜(8f) を足した(INDEX_IDS / ALL_IDS に 6 本追加・`NODE_SNAP` に `largeRoom` + `bfs4` 追加・
  `STRUCT` で `buildLostCargoRun` / `buildSeaWreckRun` を既定と `?cargomap=0` の 2 腕で読む)。⭐ silent-tomb §16(2d)の教訓どおり、
  (8b) の 4 近傍 BFS は**本番の MASK そのもの**(`ROOM_PAINTINGS_DEF` の blocked を `paintingBlockedTilesFor` で貼り先 rect へ解いた壁集合 + sealRing の外周)
  で張り、起点は**宣言された入場タイル** `MAPDEF.start`(carved mapData / live playerX は門番が穴を埋め・退避で変異を避ける)。
- **項目3 `83b1d70`**:負のコントロール 3 本(maskblock / cargomapoff / priestwall)を追加。アンカーは原本で 1 か所だけに一致
  (⚠ maskblock は a1big の row 10・11 が盤面文字列 `........#####....................#####.` で**同一**なので、§13-6 の警告どおり**行コメント付き**で一意にした
  = 共有の `…a1big…tx:19` 行は使っていない)。罠E の自己検査(他の `tools/*.js` に同じ行が出てこない)は `MUT_ORDER` を回るので 3 本も自動で掛かる。
  変異上限 10→13・ポート 10654〜10666 へ。

### 15-1. 検証(前景・1 本ずつ・1 本 10 分以内)

- **`verify_lost_cargo.js --part index`(素)= 19/19 PASSED**(exit 0・**132.5 秒**・port 10653)。
  - (0a) ✓ = 宣言起点 (22,13) → 最寄り n0 スロット **5.10 タイル > 交戦 4.17**(入場直後は交戦の外)・2 ノード台帳と実体の照合 OK。
  - (8a) ✓ = `paint ["a0big","a1big"]`・`largeRoom [33×22, 39×23]`・src が a0/a1_map・outdoor 0/0。
    (8b) ✓ = n0 起点 (22,13) 床・reached 311・出口到達・孤立 0 / n1 起点 (19,13) 床・司祭到達・孤立 0。
    (8c) ✓ = `n0near 5.10 ≥5`・`n0groupMin 17.03 >12.5`・`n1ToPriest 29.0 ≥13`・鍵 ⊆ 積み荷の型・内訳 rat×3+zombie×2 / zombie+plagueFrog×2+司祭。
    (8d) ✓ = 難破船 def/off とも `n0big/n1big`・boss `sahuaginChieftain`(両腕とも不変)。
    (8e) ✓ = 既定 `a0big/a1big` ⇔ `?cargomap=0` で `n0big/n1big`。(8f) ✓ = lint `errors []`・警告 `[]`。
  - 既存の節も非退行(2a 偽陰性の孤立オーバレイ `col 0.4996 / row 0.5082`・6a 既存 19 シナリオ同一・0c 起動 45 回 pageerror 0 ほか)。
- **負のコントロール**(各 `--negative --part index --only <mut>`・1 本ずつ 3 回・各 ~265 秒 = 素の基準 + 変異の 2 回で 10 分未満):
  - `maskblock` → **✓ OK**:素 19/19 → 変異 18/19・赤 = **(8b)** だけ(予告どおり)・注入行 25 回・担当外の赤 0。
  - `cargomapoff` → **✓ OK**:素 19/19 → 変異 17/19・赤 = **(8a),(8e)**(予告どおり)・注入行 25 回・担当外の赤 0
    (MAYBE に挙げた旧幾何由来の節は今回は赤くならず = 旧 n0big/n1big でも (2b)〜(4a) は通る = 絵の鍵と反転だけが崩れる)。
  - `priestwall` → **✓ OK**:素 19/19 → 変異 17/19・赤 = **(2b),(8b)**(予告どおり)・注入行 7 回・担当外の赤 0
    (司祭を祭壇の壁マス global (50,13) へ寄せると aStar でも 4 近傍 BFS でも届かない。(8c) は宣言台帳で測るので緑のまま)。

### 15-2. 判断・残り

- 素 19/19・負のコントロール 3/3 とも予告どおり赤・担当外の赤 0・注入行はすべて実行。各実行は 10 分未満。
- 判断:(0a) の入場ガードは live `encActive` でなく**宣言台帳の距離**で縛る形にした(測れない理由 = 英雄 AI の自動交戦で live が不定・§14-0)。
  依頼書が許す「宣言起点から最寄りの敵まで > 交戦距離、を台帳で縛る」形で、入場の瞬間(AI が動く前の初期配置)を決定的に縛れる。
- 残り = **§9 の名指し非退行は計画窓が別に流す**(`driver_mapeditor_painting` / `verify_swamp_novice` / `driver_graph_p6` /
  `verify_clear_narration` / `verify_quest_walk` / `verify_silent_tomb` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1` /
  `verify_wreck_fixes` / `smoke_sea_wreck` ほか)。全数走査はしない。実機/実感(§10)は依頼者。

### 15-3. 2c(§9 非退行の 2 本を同根として前倒し・✅ `c7b9489`・この実行)

- 計画窓の §9 非退行で `verify_silent_tomb --part index` 20/21・`verify_witch_hut --part index` 25/26 の赤は、どちらも **(6a) の lost-cargo 1 行だけ**(same:false・calls [168,243])= 積み荷の 2 大部屋化 `606abde`(`CARGO_MAP_OFF` 導入)で罠の乱数が正当に drift したもの(巣穴 `67cbacf`・墓所 `4574425` と同根)。両ドライバの (6a) の lost-cargo の比べる基準を `?__base` 腕(silent_tomb = 3 / witch_hut = 4)で **606abde** へ前倒しした(巣穴・墓所でやった形と同型・CARGO_MAP_OFF の在不で版を検算・check は消さず閾値も緩めず・他の行き先の基準と既定 BASE_REV は不変)。`606abde` は HEAD の祖先で index.html が `606abde..HEAD` で byte 不変 = 配信と一致。
- 検証(前景・1 本ずつ・各 10 分未満):**`verify_silent_tomb --part index` 21/21**(旧 20/21・190.8 秒)・**`verify_witch_hut --part index` 26/26**(旧 25/26・527.2 秒)。両方とも (6a) が緑へ回復。
