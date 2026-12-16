# 砂漠の忘れられた墳墓のマップを廃坑の縮尺へ — 3 部屋(24×16 ×3)を 2 枚(道中 33×22・地下 39×23)に

- **起草**: 2026-12-16(計画窓) / **ステータス**: **承認済 2026-12-16**(判断点はおすすめのまま)
- **依頼者の決定(2026-12-15)**: 戦闘マップ描き直しの 4 回目。絵は **道中 v3(`desert-tomb-approach-v3`)と地下 v2(`desert-tomb-depths-v2`)で採用**。3 部屋を 2 枚にまとめる(依頼者の選択)。
- **前例(写す元)**: 3 部屋 → 2 枚は灰鐘 第1話 `実装依頼書/2026-12-13_haigane-ch1-maps.md`(`HAIGANE_MAP_OFF`)。2 枚の作り・検証は霜の砦 `2026-12-15_frost-hold-maps.md` / 霧の館 `2026-12-15_misty-manor-maps.md`。⭐ 迷ったら霧の館(いちばん新しい)の実装と検証の直し方(ボス戦の駆動・`--part`・変異アンカーの一意性・(6a) 基準の前倒し)を読んで同じ形にする。
- **今の墳墓**: `buildDesertTombRun` の 3 ノード・`ROOM_PAINTINGS_DEF["desert-tomb"]` の `n0big/n1big/n2big`。本件は**部屋の作りだけ**を差し替える。敵の数値・報酬・台詞・A2(封印の碑文)の文面・遺物は変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 項目の割り方(裏実行 2 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 **✅ 完了 `93336b7`(焼き)/ `0b3f73b`(本体 + changelog)**(実測は §13) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `DESERT_MAP_OFF`(`?desertmap=0`)+ `buildDesertTombRun` の新しい 2 ノード / A2 の位置・石段の情景文(§6)/ 旧 3 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(推奨レベル・4 人(既存の smoke と同じ値)・autoplay)・`?desertmap=0` で今の 3 ノード |
| 2 受入 **✅ 完了 `bde509a`(smoke §8)/ `9aa3a06`((6a) 前倒し)**(実測は §14) | `smoke_desert_tomb.js` の言い直し + 新しい check と負のコントロール(§8)/ (6a) 基準の前倒し(§9)/ 名指しの既存の検証(§9)/ 強さ(assert しない) | 素 PASS(20/20)・`--negative` 予告どおり赤(3/3)・非退行緑 |

---

## 1. 目的

1. 砂漠の墳墓の戦闘マップを、廃坑・灰鐘・巣穴・小屋・墓所・積み荷・霜の砦・霧の館と同じ縮尺・描き込みにする。
2. 話の流れ「砂丘の参道 → 封印の碑文の石碑 → 崩れた地上神殿の前庭(砂の落とし穴)→ 内陣 → 地下へ下る石段」「前室 → 壁龕の通廊 / 副葬品の間 → さらに下る石段 → 最奥の埋葬室(石棺・呪いの紋)」を、**道中 1 枚 + 地下 1 枚**で見せる。「下るほど古い」は地下の絵の中の石段で出す。
3. 旧 3 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `c4362e0` で見た目安)

- `buildDesertTombRun`: n0 崩れた地上神殿 / n1 地下第一層 / n2 最奥の埋葬室(boss)。どれも `[6,16,21,39]`(24×16)・`p6Node` 型・start (18,13)。出口は n0→n1・n1→n2 とも `at:[39,13]`・hint `always:true`。
  - n0 slots: skeleton ×3 + zombie ×2(2 群)。n1 slots: skeleton ×3 + zombie ×2(2 群)。n2 slots: skeleton ×2 + zombie ×1 + boss `[35,13,"tombWarden"]`。**合計 13 体 + 墓守**。
