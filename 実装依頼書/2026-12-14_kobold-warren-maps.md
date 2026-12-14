# コボルドの巣穴のマップを廃坑の縮尺へ — 2 部屋(23×15・23×16)を 2 枚(道中 33×22・巣穴 39×23)に

- **起草**: 2026-12-14(計画窓) / **ステータス**: **承認済 2026-12-14**
- **依頼者の決定(2026-12-14)**: 戦闘マップ描き直しの 1 回目。絵は **道中 v3(`warren-approach-v3`)と巣穴の中 v2(`warren-inside-v2`)で採用**。北回りの道(約 1.4 マス)の直しは不要。「灰鐘と同じように、ゲームへの差し替えを 1 か所ずつ裏で進め、テストが全部通ったらプッシュまで」。
- **前例(写す元)**: 灰鐘 第1話 `実装依頼書/2026-12-13_haigane-ch1-maps.md`(`HAIGANE_MAP_OFF`・`a0big/a1big`・2 ノード)と廃坑 `buildGoblinMineRun`。⭐ **やり方は灰鐘と同じ**。迷ったら灰鐘の実装(main の `buildHaiganeCh1Run`・`ROOM_PAINTINGS_DEF["haigane-ch1"].a0big/a1big`・`verify_haigane_ch1.js` の追加 check)を読んで同じ形にする。
- **今の巣穴**: 依頼書 #103(`buildKoboldWarrenRun` の 2 ノード・`ROOM_PAINTINGS_DEF["kobold-warren"]` の `n0big`/`n1big`)と #111(卵の親 `EGG_PARENT_ON`・`SCENARIO_NODE_EXTRAS["kobold-warren"]`)。本件は**部屋の作りだけ**を差し替える。敵の数値・報酬・台詞・語り・卵の仕掛けは変えない。
- ⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**測り直す。

---

