# 探索の罠をいったん無しに（?fieldtraps）

- **ステータス**: **完了**（2026-12-24・ブランチ duet/20261224-1515・基準 main `a3c6f63`）。push はこの窓（監督側）が行う。
- **依頼**（坂田さんの決定・ボードから）: 探索の罠を、いったん無しにする。理由 = 罠を見つけたときに展開が遅くなる。
  範囲 = `spawnTraps` が床に置く罠（発見・解除の選択・発動のすべて）。罠のコードは消さず、URL のスイッチで戻せるようにする。既定は罠なし。
- **変えないもの**: 物語の場面の罠（使用人の縄の落とし穴・足場が砕ける場面）・ボス戦の仕掛け・宝箱の鍵（どれも `traps[]` の外）。
  罠のコード（発見・解除の選択・発動・武器化・heroAI の罠よけ）は 1 行も消していない。

## 作り（`index.html`）

| 場所 | 中身 |
|---|---|
| `FIELD_TRAPS_ON`（`TRAP_DECL_ON` の直後） | 既定 **オフ**。`?fieldtraps=1` で罠あり。index は酒場・ワールドからクエリ無しで開くので `sessionStorage "dragonfighters.fieldTraps"` へ写す（#113/#114 と同じ作法・タブを閉じるまで効く）。`?fieldtraps=0` で写しを消す。 |
| `spawnTraps` | 候補づくりと Fisher-Yates のシャッフルは今どおり回す（早期 return を足さない）。置く数だけ `FIELD_TRAPS_ON ? min(count, 候補数) : 0`。 |
| `fieldTrapGhosts` / `fieldTrapGhostAt`（`let traps` の直後） | 罠なしのとき、罠が置かれた**はず**のマス（シャッフル後の先頭 count 個）を覚える。見えない・踏んでも何も起きない。 |
| `spawnHiddenChests`・`spawnExplorationChests`・財宝の山の `isOccupied` | 「罠と同じマスは避ける」に `fieldTrapGhostAt(c, r)` を足した。 |
| `clearNodeArrays` | `traps` と一緒に `fieldTrapGhosts` も空にする。 |

### なぜ「置き場の覚え」まで要ったか

乱数の並びはシャッフルを回すだけで保てる。ただ、後ろの隠し宝箱・探索宝箱・財宝の山は**候補から罠のマスを抜いて**いたので、
罠を置かないだけだと候補の数が変わり、宝箱の位置と、その後の乱数の消費がずれる。罠が置かれたはずのマスを覚えて同じように避けることで、
罠以外の配置が 1 マスも動かないようにした（下の §乱数 で確かめた）。

### 罠が空になって変わること（コードは同じ・中身が空になるだけ）

- 部屋の探索判定: 罠の無い部屋は今までどおり「隠し宝箱・ミミック・隠し扉」だけで振る。隠すものが何も無い部屋では振らない（前は罠だけの部屋でも 1 回振っていた）。
  罠が絡まないので DC は「罠の DC」ではなく今までの宝箱だけの DC（perceptionDC−2・下限 5）になり、find-traps の +2 も乗らない。隠し扉は今までどおり見つかる。
- 罠の解除の選択・武器化は、出る機会が無くなる（技として罠を狙うスキルは無い。武器化は解除の特大成功の結果なので、空振りで止まる所は無い）。
- 罠の解除の XP（1 個 25）と、罠のダメージ（1d6）が無くなる。

## 道具（tools/）

- **罠を前提にした検証 22 本**に `__ftPage` を足した。ページを開くたびに、読み込み前に `sessionStorage "dragonfighters.fieldTraps"=1` を入れる。
  検証が自分で `localStorage.clear()`・`sessionStorage.clear()` をする初期化の**後**にも入れ直す（読み込み前の台本は足した順に走る）。Puppeteer / Playwright の両方。
  酒場・ワールドを通る遷移でも罠ありのまま測れる。
  - driver_graph_kinds / driver_graph_p6 / driver_graph_reentry / driver_graph_run / driver_grid_s2 / driver_mapdef_step1 /
    driver_trap_disarm / driver_trap_weaponize / verify_declared_traps / verify_dragon_fold / verify_fort_fold / verify_frost_hold /
    verify_fungal_cave / verify_kobold_warren / verify_lost_cargo / verify_mage_hand / verify_silent_tomb / verify_swamp_fold /
    verify_temple_fold / verify_tower_mother / verify_witch_hut / probe_s2_fold
  - ⛔ `tools/verify_corner_check.js` は触っていない（下の (5b)）。