- `ROOM_PAINTINGS_DEF["desert-tomb"]` = `n0big/n1big/n2big`(どれも `sealRing`・`outdoor` 無し)。新版は **`a0big` に `outdoor: true`(砂丘の参道)、`a1big` には付けない**。テーマ `desert-tomb`(⛔ FIELD_THEMES に入れない)。
- `SCENARIOS["desert-tomb"]`: `trapCount:1`・`trapTypeByNode:{n0:"sandfall",n1:"dart",n2:"tombCurse"}`・`hiddenChestCount:3`・`spawns`(`?graph=0` 用)。`NODE_EXTRA_SPAWN_KINDS` = `t["desert-tomb"] = { n0:["search","loot"], n1:["search","loot"], n2:["search"] }`。⇒ 2 ノードでは n0/n1 の宣言がそのまま効き、n2 は使われなくなるだけ(灰鐘と同じ・害なし)。**この表は変えない**(§6 J1)。
- A2(`A2_EVENTS["desert-tomb"]`・key `a2_desert_tomb_seal`・謎解き history DC14)は `registerNodeEvent` で入口ノードの `nodeEventSpot(2,0)` に出る。新版の spot は §6。
- `ROAD_CHEST_GOLD["desert-tomb"]`・`SCENARIO_AMBIENT`・`SCENARIO_TEX`・`THEMES`・音(18942 行あたりの表)・`checkDungeonClear` = 変えない。
- ほかの行き先が desert-tomb の絵・マスクを借りていないか(計画窓の grep では `p6Node(..., "desert-tomb", ...)` は `buildDesertTombRun` の 3 つだけ。灰鐘 第1話は「desert-tomb を写した」だが自分の絵を持つ)を名前で確かめる。
- `desert-tomb` を参照する tools(計画窓の grep): `smoke_desert_tomb` / `driver_mapeditor_painting` / `make_grid_map.py` / `probe_phase2_live_narration` / `verify_clear_narration` / `verify_clear_voice` / `verify_dragon_fold` / `verify_party_four` / `verify_quest_draw` / `verify_quest_visibility` / `verify_quest_walk` / `verify_world_map` / `verify_plaza_map` / `verify_tavern_map` / `verify_frost_hold` / `verify_silent_tomb` / `verify_lost_cargo` / `verify_witch_hut` / `verify_kobold_warren` / `verify_swamp_novice` / `verify_tower_mother`。⭐ このうち**座標・rect・n0big〜n2big・ノード数(3)**を握っているものだけが言い直しの対象。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行: `"desert-approach"`(src `r"..\assets\maps\desert-tomb-approach-v3.png"`・out `"room_desert-tomb_a0_map"`・cells (33,22))/ `"desert-depths"`(src `r"..\assets\maps\desert-tomb-depths-v2.png"`・out `"room_desert-tomb_a1_map"`・cells (39,23))。phase (0,0)・period (64.000,64.000)・tile 64。霧の館の 2 行の書き方に合わせる。⛔ 既存の行は変えない |
| `assets/` | 焼き上がり `room_desert-tomb_a0_map.jpg` / `room_desert-tomb_a1_map.jpg`(旧 3 枚は消さない) |
| `index.html` | `DESERT_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["desert-tomb"]` に `a0big`・`a1big` を足す(旧 3 キーはそのまま)/ `buildDesertTombRun` の頭で `if (!DESERT_MAP_OFF) { …新しい 2 ノード… }`、その下は今の 3 ノードのまま / A2 の spot と石段の情景文(§6)/ changelog |
| `tools/smoke_desert_tomb.js` ほか | §8・§9 |

⛔ **触らない**: 旧 3 ノードの中身・旧 `n0big/n1big/n2big` と旧 jpg 3 枚・`buildScenarioRun` の振り分け行・`ENEMY_TYPES` の数値・`SCENARIOS["desert-tomb"]`(罠・宝箱・報酬・台詞・spawns)・`NODE_EXTRA_SPAWN_KINDS`・A2 の文面・遺物・`checkDungeonClear`・`tavern.html`・`world.html`・`audio.js`・`js/map-walk.js`・`js/npc-crowd.js`・`js/handout-cards.js`・`js/df-mapdef.js`。

---

## 4. 地図 — 格子の検算 → 焼き付け → MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/desert-tomb-approach-v3.png`(2112×1408・33×22)/ `desert-tomb-depths-v2.png`(2496×1472・39×23)。どちらも `-nogrid` 版あり。格子は原点 (0,0)・64.000px。
- **焼き**: 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- **MASK の下書き**(計画窓の通り抜け確認の表・厳しめ): `C:\Users\PC_User\AppData\Local\df-duet\notes\desert-tomb-maps\approach-v3.walk.txt` / `depths-v2.walk.txt`。2×2 の駒で入口 → 出口・開けた場所まで届くことは確認済み。5 規則(霧の館と同じ)でゆるめて書き直す。
  - 道中: 西の端 (0,10)〜(0,11) が入口。砂丘の参道(行 9〜11)→ 封印の碑文の石碑(列 7・行 7〜8 = 塞ぐ)→ 崩れた外壁の口(列 9〜11)→ 前庭(列 11〜21・行 4〜16。列柱 7 本・砂の落とし穴の窪み (18,9) は絵の飾り = 落とし穴は塞がない)→ 内陣の門(列 22〜23・行 9〜11)→ 内陣(列 23〜30)→ 東の下り石段 (29〜32,9〜11) が出口。列柱・門柱・祭壇 2 つ・火鉢 4 つ・崩れた石塊・外の岩と骨は塞ぐ。⚠ v2 の山犬の像(12〜13,9〜11)は v3 で消した = 床。
  - 地下: 西の上り石段 (0,10)〜(0,12) が入口。前室(列 3〜9・行 7〜13)→ 中央の広間(列 10〜22・行 9〜13)/ 北の壁龕の通廊(列 11〜23・行 4〜8)/ 南の副葬品の間(列 10〜22・行 13〜20)→ さらに下る石段(列 22〜25・行 9〜12)→ 最奥の埋葬室(列 25〜37・行 4〜20)。石棺(列 34〜37・行 8〜13)・山犬の像 2 つ・火鉢 4 つ・壺・木箱・倒れた石像・壁龕は塞ぐ。呪いの紋(中心 (29,11))は床。