## 0. 項目の割り方(裏実行 2 回)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み + 2 ノードの本体 | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / MASK 2 枚(§4)/ `WARREN_MAP_OFF`(`?warrenmap=0`)+ `buildKoboldWarrenRun` の新しい 2 ノード / 卵の親の座標の付け替え / 旧 2 ノードは無改修で残す | 3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0・1 周クリア(Lv3・4 人)・`?warrenmap=0` で今の 2 ノード |
| 2 受入 | `verify_kobold_warren.js`・`verify_egg_parent.js` ほかの言い直し + 新しい check(§8)/ 名指しの既存の検証(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑 |

---

## 1. 目的

1. 巣穴の戦闘マップを、廃坑・灰鐘 第1話と同じ縮尺・描き込みにする(1 枚が大きく、自動で引きのズームが掛かる)。
2. 話の流れ「村はずれの丘 → 巣穴の口 → 罠の穴 → 赤い竜の祭壇」を、**道中 1 枚 + 巣穴 1 枚**で見せる。
3. 旧 2 部屋はスイッチで戻せるように残す。

---

## 2. 着手前に名前で測ること(計画窓が main `91fd806` で見た目安)

- `buildKoboldWarrenRun`: n0 村はずれの丘 `[6,17,20,39]`(23×15)・n1 赤い竜の祭壇の間 `[6,17,21,39]`(23×16)。`p6Node` 型・id は n0/n1。出口 `{to:"n1",dir:"right",at:[39,13],hint:null}`。
  - n0 slots: kobold ×3(丘の群れ)+ kobold ×2(巣穴の見張り)。n1 slots: kobold ×3 + boss `koboldChief`。
- `ROOM_PAINTINGS_DEF["kobold-warren"]` = `n0big`(outdoor)/`n1big`。テーマ `kobold-warren`(非屋外・⛔ FIELD_THEMES に入れない)。
- `SCENARIO_NODE_EXTRAS["kobold-warren"]` = `EGG_PARENT_ON ? { n1: { spawns: [["redDragonWyrmling", 34, 17]] } } : {}`(global 座標 = 旧 n1 の絵ローカル (17,11))。
- `NODE_EXTRA_SPAWN_KINDS`(`t["kobold-warren"] = { n0: ["search","loot"], n1: ["search"] }`)・`ROAD_CHEST_GOLD`・`SCENARIO_NARRATIONS`・卵の語りの splice・`?graph=0` 用の `SCENARIOS` の spawns = 変えない。
- `kobold-warren` を参照する tools(計画窓の grep): `verify_kobold_warren` / `verify_egg_parent` / `verify_egg_danger` / `driver_mapeditor_painting` / `verify_swamp_novice` / `verify_clear_narration` / `verify_clear_voice` / `probe_phase2_live_narration` / `verify_quest_*` / `verify_npc_crowd` / `verify_plaza_map` / `verify_tavern_map` / `verify_world_map` / `verify_lost_cargo` / `verify_silent_tomb` / `make_grid_map.py`。⭐ このうち**座標・rect・n0big/n1big・ノード数**を握っているものだけが言い直しの対象。実装窓は grep で特定して報告に書く。
- `LINT_PAINTING_ASPECTS` には 33×22(3:2)と 39×23 が既にある(灰鐘で足した)= 足さない。実測で確かめる。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行: `"warren-approach"`(src `r"..\assets\maps\warren-approach-v3.png"`・out `"room_kobold-warren_a0_map"`・phase (0,0)・period (64.000,64.000)・cells (33,22)・tile 64)/ `"warren-inside"`(src `r"..\assets\maps\warren-inside-v2.png"`・out `"room_kobold-warren_a1_map"`・cells (39,23))。灰鐘の 2 行の書き方に合わせる。⚠ out 名は旧 `room_kobold-warren_nN_map` と衝突させない |
| `assets/` | 焼き上がり `room_kobold-warren_a0_map.jpg` / `room_kobold-warren_a1_map.jpg`(旧 2 枚は消さない) |
| `index.html` | `WARREN_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["kobold-warren"]` に `a0big`・`a1big` を足す(旧 2 キーはそのまま)/ `buildKoboldWarrenRun` の頭で `if (WARREN_MAP_OFF) { …今の 2 ノードをそのまま… }` と新しい 2 ノード / 卵の親の座標を新版で付け替え(§6)/ changelog |
| `tools/verify_kobold_warren.js` ほか | §8・§9 |

⛔ **触らない**: 旧 2 ノードの中身(`WARREN_MAP_OFF` の枝)・旧 `n0big/n1big` と旧 jpg 2 枚・`buildScenarioRun` の振り分け行・`ENEMY_TYPES` の数値・`SCENARIOS["kobold-warren"]` の報酬と台詞・語り・`tavern.html`・`world.html`・`audio.js`・`js/map-walk.js`・`js/npc-crowd.js`・`js/handout-cards.js`。

---

## 4. 地図 — 格子の検算 → 焼き付け → MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/warren-approach-v3.png`(2112×1408・33×22)/ `warren-inside-v2.png`(2496×1472・39×23)。どちらも `-nogrid` 版あり。格子は原点 (0,0)・64.000px(コードで重ねた線)。
- **焼き**: 上の 2 行で焼き、`--check` で 3 指標(drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%・⛔ 閾値を緩めない)。
- **MASK の下書き**(⭐ 計画窓が絵を目盛り付きで見て書いた通り抜け確認の表。`#` = 通れない): `C:\Users\PC_User\AppData\Local\df-duet\notes\kobold-warren-maps\approach-v3.walk.txt` / `inside-v2.walk.txt`。2×2 の駒で入口 → 出口・開けた場所まで届くことは確認済み。
  - ⚠ この表は**厳しめ**(岩や茂みが少しでもかかるマスは `#`)。MASK は灰鐘と同じ 5 規則でゆるめて書き直す: ① 外周は `.`(sealRing が塞ぐ)② 平置きの物(草・骨・小石・敷物・倒れた板)は塞がない ③ 通れない物(岩・土の壁・大きな茂み・柵・囲い・見張り台・祭壇・檻・水)は塞ぐ ④ 入口の行は開ける ⑤ 孤立 0(4 近傍 BFS)。敵のタイルは全部 `.`。
  - 道中: 西の端 (0,10) が入口。東の巣穴の口 (30,10) の先が出口。南西の羊の囲い(列 0〜7・行 13〜20)と南の小川は塞ぐ。北回りの道は幅 1.4 マスのままでよい(依頼者の決定)。
  - 巣穴: 西の端 (0,10) が入口。東の祭壇(絵ローカル 列 33〜37・行 7〜14 のあたり)は塞ぐ。中央の岩の島(列 12〜16・行 10〜12)・檻・骨の山・見張り台は塞ぐ。
- **gates**(絵ローカル): 道中 `a0big` = 右の出口(巣穴の口・行 10 のあたり)/ 巣穴 `a1big` = `left:[0,10]`。`outdoor:true` は道中だけ。⚠ lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通る値に合わせる(灰鐘の a0big の `right:[29,5,"up"]` の書き方を参考に)。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は廃坑・灰鐘と同じ(中心 col 36 / row 13 がそろう): **n0 道中 = `[3,20,24,52]`(global = 絵ローカル + (20,3))/ n1 巣穴 = `[2,17,24,55]`(global = 絵ローカル + (17,2))**。

| | n0「村はずれの丘」(start) | n1「赤い竜の祭壇の間」(boss) |
|---|---|---|
| 絵 | `a0big`(道中 v3) | `a1big`(巣穴 v2) |
| 起点 | 西の道 絵ローカル (1,10) → global (21,13)(`start` を明示) | 左ゲート (0,10) → global (17,12)、`NODE_ENTRY_INSET` で (19,12) |
| 敵 | 丘の群れ kobold ×3 = 入口の空き地の北(絵ローカル (6,7)・(7,7)・(7,8) 付近)。巣穴の見張り kobold ×2 = 巣穴の口の前の広場(絵ローカル (26,8)・(27,11) 付近) | 族長 `koboldChief` = 祭壇の前(絵ローカル (31,10) 付近)。手下 kobold ×3 = その前((29,9)・(29,11)・(28,10) 付近) |
| 出口 | 巣穴の口 → n1(`dir:"right"`・at = gate の global・hint は今と同じ null) | `[]` |

- 敵の数と顔ぶれは今と同じ(n0 = kobold 5 / n1 = kobold 3 + koboldChief 1)。
- ⭐ 距離の決まり(今のコメントと同じ): 起点から最初の群れまで 5 タイル以上(交戦距離 400px ≒ 4.17 タイル)/ n0 の 2 群の最短は 12.5(DETECTION_RANGE)より十分大きく(目安 15 以上)= 別々の戦闘 / n1 は入場から 13 タイル以上 = 入場の語りの最中に戦闘が始まらない・4 体は 1 つの戦闘に入る。
- ⚠ 座標は目安。実装窓は MASK の `.` に乗ること・上の距離を実測で合わせる。`p6Node` は rect・`paint`・`density:0`・`start` を全部明示する(#53 の罠)。
- 大部屋のボスノードなので、玉座(祭壇の前)から `BOSS_APPROACH_TILES` 以内でボス扱い(既存の P8-2 がそのまま効く)。

---

## 6. 卵の親(#111)の付け替え

- 新版の n1 では、若い赤竜 `redDragonWyrmling` の座標を**祭壇の南の床**(絵ローカル (30,15) 付近 → global (47,17))に置く。`SCENARIO_NODE_EXTRAS["kobold-warren"]` を `WARREN_MAP_OFF` で分ける(旧版は今の `[34,17]` のまま 1 バイトも変えない)。灰鐘・沼の `SWAMP_CRYPT_OFF ? … : …` と同じ書き方。
- 族長たちと同じ戦闘に入る距離に置く(今の #111 の意図 = 祭壇で待っている)。MASK で `.`。
- 卵の語りの splice・`EGG_PARENT_ON` の門・`verify_egg_parent` / `verify_egg_danger` の意味は変えない(座標の言い直しだけ)。

---

## 7. 撤退スイッチ

- **`?warrenmap=0`** — 今の 2 ノード(23×15・23×16)に戻す。`WARREN_MAP_OFF` を `HAIGANE_MAP_OFF` の隣に同じ形で宣言(RUN の即時評価より前 = TDZ を踏まない)。分岐は `buildKoboldWarrenRun` の頭と `SCENARIO_NODE_EXTRAS` の 1 行だけ。旧経路は 1 バイトも書き換えない。
- ⚠ 宿(tavern.html)から入るので、URL のスイッチは index.html へは自動で渡らない。テストは index 直起動で両腕を当てる。

---

## 8. 受入 — `tools/verify_kobold_warren.js` の言い直しと追加

- **言い直し**: rect・ノードの絵(n0big/n1big)・敵のタイル・出口の at を握っている check を、既定 = 新版の値へ。`?warrenmap=0` の腕では今の値のまま緑。変異アンカーは行を変えずに残す。
- **追加(既定 = 新版)**:
  1. n0 の絵が `a0big`(33×22)・n1 が `a1big`(39×23)で、`largeRoomSize()` が両方で非 null。
  2. MASK を 4 近傍 BFS: 起点 → 出口、n1 の入場 → 族長・敵の全タイル・若い赤竜のタイル(EGG_PARENT_ON の腕)に届く。孤立 0。
  3. 敵の内訳が今と同じで、§5 の距離の決まりを満たす。
  4. `?warrenmap=0` で 2 ノード・旧 `n0big/n1big`・旧座標(若い赤竜 (34,17))に戻る(両腕の反転で測る)。
  5. 起動時 lint error 0(`graph-painting-aspect`・`graph-gate-not-floor`・`graph-dir-mismatch` を名指しで見る)。
- **負のコントロール**(`--negative`・変異を 1 本ずつ別起動・予告の赤が欠けたら exit 1): 例 = a1big の MASK で入口の列を塞ぐ / `WARREN_MAP_OFF` を常に真にする / 若い赤竜の新座標を壁のマスにする。罠E(自分のアンカーが他の `tools/*.js` に出ない)の自己検査を入れる。
- `verify_egg_parent.js` / `verify_egg_danger.js`: 若い赤竜の座標・n1 の rect を握っていれば新版の値へ言い直す(旧版の腕は今のまま)。

---

## 9. 言い直しが要る既存の検証・非退行(名指しで前景で流す)

- `verify_kobold_warren` / `verify_egg_parent` / `verify_egg_danger` / `driver_mapeditor_painting` / `verify_swamp_novice`(4b)(4c) / `driver_graph_p6` / `verify_clear_narration` / `verify_quest_walk` / `verify_haigane_ch1`(灰鐘を壊していないこと)。
- `driver_mapeditor_painting` の golden(テーマ数・サイズの種類数)が変わるなら、灰鐘の項目3 と同じく golden を同期して理由を報告に書く。
- 全数走査はしない(触るのは巣穴のノードだけ)。

---

## 10. 実機/実感の確認(依頼者)

- PC とスマホで巣穴を通しで遊び、廃坑・灰鐘と同じ縮尺に見えるか。北回りの細い道で隊列が詰まりすぎないか。

---

## 11. changelog(index.html を触るので必須)

例:「コボルドの巣穴の戦場を、廃坑と同じ大きな 2 枚(村はずれの丘・巣穴の中)に描き直しました」。

---

## 12. やらないこと

- 敵の数値・報酬・台詞・語りの変更。卵の仕掛けそのものの変更。
- 魔女の小屋ほか、ほかの行き先(魔女の小屋は次の実行で別の依頼書)。
- Codex への新しい絵の依頼(2 枚は決定済み)。