- 新規 `tools/verify_field_traps_off.js`: 罠なしと罠ありで、罠以外の配置が同じかを比べる。
- 新規 `tools/probe_field_traps_balance.js`: 罠なしと罠ありで autoplay の強さを比べる（probe_fungal_balance.js を写した・計測のみ）。

## 乱数の並びと配置（verify_field_traps_off）

- 同じシナリオを 2 回開く: A = 既定（罠なし）・B = 罠あり。ページ全体の `Math.random` を固定の種（mulberry32・12345）に差し替える。
- 各ノードを本番と同じ `withNodeRng(id/enemies)` → `withNodeRng(id/entities)` で作り、敵（種類・座標）・宝箱（座標・hidden・中身）・檻・ミミック・
  **spawnNodeEntities の直後に引いた乱数 2 個**を比べる。
- 装置の揺れの確認: A も B も罠なしにする `SAME=1` で全一致（種を固定する前は山賊の森・街道の隊商が揺れていた = 起動時の乱数のため。種の固定で消えた）。
- 結果: 20 シナリオ（廃坑・山賊の森・沼・砦・神殿・竜の巣・コボルド・積み荷・墓所・魔女・塔の母・菌糸洞・霜の砦・魔術塔・襲撃者の野営・難破船・霧の館・砂漠の墳墓・火口の祠・街道の隊商）×
  既定と `&roadchest=0`（道中の宝箱を残す）の 2 通りで **全ノード一致**。罠の数だけが A=0 / B=2〜12。
  - 最初の版（置き場の覚え無し）では、山賊の森 n7 の隠し宝箱の位置と、後ろの乱数がずれていた。

## 検証（すべて前景で 1 本ずつ）

### 罠なし（既定）

| 道具 | 結果 |
|---|---|
| measure_smooth_motion `--glideexplore` | 10/10 緑 |
| verify_simul_explore | 14/14（1 回目は自分の付けた 170 秒の打ち切りで止まった・流し直しは 18 秒で緑） |
| verify_corner_check | 19/20。赤は **(5b)** だけ = 「罠のある構成は既定でも罠 > 0」の絶対量。罠なしが既定になったので予告どおりの赤（位置の一致は ok）。道具を触らない約束なので直していない |
| driver_grid_p5 | 103/103 |
| probe_raider_a2_realplay | 12/12 |
| probe_combat_jitter | 3/3（逆戻り 0・跳び 0） |
| verify_explore_flicker / probe_enc_glide | 時間切れで流していない |

### 罠あり（`__ftPage` = ?fieldtraps=1 と同じ）

| 道具 | 結果 |
|---|---|
| driver_trap_disarm | 44/44 |
| driver_trap_weaponize | 43/43 |
| verify_lost_cargo（罠の基準を含む） | 28/28 |
| verify_declared_traps | 10/10（`__ftPage` の 1 版目は検証自身の storage の掃除に消されて 5/10 → 入れ直す版で緑） |
| driver_graph_kinds | 66/66 |
| driver_graph_p6 | 250/250 |
| driver_graph_reentry | 57/57 |
| driver_graph_run | 99/99 |
| driver_grid_s2 | 124/124 |
| verify_dragon_fold / verify_fort_fold / verify_swamp_fold | 35/35・30/30・30/30 |
| verify_temple_fold | 24/24 |
| verify_tower_mother | 19/19 |
| verify_fungal_cave | 50/50 |
| driver_mapdef_step1 | 走らず（一時フォルダ `%TEMP%\df_mapdef1_baseline` が前から残っていて git worktree add が止まる。環境の問題・消していない） |
| verify_frost_hold / verify_kobold_warren / verify_silent_tomb / verify_witch_hut / verify_mage_hand | 時間切れで流していない |

## 強さの比べ（probe_field_traps_balance）