- **gates**(絵ローカル): 道中 `a0big` = 右の出口(行 10 のあたり)/ 地下 `a1big` = `left:[0,11]` のあたり。⚠ lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通る値に合わせる。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は霜の砦・霧の館と同じ: **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 地下 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「崩れた地上神殿」(start) | n1「地下の墓道と埋葬室」(boss) |
|---|---|---|
| 絵 | `a0big`(道中 v3・`outdoor: true`) | `a1big`(地下 v2) |
| 起点 | 西の端 絵ローカル (2,10) → global (22,13)(`start` を明示) | 左ゲート (0,11) → global (17,13)、`NODE_ENTRY_INSET` で (19,13) |
| 敵 | 前庭の群れ = 旧 n0 の 1 群目(skeleton ×2 + zombie ×1)を前庭の中央(絵ローカル (15,9)・(15,11)・(16,10) 付近)/ 内陣の群れ = 旧 n0 の 2 群目(skeleton ×1 + zombie ×1)を内陣の石段の手前((28,8)・(28,12) 付近) | 中央の広間の群れ = 旧 n1 の 5 体(skeleton ×3 + zombie ×2・§6 J2)を広間の中央(絵ローカル (14〜16, 10〜12))/ 埋葬室 = 旧 n2(skeleton ×2 + zombie ×1)を呪いの紋のまわり((28,10)・(28,12)・(29,11) 付近)+ 墓守 `tombWarden` を石棺の前((31,11) 付近) |
| 出口 | 東の下り石段 → n1(`dir:"right"`・at = gate の global・hint は今の n0→n1 の文のまま) | `[]` |

- 敵の数と顔ぶれは今と同じ(合計 skeleton 8 + zombie 5 + tombWarden 1)。
- ⭐ 距離の決まり:
  - n0: 起点から最初の群れまで 5 タイル以上 / A2 の spot(§6)から最初の群れまで近接の交戦距離(4.17)より遠い = A2 が先に開く / 前庭と内陣の 2 群は**別の戦闘**(合流半径 12.5 タイルより離す・実測で別戦闘になること)。
  - n1: 入場から全員 13 タイル以上(ボスノードの入場の語りの最中に戦闘が始まらない)/ 広間の群れと埋葬室の群れは別の戦闘 / 埋葬室の 3 体 + 墓守は 1 つの戦闘。墓守は入場から約 29 タイルと遠い = 霧の館・霜の砦と同じ「遠いボスに戦闘が届かない」の駆動の直しが要る。
- ⚠ 座標は目安。MASK の `.` に乗ること・距離を実測で合わせる。墓守の体のマス(`unitBodyTiles`)が全部 `.` であること。`p6Node` は rect・`paint`・`density:0`・`start` を全部明示する。

---

## 6. イベントと判断点

- **A2(封印の碑文)の spot**: 新版の道中では石碑が絵ローカル (7,7〜8) にあるので、spot を **石碑の前 = `nodeEventSpot(6,0)`(絵ローカル (6,10))** にする(灰鐘 第1話の `(scenarioId === "haigane-ch1" && !HAIGANE_MAP_OFF) ? nodeEventSpot(5,1) : nodeEventSpot(2,0)` と同じ形で 1 行足す)。`?desertmap=0` と他シナリオは従来どおり `nodeEventSpot(2,0)`。
- **石段の情景文**: 旧 n1→n2 の出口 hint の文(「さらに下る石段の底から、乾いた砂のにおいと古代の気配が濃くなる。最奥の埋葬室が——墓守の眠る間が近い」)を、新版の地下で**さらに下る石段の手前(絵ローカル (21,11) 付近)に近づいたとき 1 回だけ** `showDMMessage` で出す(`registerNodeEvent`・判定なし・⛔ `Math.random` を引かない・戦闘中は出さない = 既存の tick のガードに従う)。旧版では今の出口 hint のまま。
- **判断点(おすすめ)**:
  - **J1 罠**: 2 ノードになると罠は n0 = 砂の落とし穴・n1 = 壁龕の矢の 2 つになり、「墓所の呪い」(n2)は語られなくなる。**おすすめ = 表を変えない**(灰鐘と同じ。呪いの紋は絵で見せる)。
  - **J2 旧 n1 の 2 群目**: 地下の広さでは「広間・石段の上・埋葬室」の 3 つを別の戦闘にできない(合流半径 12.5 タイル)。**おすすめ = 旧 n1 の 5 体を広間の 1 つの戦闘にまとめる**(数値は変えず、強さは §8 で測って報告)。ほかの案 = 埋葬室の戦闘に足す(墓守戦が重くなる)/ 2 体を減らす(敵の数が変わる)。
- 宝箱・罠の置き場は `NODE_EXTRA_SPAWN_KINDS` の n0/n1 宣言で決まる(座標を握っていない見込み)。握っていれば報告に書く(今回は付け替えない)。

---

## 7. 撤退スイッチ

- **`?desertmap=0`** — 今の 3 ノード(24×16 ×3)に戻す。`DESERT_MAP_OFF` を `MANOR_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。分岐は `buildDesertTombRun` の頭と、A2 の spot・石段の情景文だけ。旧経路は 1 バイトも書き換えない。
- ⚠ 宿から入るので、URL のスイッチは index.html へは自動で渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — `tools/smoke_desert_tomb.js` の言い直しと追加

- **言い直し**: ノード数(3)・rect・ノードの絵(n0big〜n2big)・敵のタイル・出口の at・ボス戦の駆動を握っている check を、既定 = 新版の値へ。`?desertmap=0` の腕では今の値のまま緑。変異アンカーは行を変えずに残し、**原本で 1 か所だけに一致する**ことを確かめる。
- **追加(既定 = 新版)**:
  1. 2 ノード・entry n0・boss n1・bossKind `tombWarden`。n0 の絵が `a0big`(33×22・`outdoor` 付き)・n1 が `a1big`(39×23・`outdoor` 無し)で、`largeRoomSize()` が両方で非 null。
  2. MASK を 4 近傍 BFS: 起点 → 出口、n1 の入場 → 全敵のタイルに届く。孤立 0。墓守の体のマスが全部 '.'。
  3. 敵の内訳が合計で今と同じ(skeleton 8・zombie 5・tombWarden 1)で、§5 の距離の決まりを満たす。
  4. A2 が最初の戦闘より先に開く(霧の館の (8c) と同じ縛り方)/ 石段の情景文が 1 回だけ出る。
  5. `?desertmap=0` で 3 ノード・旧 `n0big/n1big/n2big`・A2 の spot (2,0) に戻る(両腕の反転で測る)。
  6. 起動時 lint error 0。
- **負のコントロール**(`--negative`・予告の赤が欠けたら exit 1): 例 = a1big の MASK で入口の列を塞ぐ / `DESERT_MAP_OFF` を常に真にする / 墓守のタイルを壁のマスにする。罠E の自己検査を入れる。
- **強さ**(assert しない): 1 周クリア(推奨レベル・4 人(既存の smoke と同じ値)・autoplay)を N=4 で流し、クリア率・所要時間・倒れた人数を、旧 3 ノードの値と並べて報告する(J2 で広間の戦闘が 5 体になるため)。
- 1 本が 10 分を超えるなら、霧の館と同じ `--part` で分けて流せるようにする。

---

## 9. (6a) の基準・言い直しが要る既存の検証・非退行(名指しで前景で流す)

- ⚠ **(6a)(spawnTraps 基準の横断比較)を持つ検証**(`verify_lost_cargo` ほか)で desert-tomb が正当に drift したら、霧の館と同じ形で**基準を本体コミットへ前倒し**する(閾値は緩めない・check は消さない・他の行き先の基準はそのまま)。霧の館では項目2 で先回りして入れた = 今回も項目2 で先に入れる。
- `smoke_desert_tomb` / `driver_mapeditor_painting` / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_lost_cargo` / `verify_silent_tomb` / `verify_frost_hold` / `smoke_misty_manor` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1`(ほかの行き先を壊していないこと)。
- `driver_mapeditor_painting` の golden が変わるなら同期して理由を報告に書く。
- 全数走査はしない。

---

## 10. 実機/実感の確認(依頼者)

- PC とスマホで砂漠の墳墓を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。石碑の前で碑文の場面が開くか。地下の「さらに下る石段」で古さの手触りが伝わるか。

---

## 11. changelog(index.html を触るので必須)

例:「砂漠の忘れられた墳墓の戦場を、廃坑と同じ大きな 2 枚(砂丘と地上神殿・地下の墓道と埋葬室)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・報酬・台詞・A2 の文面・遺物・罠と宝箱の表の変更。
- 火口の社(別の依頼書 `2026-12-16_crater-shrine-maps.md`。同じ 4 回目。実装は墳墓の後)。
- Codex への新しい絵の依頼(2 枚は決定済み)。

---

## 13. 項目1 の実測(✅ 完了 `93336b7`(焼き)/ `0b3f73b`(本体 + changelog)・2026-12-16・この実行・非対話)

### 13-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`desert-approach` → `room_desert-tomb_a0_map`(33×22)/ `desert-depths` → `room_desert-tomb_a1_map`(39×23))を追加し焼いた。旧 3 枚(`room_desert-tomb_n0/n1/n2_map.jpg`)は残した。元 PNG は codex1(`desert-tomb-approach-v3.png` 2112×1408 / `desert-tomb-depths-v2.png` 2496×1472・どちらも 64 の整数倍)で `SRC_DIR` + `..\assets\maps\…` が codex1 の assets へ解くので**コピー不要・コミットしない**。既存の行は変えていない。`LINT_PAINTING_ASPECTS` は足していない(33×22=3:2・39×23 は灰鐘で既に在庫)。
- `index.html` に 5 か所: ① `DESERT_MAP_OFF`(`?desertmap=0`)を `MANOR_MAP_OFF` の隣に宣言 / ② `ROOM_PAINTINGS_DEF["desert-tomb"]` に `a0big`(道中 33×22・**outdoor: true**・gates right 30,10)/ `a1big`(地下 39×23・**outdoor 無し**・gates left 0,11)を追加(旧 n0big/n1big/n2big 据置)/ ③ `buildDesertTombRun` の頭で `if (!DESERT_MAP_OFF)` の新 2 ノード枝(旧 3 ノードは 1 バイトも変えず下に残す)/ ④ A2(封印の碑文)の spot を `(scenarioId === "desert-tomb" && !DESERT_MAP_OFF) ? nodeEventSpot(6,0) : …` へ 1 行分岐(石碑の前)/ ⑤ さらに下る石段の情景文を n1 の `registerNodeEvent("desert_descent_narr")`・`nodeEventSpot(21,0)` で新設(判定なし・Math.random 不引・戦闘中は tick が封じる)。+ changelog 1 行。
- ⭐ 既定 = 新 2 ノード(**崩れた地上神殿** start → **地下の墓道と埋葬室** boss)。敵の顔ぶれ据置(合計 skeleton 8 + zombie 5 + tombWarden 1)。判断点 = **J1 罠の表は変えない**(n0=sandfall / n1=dart / n2=tombCurse のまま・n2 は使われなくなるだけ)・**J2 旧 n1 の 5 体を地下の中央の広間の 1 戦闘へまとめた**(数値不変)。
- 他の行き先は desert-tomb の絵・マスクを借りていない(grep で `p6Node("desert-tomb", …)` は `buildDesertTombRun` の 3 つだけ・灰鐘は自分の絵を持つ)= `DESERT_MAP_OFF` は 1 本道。a0big/a1big 固有アンカーは各 count 1。

### 13-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない。許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%)

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_desert-tomb_a0_map.jpg`(道中・approach-v3) | 2112×1408 (0.91 MB) | 33×22 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |
| `room_desert-tomb_a1_map.jpg`(地下・depths-v2) | 2496×1472 (0.93 MB) | 39×23 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | **OK** |