- コボルドの巣穴・Lv2・4 人・autoplay 30・1 回 150 秒で打ち切り。
- 罠なし 3 回: 3 回とも打ち切り（n1・n1・n0 まで）・敗北 0・倒れ 0・受けた傷 3 / 0 / 4（平均 2.3）・最後の HP 40。
- 罠あり: 1 回目は打ち切り（n1・罠 1 個・踏んだ 0・受けた傷 0）。残り 2 回は時間の上限で待たずに打ち切った。
- **結論は出ていない**。どちらの腕も 150 秒ではクリアまで届かず（罠のあるなしに関係なく遅い）、差を測れる量になっていない。
  罠は 1 ノード 2 個・1d6 なので、踏んでも差は 1 回あたり数点の見込み。はっきりさせるなら `--max 400 --tries 5` 以上で流し直す。

## 実機で見てほしいこと

- 探索で床の罠が出ないこと・部屋に入ったときの探索判定が、隠し宝箱・隠し扉のある部屋だけで出ること。
- `index.html?fieldtraps=1` を一度開くと、そのタブでは罠ありに戻ること（`?fieldtraps=0` で罠なしへ）。
- 物語の場面の罠（使用人の縄の落とし穴・足場が砕ける場面）・ボス戦の仕掛け・宝箱の鍵が今までどおりであること。

## 追加の検証（2 回目の依頼・同じ日）

| 道具 | 腕 | 結果 |
|---|---|---|
| verify_explore_flicker | 罠なし | 4/4（逆戻り 0・跳び 0・差の最大 133.1px）。既定のポート 9131 が使用中だったので `--port 9181` |
| probe_enc_glide | 罠なし | 2/2（GL1 0.0px） |
| verify_frost_hold | 罠あり | 32/33。赤は (6b)「触らない約束の関数のソースが基準の版と同じ」の runEncounter（3cf5618 基準 25150→28076 文字）だけ。この変更は runEncounter に触れていない（差分に 0 行）ので main の前からの赤 |
| verify_kobold_warren | 罠あり | 27/27 |
| verify_silent_tomb | 罠あり | 30/30 |
| verify_witch_hut | 罠あり | 打ち切り（400 秒の上限を自分で付けた）。そこまで ✓9・✗0 |
| verify_mage_hand | 罠あり | 時間切れで流していない |
| driver_mapdef_step1 | — | 走らせていない。`%TEMP%\df_mapdef1_baseline` は別のクローン `~\.claude\dev-loop\sweep1208\clone1208` の git worktree（基準の c2ab252・作成 12/09・最終更新 12/22）で、中身は一部しか無い（index.html が無く、git status で多数が削除扱い）。消していない。`--baseline-dir` で別の場所を指せるが、この作業場所の git に worktree が 1 本増えて残る（道具が残す作り）ので流さなかった |
| verify_corner_check を ?fieldtraps=1 で | — | 足せない。道具に URL やページの初期化を足す口が無い（引数は --headful だけ）。罠なしの既定では (5b) 以外の 19 項目が緑 |

## 強さの比べ（2 回目・コボルドの巣穴・Lv2・4 人・autoplay 30・1 回 300 秒まで・5 回ずつ・2 つの腕を同時に流した）

| | クリア | 敗北 | 時間切れ | クリアまでの平均 | 受けた傷の平均 | 最後の HP の平均 | 踏んだ罠 |
|---|---|---|---|---|---|---|---|
| 罠なし（既定） | 2/5 | 3 | 0 | 237 秒 | 70.6 | 8.6 | 0 |
| 罠あり（?fieldtraps=1） | 2/5 | 3 | 0 | 186.5 秒 | 67 | 8.8 | 0 |

- 罠ありでも、autoplay の主人公は罠を 1 回も踏まなかった（探索判定で見つけて避けるか解除する）。なので受けた傷の差はほぼ無く、ばらつきの中。
- クリアの割合は同じ。罠なしのクリア時間が長く見えるのは 1 回（297 秒）に引っぱられたぶんで、5 回では差と言えない。
- 2 つの腕を同時に流したので、時間の数字は重さの影響を受けている。差は小さく、易しくなりすぎる心配は今の数字からは見えない。