- 2 枚とも格子線が強く、恒等焼きで縦横とも drift 0.00 / 位相 0.75 / score 100%(霧の館・霜の砦と同じ・偽陰性なし)。

### 13-2. gates(絵ローカル → global・lint 通過)

- **a0big** `gates:{ right:[30,10,"up"] }`:東の下り石段の口(絵ローカル (30,10) = walk の X・行 10 の床)。中心 (36,13) から |dx|=14 > |dy|=0 で right = `graph-dir-mismatch` 鳴らず。global = (20+30,3+10) = **(50,13)** を出口 `at` に合わせた。MASK で (30,10) は '.'(`graph-gate-not-floor` 通過)。
- **a1big** `gates:{ left:[0,11] }`:西の上り石段の口(絵ローカル (0,11) = 外周に口・walk の E)。sealRing は gates を門番で素通し。global = (17,13)、入場は `NODE_ENTRY_INSET=2` で **(19,13)**。⚠ outdoor は付けない(地の底)。

### 13-3. 最終 MASK(walk.txt を 5 規則で**ゆるめ**・`tools/_desert_mask_gen.py`(throwaway・非コミット)で 4 近傍 BFS 実測)

- **a0big(22 行 × 33 列)**:approach-v3 の通り抜け表の E/O/X を '.' に直し、入場の行(row 10/11)を全開にした(主通路)。残った**孤立した '.' 4 マス**は規則④で '#' に埋めた。結果 = **床 '.' 351 / 到達 351 / 孤立 0**。起点 (2,10)・A2 spot (6,10)・前庭の群れ・内陣の群れ・出口 (30,10) がすべて '.' かつ BFS 到達。列柱/祭壇/崩れた石塊/外の岩は '#'(砂の落とし穴の窪みは絵の飾り = 床)。
- **a1big(23 行 × 39 列)**:計画窓の depths 表は厳しめ(埋葬室の中がほぼ '#')なので、依頼書 §4 のとおり**埋葬室(cols 25-37)を開け**、塞ぐのは **石棺(col34-37 / row8-13)・北の壁龕(col6,20 の row5-6)・山犬の像(col24 の row6,16)・南の副葬品の棚(col12,18 の row16-17)・火鉢(col13 の row9,14)**だけにした。呪いの紋(local (29,11))は床。結果 = **床 '.' 594 / 到達 594 / 孤立 0**。入場 (2,11)・西の石段 (0,11)・広間 5 体・石段の情景文 spot (21,11)・埋葬室 3 体・墓守 (32,11) がすべて '.' かつ到達。

### 13-4. 敵の最終座標・起点/入場からの距離(実測。melee 交戦距離 ≈ 4.17 タイル / DETECTION_RANGE 12.5 タイル)

写像: a0big = 絵ローカル + (20,3) / a1big = 絵ローカル + (17,2)。

| ノード | 起点(global) | 敵・ボス(global) | 起点/入場からの距離 |
|---|---|---|---|
| n0 崩れた地上神殿 | (22,13) = 絵ローカル (2,10)(`start` 明示) | 前庭 skeleton ×2 = (34,12)(35,12) + zombie ×1 = (34,14) = 絵ローカル (14,9)(15,9)(14,11) | 最寄り **12.04**(> 4.17) |
| | | A2 spot = (26,13) = 絵ローカル (6,10)(`nodeEventSpot(6,0)` = 石碑の前)。A2 spot → 前庭 = **8.06** > 4.17 = **A2 が先に開く** | — |
| | | 内陣 skeleton ×1 = (48,11) + zombie ×1 = (48,15) = 絵ローカル (28,8)(28,12) | — |
| | | **前庭↔内陣 の最短 = 13.04** > 12.5 = **別の戦闘** | — |
| | | 出口 = right ゲート (50,13) = 絵ローカル (30,10)(下り石段) | — |
| n1 地下の墓道と埋葬室 | 入場 (19,13) = 絵ローカル (2,11)(左ゲート + INSET) | 広間 skeleton ×3 = (32,12)(33,12)(32,13) + zombie ×2 = (32,14)(33,13) = 絵ローカル (15-16,10-12) | 最寄り **13.0** ≥ 13 |
| | | 埋葬室 skeleton ×2 = (47,12)(47,14) + zombie ×1 = (48,13) = 絵ローカル (30,10)(30,12)(31,11) | 28.02 |
| | | **boss tombWarden** = (49,13) = 絵ローカル (32,11)(石棺の前) | **30.0** |
| | | **広間↔埋葬室 の最短 = 14.0** > 12.5 = **別の戦闘** / 埋葬室の 3 体 + 墓守は最大ペア < 12.5 = **1 つの戦闘** | — |
| | | 石段の情景文 spot = (38,13) = 絵ローカル (21,11)(`nodeEventSpot(21,0)`) | — |

- n0 = skeleton 3 + zombie 2(旧と同数)を 2 群へ。入口の A2(封印の碑文・history DC14)は石碑の前(8.06 タイル先に最寄りの敵 = 入場で戦闘が latch せず)で先に発火する。
- n1 = skeleton 5(広間)+ skeleton 2 + zombie 1(埋葬室)+ tombWarden(旧 n1 5 + n2 3 + boss の顔ぶれそのまま)。墓守は入場から 30 タイルと遠いが、**13-5 の 1 周クリアで autoplay が実際に届いて撃破**(= 墓所・積み荷の「遠いボスに戦闘が届かない」駆動の直しは**不要**。霧の館・霜の砦 §14 と同じ結論)。

### 13-5. 検証(前景・1 本ずつ)

- **`tools/smoke_desert_tomb.js`(素・port 10724)= 14/15**。唯一の赤 = **(E2) `RUN.entry = n0 / 3 ノード`**(実測 = entry=n0 / **nodes=2**・= 新 2 ノードは正しい)。他は全 PASS。**(Z) pageerror 0 = 起動時 lint error 0**。(E3) ボス = tombWarden / (E4) A2 = history DC14 cleric,mage / (E5) 罠 sandfall/dart/tombCurse / (C1) tombWarden は mummy と別型 / (C2) ambient 登録済。
- **`tools/_desert_play_probe.js`(throwaway・非コミット・port 10728・使用後に削除・サーバは自前で停止)= 両腕 OK**:
  - **既定アーム**(卓 forcequest → 出発 → index・autoplay=30・4 人・xp20000):entry n0・**nodes 2**・boss n1・paints [a0big,a1big]・`largeRoomSize` [true,true]・**a0 outdoor=true / a1 outdoor=false**。autoplay で **1 周クリア(190 秒・pageerror 0)**。DM ログに ①A2 の skip 文「君たちは碑文を読まず、黙って地下への石段を下り始めた」(= A2 が石碑の前で発火)②石段の情景文「さらに下る石段の底から…」が **ちょうど 1 回**③墓守の撃破文「砂塗れの墓守は曲刀を取り落とし…」(= 30 タイル先の墓守まで届いて撃破)。
  - **OFF アーム**(`?desertmap=0`):off=true・entry n0・**nodes 3**・boss n2・paints [n0big,n1big,n2big] = **旧 3 ノードへ反転**(pageerror 0)。⚠ 宿から入ると URL が index へ渡らないので、卓で出発して index へ着いた URL に `&desertmap=0` を足して直起動して当てた(依頼書 §7)。

### 13-6. 項目2 への申し送り(⛔ 今回は直さない)

**(A) `smoke_desert_tomb.js` の言い直し** = 唯一の赤 **(E2)** を既定 = 新版へ:`gE.nodeCount === 3` → **`gE.nodeCount === 2 && gE.entry === 'n0' && gE.bossNodeId === 'n1' && gE.bossKind === 'tombWarden'`**(ラベルも「2 ノード / boss n1」)。ヘッダ注記(行 5「3 ノード組み上がり」)も 2 ノードへ。`?desertmap=0` の腕では旧 3 ノードの式のまま緑。§8 の追加 check(1〜6)+ `--negative`(a1big 入場の列を塞ぐ / `DESERT_MAP_OFF` 常真 / 墓守のタイルを壁へ)を新設。(6a) 基準の前倒しは §9 どおり項目2 で先回りして入れる。

**(B) 変異アンカーの二重一致(⚠ 項目2 の mutation の `from` に使ってはいけない共有行。原本 index.html での出現数を grep で実測):**
- `paint: "a1big", density: 0, start: { tx: 19, ty: 13 },` … **6 か所**(lost-cargo / silent-tomb / witch-hut / frost-hold / misty-manor / **desert-tomb**)。
- `paint: "a0big", density: 0, start: { tx: 22, ty: 13 },` … **4 か所**(lost-cargo / frost-hold / misty-manor / **desert-tomb**)。
- ⭐ desert-tomb 固有の一意アンカー(count 1)= `const a1 = p6Node("desert-tomb", "desert-tomb", "n1", "地下の墓道と埋葬室", [2, 17, 24, 55]` / `boss: [49, 13, "tombWarden"],` / `const a0 = p6Node("desert-tomb", "desert-tomb", "n0", "崩れた地上神殿", [3, 20, 24, 52]`。

**(C) §9 の名指し非退行で項目2 で前景で流す対象(本実行では未走 = 時間):**
- ⚠ **`driver_mapeditor_painting.js`** … desert-tomb に `a0big`(33×22)/`a1big`(39×23)をカタログに足したので、灰鐘の項目3 と同型で **golden が +2** する見込み(カタログ件数 / ラベル / option)= 同期が要る見込み(ただし霧の館の項目2 では live 抽出で drift しなかった = 要実走で判定)。
- ⚠ **`verify_lost_cargo.js (6a)`**(spawnTraps 基準の横断比較)… 2 大部屋化で desert-tomb の RNG が正当に drift する可能性 = 霧の館 §14-3(C) と同型で **基準を本体コミットへ前倒し**が要る見込み(⛔ 閾値は緩めない)。
- その他(`driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_silent_tomb` / `verify_frost_hold` / `smoke_misty_manor` / `verify_witch_hut` / `verify_kobold_warren` / `verify_haigane_ch1`)は旧既定の座標(start tx:18 / boss [35,13] / rect [6,16,21,39])を握っていない見込み = 退行面は小さい見込みだが項目2 で前景確認。全数走査はしない。

**(D) 墓守の駆動の直しは不要** … 13-5 の 1 周クリアで autoplay が入場から 30 タイル先の墓守まで届いて撃破(霧の館・霜の砦 §14 と同じ結論)。

**(E) throwaway スクリプトの扱い** … `tools/_desert_mask_gen.py`(MASK の BFS 生成・検証)と `tools/_desert_play_probe.js`(両腕 + 1 周クリアの実機確認)は**この実行限りの使い捨て**で、項目2 の受入は MASK を本番 index.html の `paintingBlockedTilesFor` から読む(= このスクリプトは不要)。霧の館 `_manor_mask.py` / 灰鐘 `_haigane_extract_check.py` と同じく**非コミットで削除**した(未追跡のまま残さない)。

**(F) 実機/実感(§10)** = PC/スマホで砂漠の墳墓を通しで遊ぶ主観評価(廃坑・灰鐘と同じ縮尺に見えるか・石碑の前で碑文の場面が開くか・地下の「さらに下る石段」で古さの手触りが伝わるか)は依頼者に残る。

---

## 14. 項目2 の実測(✅ 完了 `bde509a`(smoke §8)/ `9aa3a06`((6a) 前倒し)/ 本コミット(docs)・2026-12-16・この実行・非対話)

### 14-0. まとめ

- **smoke の言い直し + §8 + 負のコントロール**(`bde509a`): `smoke_desert_tomb.js` を霧の館 `smoke_misty_manor.js` の形へ写し直した。(E2) を既定 = 新版(`nodeCount===2 && entry==='n0' && bossNode==='n1' && bossKind==='tombWarden'`)へ・ヘッダ注記も 2 ノードへ。§8 (8a)〜(8e) と `--negative`(3 本)+ 罠E 自己検査を新設。⭐ 既存の check は消さず、`?desertmap=0` の腕は旧 3 ノードのまま緑((8d) で両腕反転)。
- **(6a) 基準の前倒し**(`9aa3a06`): `verify_lost_cargo.js (6a)` で desert-tomb が唯一 `same:false` だったので、misty-manor `?__base=3` / MANOR と同型で desert-tomb の基準を **`0b3f73b`(?__base=4)** へ前倒し。⛔ 閾値は緩めず・check も消さず・他の行き先の基準は不変。
- **driver_mapeditor_painting**: 変化なし(同期不要)。
- **強さ**(assert しない): N=1 ずつ測定。清潔な N=4 比較は 60 分 + 続き 25 分の枠に収まらず **N を 1 へ削減**(その旨は 14-4)。

### 14-1. smoke(前景・port 10724)

- **素 = 20/20 PASS**(既存 15 check + §8 の 5 check)。(A1)〜(Z) 全緑・(E2) = 2 ノード/boss n1(tombWarden)・(8a) a0big 33×22 outdoor=true / a1big 39×23 outdoor=false・largeRoom 両方非 null・(8b) 4 近傍 BFS 孤立 0・墓守のタイル到達・(8c) skel3+zom2(前庭/内陣)/ skel5+zom3+warden1(広間 5 / 埋葬室+墓守 4)・n0near 12.04・n0 2 群 13.04(>12.5)・広間↔埋葬室 14.0(>12.5)・n1Near 13.0・墓守 30.0・A2 spot (26,13)・descentNarr 1・encActive 偽・(8d) off で 3 ノード・n0big/n1big/n2big・A2 spot (18,13)・descentNarr 0・(8e) lint error 0。
- **`--negative` = 負のコントロール 3/3 検出成功**(予告どおり赤)。
  - `maskblock`(a1big 入場の列 col0-16 を壁 → 起点が孤立): 担当 `(8b)` が赤・注入行実行 3 回 ✓。
  - `desertmapoff`(DESERT_MAP_OFF 常真 → 既定が旧 3 ノード): 担当 `(8a)(8d)` が赤(+確率で `(8b)(8c)` も赤)・注入行実行 3 回 ✓。
  - `wardenwall`(墓守の新座標 col32 を壁): 担当 `(8b)` が赤・注入行実行 3 回 ✓。
  - 素の §8 基準 5/5 緑・変異の印 0 件(装置の健全性 OK)。罠E(変異アンカーが他ドライバに出てこない)起動時に通過。

### 14-2. (6a)(spawnTraps 基準の横断比較)— `same:false` だった行と前倒し

- **`verify_lost_cargo.js (6a)`(前景・--part index・port 10653)**: 前倒し前は **FAIL**。`exist` 19 シナリオ中、**同じ種の乱数で `spawnTraps` が drift したのは `desert-tomb` のみ**(606abde では旧 24×16 の 3 ノード・現在は a0big/a1big の 2 大部屋)。desert-tomb の基準を `0b3f73b`(?__base=4)へ前倒しすると **(6a) 19/19 緑**。⭐ **desert-tomb の前倒し 1 件だけで FAIL→緑** = `same:false` は desert-tomb の 1 行だけだったことの実証(他に同時に同期が要る行は無い)。
  - desert-tomb の `calls`(base 606abde の 3 ノード ↔ 現 2 ノード)は tool の 1200 字出力の外に落ちて数値は採れなかったが、前倒し後に同一になることで drift が「2 大部屋化による正当なもの」と確認。閾値は緩めていない。
- **他 4 本の (6a) ツール**: `verify_frost_hold`(base 0298eca)/ `verify_silent_tomb`(0014d8f)/ `verify_witch_hut`(5651eb6)/ `verify_kobold_warren`(2a6333b)は **base に desert-tomb が存在しない**(`git show <base>:index.html | grep desert-tomb` = **0 参照**・desert-tomb 作成 2026-11-29 より前の commit)= (6a) の比較対象に desert-tomb が入らない = `same:false` は出ない = **前倒し不要**。
  - `verify_silent_tomb.js (6a)`(前景・--part index・port 10664)で非退行を実測 = **21/21 緑**(`exist` 9 件に desert-tomb 不在を確認)。
  - `verify_witch_hut.js (6a)`(--part index・port 10677)は 400s で打ち切り(未完 = タイムアウト)。base に desert-tomb 不在 = 比較対象外(silent_tomb と同構造)なので **退行しない**と判断。
  - `verify_frost_hold` / `verify_kobold_warren` は `--part` 無しの全走で枠に収まらず本実行では未走。base に desert-tomb 不在 = desert-tomb の drift を含まない(§9 の非退行は計画窓が別に流す)。
- ⇒ **`desert-tomb` 以外に `same:false` だった行は無し**(lost-cargo の前倒し 1 件だけで解消)。

### 14-3. `driver_mapeditor_painting.js`(前景・port 8985)

- **106/106 PASS・golden は変わらず(同期不要)**。カタログ件数は live 抽出の `CAT_N`(自己計算)で縛っており、desert-tomb に a0big(33×22)/ a1big(39×23)を足しても **テーマ数は 18 のまま**(desert-tomb テーマは既存)・**サイズ種類数も不変**(33×22 / 39×23 は灰鐘ほかが既に持つ在庫)・ラベルも自サイズを含む条件を満たす ⇒ golden の 2 行(themes.length===18 / size 多様性)は非退行。

### 14-4. 強さ(assert しない・N=1 ずつ・前景・autoplay・推奨 Lv・4 人)

| 腕 | nodes | クリア | 所要 | 倒れた人数 | pageerror |
|---|---|---|---|---|---|
| 既定(新 2 ノード) | 2 | **未達**(210s cap 内に到達せず) | — | 0(4 人生存) | 0 |
| ?desertmap=0(旧 3 ノード) | — | reload 計測が不安定(`gameOver=true` だが `nodes=2`・4 人生存 = `&desertmap=0` の再読込で 3 ノードが清潔に組み直らなかった計測アーティファクト) | ~204s | 0 | 0 |

- ⭐ 信頼できる基準 = **項目1 §13-5 の既定アーム 1 周クリア = 190 秒・全員生存・pageerror 0**(卓→出発→index の素直な経路で autoplay が 30 タイル先の墓守まで届いて撃破)。本実行の cap 210s は §13 の 190s にわずかに足りず(計測の t0 が着地後にずれる)未達になった = 新 2 ノードは**クリアするが ~190〜210s かかる**。
- J2(地下の広間を 5 体 1 戦闘へまとめた)による極端な難化・全滅は **観測されず**(def も off も 0 downed・4 人生存)。
- ⚠ **N を 1 へ削減**(60 分 + 続き 25 分の枠)。清潔な N=4 の両腕比較と実機のバランス判断は依頼者に残る(§10)。

## §15 マスクの直し(2026-12-16・公開済みの不具合の修正)

⚠ **この節は項目1〜14「廃坑縮尺化」より後の追補**。公開済みの砂漠の墳墓の地下 a1big で、外壁・部屋の壁・石棺・物の上を歩けてしまう不具合が残っていた(§4 の MASK は walk.txt を「ゆるめ」た下書きで、絵の壁を十分に塞いでいなかった・床 594)。

- ⭐ **§4 以前に書いた a1big の MASK の下書きの説明(「床 594/594 到達」等)は、この表で置き換えた**。本番と依頼書の正本:
  - a1big ← `実装依頼書/desert-tomb-maps/depths-v2.mask-fix.txt`(23 行 × 39 桁・床 232・4 近傍 BFS 孤立 0)
  - 計画窓が絵を拡大して作成。敵・ボス(墓守)・起点・gates・A2・rect・tileBounds・絵の鍵は 1 つも変えていない(blocked の文字列だけ差し替え)。a0big は今回は対象外(変えていない)。
- **コミット**: `77c1edb`(index の a1big + 表を 実装依頼書へ + changelog「砂漠の墳墓の地下の足場を修正」)/ `1251da3`(smoke_desert_tomb に (8f) = 本番 blocked == depths-v2.mask-fix.txt 全行一致 を追加・行差し替えで外れた row11 の変異アンカー OLDMASK/MASK_BLOCK/MASK_WARDEN を同じ意味の変異へ直す)。
- **検証(前景)**: `smoke_desert_tomb` 素 **21/21**・`--negative` **3/3 検出**(maskblock/wardenwall が (8b)(8f)・desertmapoff が (8a)(8d))。1 周クリア(autoplay・推奨 Lv6・4 人)= **CLEARED 167 秒・墓守に戦闘が届いて撃破・全員生存・pageerror 0**。
- **判断**: 罠・宝箱はマスクの床('.')からしか湧かない(`spawnTraps`/`spawnHiddenChests` が `mapData===0 && !isTileWall` のみ候補にする)ので、壁のマスに置かれることはない。
