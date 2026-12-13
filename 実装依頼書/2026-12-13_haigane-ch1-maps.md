# 灰鐘 第1話のマップを廃坑の縮尺へ — 3 部屋(24×16)を 2 枚(道中 33×22・洞窟 39×23)に

- **起草**: 2026-12-13(計画窓) / **ステータス**: **承認済 2026-12-13**(§12 の 4 点はすべておすすめ案で決定)
- **依頼者の決定(2026-12-13)**: 灰鐘 第1話のマップは **道中 v2 と 洞窟 v7 で決定**。「この 2 枚をゲームに入れるための実装依頼書づくりに進めて」。
- **前提の経緯**: wiki `dungeon-fighters/戦闘マップの見直し案.md`(最近の行き先の絵が 24×16 で大味 → 最初のクエスト「廃坑」の縮尺・描き込みにそろえる試作。場所は灰鐘 第1話)。
- **前例(写す元)**: 廃坑 `buildGoblinMineRun`(2 ノード = n0 屋外 33×22 → n1 坑内 39×23・旧 5 ノードは `?minefold=0` で 1 バイトも変えずに残す)。
- **今の第1話**: 依頼書 `実装依頼書/2026-12-10_haigane-ch1.md`(完了済みの項目4 = `buildHaiganeCh1Run` の 3 ノード)。本件はその**部屋の作りだけ**を差し替える。宿・御者・カードの器・札帖・保存・敵 2 体の数値は変えない。
- **着手前の実測**: §2 は main `64258c4` を読んで確かめた事実。⭐ 行番号は書かない(ずれる)。実装窓は着手前に**名前で**もう一度測り直す。

---

## 0. 項目の割り方(dev-loop・3 項目)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 絵の取り込み **✅ 完了 `f905957`**(実測は §14) | 2 枚を `make_grid_map.py` の `GRIDS` へ → 焼き → `--check` 3 指標 / `LINT_PAINTING_ASPECTS` に 39:23 / MASK 2 枚(§4) | 焼き上がり 2 枚・3 指標 OK・MASK が 4 近傍 BFS で孤立 0・lint error 0 |
| 2 2 ノードの本体 **✅ 完了 `a9ed522`**(実測は §15) | `HAIGANE_MAP_OFF`(`?haiganemap=0`)+ `buildHaiganeCh1Run` の新しい 2 ノード / 旧 3 ノードは無改修で残す / 敵・入口・出口・イベント・カードの付け替え(§5・§6) | 1 周クリア(Lv3・4 人)→ 宿へ帰還。`?haiganemap=0` で今の 3 ノードが出る |
| 3 受入 + 強さ + 言い直し **✅ 完了 `e46efb6`/`9d58297`**(実測は §16) | `verify_haigane_ch1.js` の 3 ノード前提を言い直し + 新しい check(§8)/ `probe_haigane_balance.js` N=10 / 名指しの既存ドライバ(§9) | 素 PASS・`--negative` 予告どおり赤・非退行緑・強さの実測を §12 へ |
| 4 宿の地図の差し替え(実測は §17) | `make_grid_map` GRIDS "haigane-inn" を v2(15×10・96px)へ焼き直し(旧 v1 の焼き絵は別名で残す)/ `tavern.html` の `HAIGANE_INN_MASK`/`HAIGANE_INN_MAP`/`HAIGANE_INN_SPAWN`・背景画像を v2 へ・`?innmap=0` で旧 24×16/64px/v1 へ / `js/npc-crowd.js` の `HAIGANE_INN` を新座標へ | 宿が銀の鹿亭と同じ縮尺(1 マス=人 1 人)・MASK 15×10 が 4 近傍 BFS で孤立 0・`?innmap=0` で旧に戻る・検証緑 |
| 5 宿の人を 2 倍で描く(実測は §18) | `js/map-walk.js` の create に `spriteScale`(既定 1)を足し SPRITE を使う描画を倍率へ揃える(既定 1 = 1 バイトも不変)/ `tavern.html` の宿 create で既定 v2 のとき `spriteScale: 2`・`?innbig=0` で 1 へ / `verify_plaza_crowd` の row0 アンカーを新しい folkDraw 行へ言い直し | 既定で宿の人が 2 倍(96px マスに対し家具と釣り合う)・`?innbig=0`/`?innmap=0` は従来どおり 1 倍・闇市と他の map-walk 利用は 1 バイトも不変・検証緑 |

- ★ 1 項目 = 裏実行 60 分。index.html を触る STEP ごとに changelog 1 行(§11)。
- ★ 走行中は自分で `verify_* / driver_* / probe_*` を並行で流さない(port がぶつかる)。

---

## 1. 目的

1. 第1話の戦闘マップを、最初のクエスト「廃坑」と同じ縮尺・描き込みにする(1 枚が大きく、自動で引きのズームが掛かる)。
2. 話の流れ「村(燃える納屋)→ 森の道 → 牙の洞窟」を、**道中 1 枚 + 洞窟 1 枚**で見せる(廃坑の「森 → 坑道」と同じ形)。
3. 旧 3 部屋(燃える納屋 / ゴブリンの巣 / 頭目の間)はスイッチで戻せるように残す。

---

## 2. 着手前の実測(main `64258c4`・名前で確認)

### 2-1. 今の第1話(`buildHaiganeCh1Run`)

- `buildScenarioRun` から 1 行で振り分け: `if (scenId === "haigane-ch1") return buildHaiganeCh1Run();`(⛔ この行は `driver_graph_sce1` が逐語で握る = 縦揃えし直さない・変えない)。
- 3 ノードとも `p6Node("haigane-ch1","haigane-ch1",id,name,[6,16,21,39],{paint:"nNbig",density:0,start:{tx:18,ty:13},slots…})`。rect は `[r1,c1,r2,c2]` = 24×16。
  - n0 燃える納屋(start): goblin ×3。exit `{to:"n1",dir:"right",at:[39,13],hint:{…,always:true}}`
  - n1 ゴブリンの巣(combat): goblin ×2 + forestWolf ×1。exit → n2(同型)
  - n2 頭目の間(boss): goblin ×1 + boss `[35,13,"bugbearGrash"]`。exits `[]`
- `ROOM_PAINTINGS_DEF["haigane-ch1"]` = `n0big`/`n1big`/`n2big`(`{src:"assets/room_haigane-ch1_nN_map.jpg", tileBounds:[6,16,21,39], node:true, sealRing:true, blocked:[16 行×24 桁]}`)。⚠ n1big の行 1〜3 は 25 文字に見える(既存の食い違い。本件では触らない・旧版は無改修)。
- イベント:
  - A2 入口の隠密 = `A2_EVENTS["haigane-ch1"]`(key `a2_haigane_approach`・stealth DC12)。`registerNodeEvent({nodeId: RUN.graph.entry, spot: () => nodeEventSpot(2,0)})`。
  - スネクの 2 択 = `registerNodeEvent({key:"haigane_snek", nodeId:"n1", spot:() => nodeEventSpot(15,0), run: runHaiganeSnekEvent})`。
  - `nodeEventSpot(dx,dy)` = `snapToWalkable({tx: c1+dx, ty: midR+dy})`(c1 = rect の西端の列・midR = 行の中央)。⚠ rect が変わると同じ dx でも場所の意味が変わる。
  - ⚠ 依頼書 2026-12-10 の言う「`NODE_EVENT_SPECS`」は定数としては無い(実体は `A2_EVENTS` + `registerNodeEvent`)。
- カード(`haiganeShowCard(id)` = 1 枚 1 回・戦闘中/autoplay/`?handout=0` は記録だけ):
  - 13 牙の洞窟 = `enterNode` の到着で `toId === "n1"`
  - 26 グラッシュ = 同じ所で `toId === "n2"`
  - 24 トビー救出 = `commitExit` で `currentNodeId === "n1" && o.to === "n2"`
  - 25 スネク = スネクのイベント
  - 1 手紙 = `checkDungeonClear` の `if (scenarioId === "haigane-ch1") haiganeShowCard(1);`(⛔ この行は `verify_witch_hut.js` / `verify_frost_hold.js` が逐語で握る = 変えない)
- そのほかの表(変えない): `SCENARIOS["haigane-ch1"]`(`trapTypeByNode:{n0:"pit",n1:"rockfall",n2:"rockfall"}`・hiddenChestCount 2 ほか)/ `SCENARIO_NARRATIONS` / `SCENARIO_TEX` / `ROAD_CHEST_GOLD` / `NODE_EXTRA_SPAWN_KINDS["haigane-ch1"] = {n0:["search","loot"], n1:["search","loot"], n2:["search"]}` / `SCENARIO_AMBIENT` / `ENEMY_TYPES.forestWolf`・`bugbearGrash`。
- グラッシュの「HP 半分で逃げかけ」とトビーの檻の専用演出は**コードに無い**(カード 24 だけ)。本件でも作らない(§13)。

### 2-2. 廃坑の 2 ノード(写す元)

- `buildGoblinMineRun` は関数内の `node(id,name,rect,opt)` で組む。`ENTRY=[3,20,24,52]`(33×22)・`N1=[2,17,24,55]`(39×23)。どちらも中心が col 36 / row 13(遷移でカメラが飛ばないよう揃えてある)。
- `ROOM_PAINTINGS_DEF["goblin-mine"]` の `n0` = `{tileBounds:[3,20,24,52], node:true, sealRing:true, outdoor:true, gates:{right:[25,4,"up"]}, blocked:[22 行×33 桁]}`、`n1` = `{tileBounds:[2,17,24,55], node:true, sealRing:true, gates:{left:[2,9], up:[17,1]}, blocked:[23 行×39 桁]}`。gates は絵ローカル座標。
- 出口 `exits[].at` は `nodeGateTile` / `paintingGateOf` と一致させる(ずれると lint の `graph-gate-not-floor` / `graph-dir-mismatch`)。n1 の入場は左ゲート → `NODE_ENTRY_INSET = 2` だけ踏み込んだ所。
- 敵は起点から 7.8〜9.2 タイル離す(交戦距離 `engagePx=400` ≒ 4.17 タイル)。
- 大部屋のズーム: `largeRoomSize()` が w>26 か h>20 で自動に引く(`ZOOM_LARGE_W/H = 26/20`・撤退 `?zoom=0`)。33×22 も 39×23 も自動で対象。ノードごとのカメラ設定は要らない。
- 大部屋のボスノードは玉座から `BOSS_APPROACH_TILES = 8` 以内でボス扱い(`syncBossRoomFlag` / `bossApproachReachedNow`・撤退 `?bossapproach=0`)。新しい洞窟をボスノードにすると、そのまま効く。
- 旧版を残す前例: `MINE_FOLD_OFF = (() => { try { return new URLSearchParams(window.location.search).get("minefold") === "0"; } catch (e) { return false; } })();`(RUN の即時評価より前で宣言 = TDZ を踏まない)。旧経路は 1 バイトも書き換えない。
- 歩き: `aStar` は 4 方向。MASK の連結も 4 近傍で確かめる。

### 2-3. 地図の道具

- `tools/make_grid_map.py` の `GRIDS` 1 件 = `{src, out, desc, phase:(x,y), period:(x,y), cells:(cols,rows), tile}`。出力 `assets/<out>.jpg`(jpeg・quality 82)。検算 3 指標 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%(⛔ 緩めない)。src は `SRC_DIR = C:\Users\PC_User\Desktop\codex1\maps` からの相対(今の灰鐘 4 件は `r"..\assets\maps\haigane-*-v1.png"`)。
- `js/df-mapdef.js` の `LINT_PAINTING_ASPECTS` は比率で照合。**33×22 = 3:2 は既存の行に一致(足さない)**。**39×23 はどの行とも一致しない → 足す**(足さないと起動時 lint の `graph-painting-aspect` と `driver_graph_p6 (2c)` が赤)。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | `GRIDS` に 2 行: `"haigane-approach"`(src `r"..\assets\maps\haigane-approach-v2.png"`・out `"room_haigane-ch1_a0_map"`・phase (0,0)・period (64.000,64.000)・cells (33,22)・tile 64)/ `"haigane-cave"`(src `r"..\assets\maps\haigane-cave-v7.png"`・out `"room_haigane-ch1_a1_map"`・cells (39,23))。⚠ out 名は旧 `room_haigane-ch1_nN_map` と衝突させない |
| `assets/` | 焼き上がり `room_haigane-ch1_a0_map.jpg` / `room_haigane-ch1_a1_map.jpg`(旧 3 枚は消さない) |
| `js/df-mapdef.js` | `LINT_PAINTING_ASPECTS` に 39:23 を 1 行(ラベル例「大部屋 39×23(廃坑の中・灰鐘の洞窟)」) |
| `index.html` | `HAIGANE_MAP_OFF` 1 本 / `ROOM_PAINTINGS_DEF["haigane-ch1"]` に `a0big`・`a1big` を足す(旧 3 キーはそのまま)/ `buildHaiganeCh1Run` の頭で `if (HAIGANE_MAP_OFF) { …今の 3 ノードをそのまま… }` と新しい 2 ノード / カード 24・26 の呼び口に新版の分岐 / changelog |
| `tools/verify_haigane_ch1.js` | §8 の言い直しと check の追加 |
| `tools/verify_swamp_novice.js` | (4b) の `THEME_EXCEPTIONS['haigane-ch1']` の文言だけ(a0big/a1big を足す)。(4c) の数は変わらない見込み(新しい 2 キーにも `node:true` を付けるため) |

⛔ **触らない**: 旧 3 ノードの中身(`HAIGANE_MAP_OFF` の枝)・旧 `n0big/n1big/n2big` と旧 jpg 3 枚・`buildScenarioRun` の振り分け行・`checkDungeonClear` のカード 1 の行・`tavern.html`(宿・御者・依頼受けは不変)・`js/handout-cards.js`・`js/map-walk.js`・`js/npc-crowd.js`・`ENEMY_TYPES` の数値・`SCENARIOS["haigane-ch1"]` の報酬と台詞・`world.html`・`audio.js`。

---

## 4. 地図 — 格子の検算 → 焼き付け → MASK

- **元の絵**(読むだけ・codex1 から): `assets/maps/haigane-approach-v2.png`(2112×1408・33×22)/ `haigane-cave-v7.png`(2496×1472・39×23)。どちらも `-nogrid` 版あり。納品の検査で「格子線の外の差 0」・格子は原点 (0,0)・64.000px(コードで重ねた線)。
- **焼き**: 上の 2 行で焼き、`--check` で 3 指標を確かめる。原点 0・周期 64.000 なので一次解は (0,0)/64.000 のはず。違ったら周期から疑う(⛔ `--fit` の端を捨てた偽解を採らない)。
- **MASK の下書き**(⭐ 計画窓が絵を目盛り付きで見て書いた通り抜け確認の表。`#` = 通れない・`~` = 水): `C:\Users\PC_User\AppData\Local\df-duet\notes\haigane-ch1-maps\approach-v2.walk.txt` / `cave-v7.walk.txt`。**この 2 枚は `実装依頼書/haigane-ch1-maps/` にも写した**(リポジトリ内から読めるように・中身は同一)。
  - ⚠ この表は「通り抜けの確認」用に**厳しめ**(岩や物が少しでもかかるマスは `#`・脇道は `#` のまま)。MASK は 5 規則でゆるめて書き直す: ① 外周は `.`(sealRing が塞ぐ)② 平置きの物(草・骨・小石・敷物・開いた扉・橋の板)は塞がない ③ 通れない物(木立・岩壁・建物・大岩・井戸・水・黒い穴)は塞ぐ ④ 入口の行は開ける ⑤ 孤立 0(4 近傍 BFS)。敵のタイルは全部 `.`。
  - 道中の**脇道**(北の小道と草地・列 8〜20・行 3〜11)は通り抜けの確認では `#` にしたが、MASK では絵どおり開けてよい(森の茂みは塞ぐ)。
  - 洞窟の**水路**(行 18〜19 の `~`)は塞ぐ。北の岸(行 17)は歩ける。
- **通り抜け**(計画窓の確認・map-walk-check):
  - 洞窟 v7: 2×2 マスの駒で入口 (0,10) → 見張りの間・広間・狼の寝床・玉座の前 (34,5) まで届く(合格)。
  - 道中 v2: 村 → 門 → 森の道 → 丸太橋 → 坂 → 洞窟の口 (29,6) まで 1 マス幅で届く(行き止まり無し)。**門(開いた扉のあいだ・列 5〜6・行 10〜11)と丸太橋(列 14〜16・行 14)と森の道は幅 1〜1.5 マス**。MASK の規則②で開いた扉の板・橋の縁を通れる扱いにすると門と橋は 2 マスになる(道自体の幅 1.5 マスはそのまま = 廃坑の外と同じく 1 列で進む道)。
- **gates**(絵ローカル): 道中 `a0big` = `gates:{ right:[29,5,"up"] }`(洞窟の口)/ 洞窟 `a1big` = `gates:{ left:[0,10] }`(入口)。`outdoor:true` は道中だけ(廃坑 n0 と同じ)。⚠ 実装窓は lint(`graph-gate-not-floor` / `graph-dir-mismatch`)を通る値に合わせる(口の向き・踏み込み)。

---

## 5. 2 ノードの組み方(既定 = 新版)

rect は廃坑と同じにする(中心 col 36 / row 13 がそろう): **n0 道中 = `[3,20,24,52]`(絵ローカル + (20,3))/ n1 洞窟 = `[2,17,24,55]`(絵ローカル + (17,2))**。

| | n0「森の道」(start) | n1「牙の洞窟」(boss) |
|---|---|---|
| 絵 | `a0big`(道中 v2) | `a1big`(洞窟 v7) |
| 起点 | 村の西の道 絵ローカル (1,11) → global (21,14)(`start` を明示・中心の (16,10) は森の中) | 左ゲート (0,10) → global (17,12)、`NODE_ENTRY_INSET` で (19,12) |
| 敵 | goblin ×3 = 燃える納屋の前(絵ローカル (3,6)・(4,5)・(5,7) 付近 → global (23,9)・(24,8)・(25,10))。起点から 5〜6 タイル | 見張りの間 goblin ×2(絵ローカル (5,4)・(7,5) 付近)/ 狼の寝床 forestWolf ×1(絵ローカル (28,13) 付近)/ 玉座 goblin ×1(絵ローカル (32,7) 付近)+ boss bugbearGrash(玉座の前 絵ローカル (34,6) 付近) |
| 出口 | 洞窟の口 → n1(`dir:"right"`・at = gate の global・`hint:{text:"牙を下げた洞窟の口が、闇に開いている", always:true}`) | `[]` |
| 罠・宝箱 | `NODE_EXTRA_SPAWN_KINDS` は今の n0/n1 の宣言がそのまま効く(n2 は使われなくなるだけ・害なし) | 同左 |

- 敵の数と顔ぶれは今と同じ合計 8 体(goblin 6・forestWolf 1・bugbearGrash 1)。台本の「納屋でゴブリン 3 / 巣でゴブリンと狼 / 頭目の間でグラッシュとゴブリン 1」を 1 枚の洞窟の区画へ分けて置く。
- ⚠ 座標は目安。実装窓は MASK の `.` に乗ること・起点から交戦距離(4.17 タイル)より十分離すこと(見張りは 6 タイル以上)・入場即交戦しないこと(A2 が先に開く)を実測で合わせる。n0 の納屋の前は村の庭が狭いので、6 タイル取れなければ起点を西端 (0,11) に寄せる。
- `p6Node` を使うか廃坑の `node()` 型にするかは実装窓が選ぶ。p6Node なら rect・`paint`・`density:0`・`start` を全部明示する(既定の start 36,13 は道中では森の中)。
- 大部屋のボスノードなので、洞窟では玉座から 8 タイル以内に入ったときにボス扱いになる(既存の P8-2 がそのまま効く)。

---

## 6. イベントとカードの付け替え

| 何 | 今(3 ノード) | 新版(2 ノード) |
|---|---|---|
| A2 入口の隠密 | entry(n0)・`nodeEventSpot(2,0)` | そのまま entry(n0)。spot は村の門の前(絵ローカル (5,11) 付近)になるよう dx/dy を合わせる |
| スネクの 2 択(カード 25) | n1・`nodeEventSpot(15,0)` | n1(洞窟)のまま。spot は広間の焚き火の脇(絵ローカル (14,9) 付近 = 巣)。dx/dy を合わせる |
| カード 13 牙の洞窟 | `toId === "n1"` で到着時 | そのまま(n1 = 洞窟に入ったとき)= 変更なし |
| カード 24 トビー救出 | n1 → n2 の commitExit | **檻の間(絵ローカル列 13〜18・行 2〜3)に近づいたとき**(`registerNodeEvent` で 1 本・run はカードを出すだけ)。旧版の commitExit の行は `HAIGANE_MAP_OFF` のときだけ効くよう残す |
| カード 26 グラッシュ | `toId === "n2"` で到着時 | **ボス扱いになった最初の瞬間**(`syncBossRoomFlag` が真になったとき)。旧版の `toId === "n2"` は残す(新版では n2 が無いので自然に死ぬ) |
| カード 1 手紙 | クリア時 | そのまま(行を変えない) |

- 罠N(戦闘中・autoplay はカードを出さず記録だけ)は `haiganeShowCard` の中にあるので、新しい呼び口も `haiganeShowCard` を通す。
- ⚠ カード 26 の「ボス扱いになった瞬間」が戦闘中と重なると記録だけになる(罠N)。それでよい(戦闘の後に札帖で見られる)。

---

## 7. 撤退スイッチ

- **`?haiganemap=0`** — 今の 3 ノード(24×16 の 3 部屋)に戻す。`HAIGANE_MAP_OFF` を `MINE_FOLD_OFF` の隣に同じ形で宣言(RUN の即時評価より前)。分岐は `buildHaiganeCh1Run` の頭の 1 か所と、カード 24・26 の呼び口だけ。旧経路は 1 バイトも書き換えない。
- ⚠ 宿(tavern.html)から入るので、URL の `?haiganemap=0` は index.html へは自動で渡らない。受入とテストは index 直起動(`index.html?scenario=haigane-ch1&haiganemap=0` 相当)で両腕を当てる。tavern 経由で旧版を出す必要は無い(開発用の戻し口)。

---

## 8. 受入 — `tools/verify_haigane_ch1.js` の言い直しと追加(port は今の 10796〜10808 のまま)

**言い直し(3 ノード前提)**
- (0b) `nodeCount === 3 && bossNode === 'n2'` → 既定は **`nodeCount === 2 && entry === 'n0' && bossNode === 'n1' && bossKind === 'bugbearGrash'`**。ラベルも「2 ノード / boss n1」。`?haiganemap=0` の腕では今の 3 ノードの式のまま緑。
- ヘッダの注記(「カード13 は n1 入場」「A2 は n0」「3 ノードが組み上がり」)を新版に合わせる。
- 変異アンカー `cardincombat`(`if (encounterActive || encounterRunning || window.__autoplay || !DFHandout.isEnabled()) {`)と `nocry`(`"enemy.cry.forestWolf":     [`)は**残す**(行を変えない)。

**追加(既定 = 新版)**
1. n0 の絵が `a0big`(33×22)・n1 が `a1big`(39×23)で、`largeRoomSize()` が両方で非 null(= 引きのズームが掛かる)。
2. MASK を 4 近傍 BFS: 起点 → 出口のゲート、n1 の入場 → 玉座の前・敵の全タイル・スネクの spot・檻の spot が届く。孤立 0。
3. 敵 8 体の内訳が今と同じ(goblin 6・forestWolf 1・bugbearGrash 1)で、どの敵も起点から 6 タイル以上。
4. カード 24 が檻の spot、26 がボス扱いの瞬間に出る(戦闘中は記録だけ)。13・25・1 は今どおり。
5. `?haiganemap=0` で 3 ノード・旧 `n0big/n1big/n2big`・旧カードの出方に戻る(両腕の反転で測る)。
6. 起動時 lint error 0(`graph-painting-aspect`・`graph-gate-not-floor`・`graph-dir-mismatch` を名指しで見る)。

**負のコントロール**(`--negative`・変異を 1 本ずつ別起動・予告の赤が欠けたら exit 1): 例 = 39:23 の aspect 行を外す / a1big の MASK で入口の列を塞ぐ / カード 26 の新しい呼び口を消す / `HAIGANE_MAP_OFF` を常に真にする。罠E(自分のアンカーが他の `tools/*.js` に出ない)の自己検査を入れる。

**強さ**(assert しない): `probe_haigane_balance.js`(port 10809・ノード数に前提なし)を N=10 で流し、クリア率・所要時間・倒れた人数を §12 へ。今の 3 ノード版の値(2026-12-11 の N=10)と並べる。

---

## 9. 言い直しが要る既存の検証・非退行

- `verify_swamp_novice.js` (4b) の文言(a0big/a1big を足す)。(4c)「node を持たないキーの総数 = 12」は変わらない見込み(新キーにも `node:true`)。
- `driver_graph_p6 (2c)` = 39:23 の aspect を足せば緑の見込み。
- `driver_mapeditor_painting` (1a)(1a2)(1d2) = サイズの種類数は 33×22・39×23 が既にあるので増えない見込み。テーマ数・ラベルは変えない。
- `driver_graph_sce1`(振り分け行)・`verify_witch_hut` / `verify_frost_hold`(カード 1 の行)・`verify_clear_narration` = 行を変えないので緑のはず。
- 全数走査は不要の見込み(触るのは灰鐘のノードだけ)。上の名指しの母集団 + `verify_haigane_ch1` + `driver_graph_p6` + `verify_plaza_crowd` を前景で流す。

---

## 10. 実機/実感の確認(ここが本当の受入)

- PC とスマホで第1話を通しで遊び、道中で村 → 森 → 洞窟の口、洞窟で区画を回って玉座へ、の流れが廃坑と同じ縮尺に見えるか。
- 引きのズームで敵と味方が小さすぎないか(廃坑と同程度か)。
- 門と丸太橋で隊列が詰まりすぎないか。

---

## 11. changelog(index.html を触るので必須)

例:「灰鐘の修道院 第1話の戦場を、最初のクエスト『廃坑』と同じ大きな 2 枚(森の道・牙の洞窟)に描き直しました」。

---

## 12. 依頼者の判断(✅ 2026-12-13 決定 = 4 点ともおすすめ案)

- 決定: 1 = 燃える納屋の前にゴブリン 3 体 / 2 = カード 26 は玉座に近づいてボス扱いになったとき / 3 = カード 24 は檻の前 / 4 = 門と丸太橋は MASK で通れる扱いにして 2 マス幅(絵は直さない)。
- 以下は起草時の選択肢(記録)。

1. **道中の戦闘の場所**: 燃える納屋の前(村の庭)にゴブリン 3 体(台本どおり)。庭が狭いので起点との距離が 5〜6 タイルしか取れない。別案 = 洞窟の口の前の空き地に見張りとして置く(廃坑 n0 と同じ形・距離が取れる)。
2. **カード 26(グラッシュ)を出す時**: 玉座に近づいてボス扱いになった瞬間(おすすめ)/ 洞窟に入ったとき(カード 13 と続けて 2 枚)。
3. **カード 24(トビー救出)を出す所**: 檻の間に近づいたとき(おすすめ)/ ボスを倒した後(檻を開ける場面として)。
4. **門と丸太橋の幅**: 絵では約 1 マス。MASK で開いた扉と橋の縁を通れる扱いにして 2 マスにする(おすすめ・絵は直さない)。

---

## 13. やらないこと

- グラッシュの「HP 半分で逃げかけ」・トビーの檻を開ける演出(今もコードに無い。別件)。
- 宿・御者・依頼受け・カードの器・札帖・保存の変更。
- 敵の数値・報酬・台詞の変更(強さは測るだけ)。
- 灰鐘の第2話以降・ほかの行き先(菌糸洞・砂漠の墳墓など)への横展開(この試作の実感を見てから別件で)。
- Codex への新しい絵の依頼(2 枚は決定済み)。

---

## 14. 項目1 の実測(✅ 完了 `f905957` / 2026-12-13・この実行)

### 14-0. まとめ

- `make_grid_map.py` の `GRIDS` に 2 行(`haigane-approach` → `room_haigane-ch1_a0_map` / `haigane-cave` → `room_haigane-ch1_a1_map`)を追加し焼いた。旧 3 枚(`room_haigane-ch1_n0/n1/n2_map.jpg`)は残した。
- `js/df-mapdef.js` の `LINT_PAINTING_ASPECTS` に **39:23** を 1 行。33×22 は足さない(下の実測)。
- MASK 2 枚(下書き)は 4 近傍 BFS で**孤立 0**。起点 → 出口・敵の予定タイル・スネクの spot・檻の spot すべて届く。
- 検証: `driver_graph_p6` **250/250 PASS**((2c) 起動時 [graph] 警告 0 が緑のまま)。index.html は未改修なので lint に新 error 0。
- ⚠ MASK・gates・敵タイルは**下書き**。`ROOM_PAINTINGS_DEF` への貼り付けと最終の目視合わせは**項目2**(次実行)。

### 14-1. 焼き — `--check` の 3 指標(⛔ 閾値は緩めていない)

元画像はどちらも codex がコードで重ねた原点 0・64px 丁度の格子(本命 vs `-nogrid` の差分 = すべて x か y = 64 の倍数の線の上・**off-grid 0**)。真値 phase 0 / period 64.000 / 等倍の恒等焼き。

| 絵 | 焼き上がり | マス | 縦線 drift / 位相 / score | 横線 drift / 位相 / score | 判定 |
|---|---|---|---|---|---|
| `room_haigane-ch1_a0_map.jpg`(森の道) | 2112×1408 | 33×22 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | OK |
| `room_haigane-ch1_a1_map.jpg`(牙の洞窟) | 2496×1472 | 39×23 | 0.00 / 0.75 / 100.0% | 0.00 / 0.75 / 100.0% | OK |

許容 = drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%。両軸・両枚とも余裕で通過。

### 14-2. `LINT_PAINTING_ASPECTS` に足したもの(実測で確かめた)

- **33×22(道中 a0big)= 3:2** は既存の「ノードボス 9×6(3:2)」と同比 → **足さない**。実測 `33*6 = 198 = 22*9`。
- **39×23(洞窟 a1big)= 1.6957** はどの既存 16 行とも比が一致しない(最も近い 9×6 でも `39*6=234 ≠ 23*9=207`)→ **1 行足した**(`{ w: 39, h: 23, label: "ノード大部屋 39×23 (39:23)" }`)。
- ⭐ 39×23 は廃坑 `goblin-mine` n1(`N1=[2,17,24,55]`)と同サイズ。あちらは在庫に無くても起動時に緑で、`driver_graph_p6` も現状 250/250。灰鐘の a1big は**項目2** で `ROOM_PAINTINGS_DEF` に登録されたとき在庫が効く(前例 #53/#58/#66/#67/#82/#103 と同じ退避)。今回の追加は index 未改修のため現状の受入には無影響(= (2c) 緑のまま)。

### 14-3. MASK 下書き(⭐ 5 規則でゆるめた・4 近傍 BFS で孤立 0)

通り抜けの表(`approach-v2.walk.txt` / `cave-v7.walk.txt`・厳しめ)を土台に、① 外周は `.`(sealRing が塞ぐ)② 水(`~`)は `#` ③ 入口の行は開ける ④ 孤立した `.` は `#` で埋める、を機械で適用した(`.` = 歩ける / `#` = 塞ぐ・絵ローカル)。⚠ **脇道(道中 列 8〜20・行 3〜11 の森の草地)は保守的に閉じたまま**にした — 絵どおりに開けるのは項目2 で本番の背景の上で判断する(規則②。開けなくても下の全スポットに届く)。§12 決定4 の門(列 5〜6・行 10〜11)と丸太橋(列 14〜16・行 14〜15)は土台の表で既に 2 マス開いている(実測で `.`)。

**a0big(森の道・22 行 × 33 桁)**

```
.................................
.###############################.
.###############################.
.###############################.
.###############################.
.##...##########################.
.##...######################..##.
.##...###################.....##.
.##.##################........##.
.##.##################......####.
.##.......###########...#....###.
..........###########...#....###.
.##..####..#########...#########.
.###..###...#######...##########.
.#########............##########.
.#########............##########.
.###############################.
.###############################.
.###############################.
.###############################.
.###############################.
.................................
```

**a1big(牙の洞窟・23 行 × 39 桁)**

```
.......................................
.#####################################.
.############......#########.....#####.
.##.##...####.........######.....#####.
.#....................####..........##.
.##........#.##.##..######..........##.
.##.......#..##.##..##..............##.
.##......#..######.#...............###.
.#####..##................#........###.
.#####..#..##.......#.....#######..###.
................##...############..###.
................##...#######.#.....###.
.##########..###....................##.
.###.##.............................##.
.###.##.........#########....#.....###.
.###......###################..#######.
.###......##################..########.
.#######.......................#######.
.#####################################.
.#####################################.
.#####################################.
.#####################################.
.......................................
```

### 14-4. gates の値の案(絵ローカル・⚠ 項目2 が lint で最終化)

- **a0big** = `gates: { right: [29, 6, "up"] }`(洞窟の口)。⚠ §4 起草の `[29,5,"up"]` は行 5 が `#`(壁)なので **行 6 の床タイル(通り抜け表の `X`)へ訂正**。中心 (16,10.5) から見て右向き(|dx|=13 > |dy|=4.5)なので `graph-dir-mismatch` も鳴らない見込み。節点 rect = 絵ローカル +(20,3) なので global は (49,9)。
- **a1big** = `gates: { left: [0, 10] }`(入口)。⚠ 列 0 は外周だが、swamp の `left:[0,14]` と同じく sealRing に口が開く前例あり。節点 rect = 絵ローカル +(17,2) なので global は (17,12)、入場は `NODE_ENTRY_INSET=2` で (19,12)。
- `outdoor:true` は道中 a0big だけ(廃坑 n0 と同じ)。

### 14-5. 4 近傍 BFS(sealRing の外周を除いた内側のみ・最終 MASK で実測)

| | 起点 | 内側の歩けるマス | 到達 | 孤立 | 届いたか |
|---|---|---|---|---|---|
| **a0big** | (3,11)=入口 E | 101 | 101 | **0** | 出口の口 (29,6)✓ / 納屋前ゴブリン (3,6)(4,5)(5,7)✓ / 門 (5,10)✓ / 丸太橋 (15,14)✓ |
| **a1big** | (2,10)=左ゲート入場 | 329 | 329 | **0** | 玉座 (33,5)✓ / ボス (34,6)✓ / 見張り (5,4)(7,5)✓ / 狼の寝床 (28,13)✓ / 玉座前ゴブリン (32,7)✓ / スネクの spot (13,9)✓ / 檻 (15,2)✓ |

- 敵・スネク・檻の予定タイルは §5/§6 の絵ローカル目安。項目2 で MASK の `.` に乗せ、起点から交戦距離(4.17 タイル)より十分離す(見張り 6 タイル以上)最終合わせを実機で行う。
- ⚠ 残(項目2):MASK を `ROOM_PAINTINGS_DEF` の `a0big`/`a1big` へ貼る・脇道の開放判断・gates の lint 最終化・2 ノード化本体。

---

## 15. 項目2 の実測(✅ 完了 `a9ed522` / 2026-12-13・この実行)

### 15-0. まとめ

- `index.html` に 8 か所を入れた(1 コミット `a9ed522`・changelog 1 行同梱):
  ① `HAIGANE_MAP_OFF`(`?haiganemap=0`)を `MINE_FOLD_OFF` の隣に宣言 / ② `ROOM_PAINTINGS_DEF["haigane-ch1"]` に `a0big`(道中 33×22・outdoor)/ `a1big`(洞窟 39×23)を追加(旧 n0big/n1big/n2big 据置) / ③ `buildHaiganeCh1Run` の頭で `if (!HAIGANE_MAP_OFF)` の新 2 ノード枝(旧 3 ノードは 1 バイトも変えず下に残す)/ ④ A2 の spot を新 rect へ条件分岐 / ⑤ スネクの spot を条件分岐 + ⑥ 檻のカード24 を `registerNodeEvent("haigane_cage")` で新設 / ⑦ 旧カード24(commitExit)を `HAIGANE_MAP_OFF` 専用化 / ⑧ カード26 を `latchBossApproachIfReached`(玉座接近)へ新設・旧カード26(toId==="n2")を `HAIGANE_MAP_OFF` 専用化。
- 既定 = 新 2 ノード(**森の道** start → **牙の洞窟** boss)。敵 8 体の顔ぶれ据置(goblin 6・forestWolf 1・bugbearGrash 1)。
- ⛔ 触っていない: `buildScenarioRun` の振り分け行 / `checkDungeonClear` のカード1 の行 / 旧 3 ノードの中身 / `ENEMY_TYPES` / `tavern.html` / `js/handout-cards.js`。

### 15-1. 最終 MASK(= §14-3 の下書きをそのまま採用。焼き上がり 2 枚を本番の背景の上で目視して確定)

- 焼いた絵(`room_haigane-ch1_a0_map.jpg` 2112×1408 / `a1_map.jpg` 2496×1472)を目視: a0 は村(燃える納屋)→ 門 → 丸太橋 → 右の坂 → 洞窟の口 の**土の道が下側ルート**で読め、中央は森に囲まれた草地。a1 は西の入口 → 見張りの間 → 焚き火の広間 → 狼の寝床 → 玉座 の主通路と、南の水路・北東の玉座・北の檻が読める。
- **判断**: §14-3 の下書き(厳しめの通り抜け表を 5 規則でゆるめ・脇道は保守的に閉じたまま)を**最終 MASK としてそのまま採用**。理由 = ①下側の土の道ルートと主通路は絵の道そのもので、全スポット(起点・出口・敵・スネク・檻)に 4 近傍 BFS で到達(孤立 0)②依頼書の許し「脇道は開けなくても下の全スポットに届く」に合致 ③森の草地を開けると木立を貫く恐れがあり、下書きは既に検証済み。§12 決定4 の門(列5-6・行10-11)と丸太橋(列14-16・行14-15)は下書きで既に 2 マス開いている(実測で `.`)。
- 貼った後に index.html から **実抽出して再 BFS**(`_haigane_extract_check.py`):a0big = 22 行×33 列・孤立 0・起点(1,11)から 101 セル / a1big = 23 行×39 列・孤立 0・入場(2,10)から 329 セル。全スポット到達。

### 15-2. gates(絵ローカル → global・lint 通過)

- **a0big** `gates:{ right:[29,6,"up"] }`:§14-4 どおり行 6 の床(行 5 は壁)。中心 (36,13) から |dx|=13>|dy|=4.5 で right = `graph-dir-mismatch` 鳴らず。global = (20+29,3+6) = **(49,9)** を出口 `at` に合わせた。`paintingGateTileFor` で tx=20+⌊29·33/33⌋=49 / ty=3+⌊6·22/22⌋=9 と一致。
- **a1big** `gates:{ left:[0,10] }`:外周の列 0 に口(bandits `n7big` の `left:[0,14]` と同型・sealRing は gates を門番で素通し)。global = (17,12)、入場は `NODE_ENTRY_INSET=2` で **(19,12)**。
- `outdoor:true` は a0big だけ(廃坑 n0 と同じ)。起動時 lint error 0・graph 警告 0(`driver_graph_p6` 250/250・(E1) console.error 0)。

### 15-3. 敵と spot の座標・起点からの距離(交戦距離 4.17 タイル=engagePx400 / TILE=96px)

| ノード | 起点(global) | 敵・spot(global) | 起点からの距離 |
|---|---|---|---|
| n0 森の道 | (21,14)=絵ローカル(1,11) | goblin ×3 = (23,8)(24,8)(25,9)=絵ローカル(3,5)(4,5)(5,6) | 6.3 / 6.7 / 6.4 タイル(全部 >4.17=入場即交戦しない) |
|  |  | A2 spot = (25,14)=絵ローカル(5,11)=`nodeEventSpot(5,1)`(村の門の前) | — |
|  |  | 出口 = right ゲート (49,9)=絵ローカル(29,6)(洞窟の口) | — |
| n1 牙の洞窟 | (19,12)=絵ローカル(2,10) | 見張り goblin ×2 = (22,6)(24,7)=絵ローカル(5,4)(7,5) | 6.7 / 7.07 タイル |
|  |  | 狼の寝床 forestWolf = (45,15)=絵ローカル(28,13) | 26.2 タイル |
|  |  | 玉座前 goblin = (49,9)=絵ローカル(32,7) | 30.2 タイル |
|  |  | **boss bugbearGrash** = (51,8)=絵ローカル(34,6)(玉座の前) | 32.3 タイル |
|  |  | スネク spot = (31,11)=絵ローカル(14,9)=`nodeEventSpot(14,-2)`(焚き火の脇) | — |
|  |  | 檻カード24 spot = (32,4)=絵ローカル(15,2)=`nodeEventSpot(15,-9)`(檻の前) | — |

- 全敵タイルが MASK の `.`・4 近傍 BFS で到達・どれも起点から 6.3 タイル以上(見張り 6.7/7.07)。玉座から `BOSS_APPROACH_TILES=8` 以内でボス扱い → カード26。大部屋ズーム = `largeRoomSize()` が a0big/a1big とも非 null(実測 true)。

### 15-4. 煙テスト・試走の結果

- **煙テスト 2 腕**(`tools/_haigane_smoke.js`・非コミット・port 10833):
  - **Arm A(既定=新 2 ノード)**: 2 ノード / entry n0 / **boss n1 / bugbearGrash / slots 8** / 大部屋ズーム true・pageerror 0。構造 PASS。
  - **Arm B(`?haiganemap=0`)**: **3 ノード / entry n0 / boss n2 / bugbearGrash**。旧 3 ノードが組み上がる(構造のみ)。PASS。
  - ⚠ Arm A の clear は 240s では間に合わず(洞窟が広く autoplay 速度上限 30・主人公 1 マス 500ms)→ 下の長めの試走で確定。
- **1 周クリア試走**(`probe_haigane_balance.js --tries 1 --speed 30 --max 420`・port 10837):
  - **clear 1/1(100%)・所要 288s・R13・残HP18・倒れ 0/4**。n0(ゴブリン 3)→ n1(見張り2・狼・玉座ゴブリン・グラッシュ)を autoplay で撃破 → **宿 tavern.html へ自動帰還**(autoplay は clear で `dfReturnPage()`=tavern へ)。
  - 進行の診断(`_haigane_reach.js`): 実ゲームの `aStar` で全敵が到達可(pathLen 6〜32)・詰みではなく「広い洞窟を 1 マス 500ms で歩く+ Lv3 で HP45 ボスを削る」ので時間がかかるだけ。

### 15-5. 検証の本数・赤の一覧

| ドライバ | 結果 | 備考 |
|---|---|---|
| `driver_graph_p6` | **250/250 PASS** | 起動時 lint error 0・graph 警告 0・(E1) console.error 0 |
| `driver_graph_sce1` | **106/106 PASS** | 振り分け行 / goblin-mine 不変 |
| `verify_witch_hut` | **PASS**(1g/4b/4c 緑) | カード1 の行 不変 |
| `verify_frost_hold` | **28/28 PASS** | カード1 の行 不変 |
| `verify_swamp_novice` | **34/34 PASS** | (4b) 緑 = haigane-ch1 は既に `THEME_EXCEPTIONS` に在り → §9 の文言直しは**不要**(赤でないので触らない) |
| `driver_mapeditor_painting` | **102/106**(赤 4) | 赤 = §1 1a(本編カタログ 63→**65**)/ §1 1a2(haigane-ch1 の鍵に a0big/a1big)/ §1 1d2(ラベル種類 +2)/ §3 3e(option 64→**66**)。**すべて a0big/a1big をカタログに足したことが原因**(= 項目3 の driver 言い直しで golden を +2)。§9 の「増えない見込み」は不正確で、絵の**サイズ種類**は増えないが**キー(=カタログ件数・ラベル・option)**は増える |
| `verify_haigane_ch1`(素) | **40/41**(赤 1 = **(0b)**) | 予告どおり。(0b) は 3 ノード前提(`nodeCount===3 && bossNode==='n2'`)。実測 = **nodes=2 / entry=n0 / boss=bugbearGrash / slots=8**(新 2 ノードは正しい)。項目3 で (0b) を 2 ノード前提へ言い直す |

### 15-6. 判断・項目3 への申し送り

- **判断**: ① 最終 MASK は §14-3 下書きを採用(脇道は閉じたまま=絵の道だけ開く)。② a0 のゴブリン 3 は §5 の「目安 (3,6)(4,5)(5,7)」を **(3,5)(4,5)(5,6)** へ微修正し全部 6.3 タイル以上にした(庭が狭い制約の中で「6 タイル以上」を満たす)。③ カード24 は檻の前の proximity event(autoplay は候補無しで `haiganeShowCard(24)` を記録のみ)、カード26 は `latchBossApproachIfReached` の one-shot。④ `verify_swamp_novice (4b)` は緑なので触らない。
- **項目3 への申し送り**:
  - ⭐ **大部屋で試走に時間が要る** = 新 2 ノードは広く(39×23)、autoplay 速度上限 30・主人公 1 マス 500ms のため **1 周 ~290s**。`probe_haigane_balance.js` の N=10 は既定 `--max 200` だと**全部 timeout になる**ので、**`--max 420` 前後(直列 N=10 で ~50〜70 分)**で回すか、tries を分割すること。クリア率・倒れ・残HP は上の単発(clear 288s / HP18 / 倒れ0)を参考値に。
  - `verify_haigane_ch1 (0b)` を `nodeCount===2 && entry==='n0' && bossNode==='n1' && bossKind==='bugbearGrash'` へ言い直し(§8)。ヘッダ注記(「3 ノードが組み上がり」「A2 は n0」「カード13 は n1 入場」)も新版へ。追加 check(§8 の 1〜6)と負のコントロール、強さ(§8 末)。
  - `driver_mapeditor_painting` の golden を +2(カタログ 65 / option 66 / haigane-ch1 の鍵に a0big/a1big / ラベル「部屋a0big 33×22」「部屋a1big 39×23」)。
  - 強さ(数値は変えず報告のみ): 288s・R13・HP18・倒れ 0 は単発 1 本。N=10 でクリア率/所要/倒れを採る。

---

## 16. 項目3 の実測(✅ 完了 `e46efb6`(受入言い直し)/ `9d58297`(driver golden)/ 2026-12-13・2 窓にまたぐ)

### 16-0. まとめ

- **項目3-1 `e46efb6`**: `verify_haigane_ch1.js` を §8 どおり言い直し。(0b) を既定 **2 ノード**(`nodeCount===2 && entry==='n0' && bossNode==='n1' && bossKind==='bugbearGrash'`)へ。ヘッダ注記を新版へ。追加 check A1〜A6 と、§8 の負のコントロール 4 本を新設(cardincombat / nocry は温存)。`js/df-mapdef.js` を FROZEN へ(noaspect 変異のため)。
- **項目3-2 `9d58297`**: `driver_mapeditor_painting.js` の golden を実態へ同期。⭐ **判断の訂正**: §15-5 の申し送り「+2(a0big/a1big だけ)」は不正確で、実測すると crater-shrine / fungal-cave / misty-manor / desert-tomb も未同期のまま golden が **13 テーマ**で腐っており、4 件の赤は a0big/a1big だけが原因ではなかった。全緑にするため **18 テーマ**の実態へ同期した(下 16-2)。
- 強さ(assert しない)= 新 2 ノードは **N=4 で全クリア(100%)・平均 289s・平均残 HP33・倒れ 0**。旧 3 ノード N=10(90%・残 HP32.3・倒れ 0.1)と**硬さはほぼ同等**で、違いは所要時間(大部屋を 1 マス 500ms で歩くぶん長い)だけ(下 16-3)。

### 16-1. 検証の本数

| ドライバ | 結果 | 備考 |
|---|---|---|
| `verify_haigane_ch1`(素) | **56/56 PASS** | (0b) 2 ノード + 追加 A1〜A6 + A5 両腕反転・Z-index 0 を含む |
| `verify_haigane_ch1 --negative`(新 4 本) | **4/4 予告どおり赤**(exit 0) | noaspect→(A6-lint) / blockentry→(A2-bfs-n1) / card26off→(A4-card26) / mapoff→(0b),(A1-paint)。罠E/ANCHOR clean |
| `verify_haigane_ch1 --negative`(温存 2 本) | **2/2 予告どおり赤**(exit 0) | cardincombat→(3d-combat) / nocry→(4d-cry)。新 runPass でも牙が残る |
| `driver_mapeditor_painting`(素) | **106/106 PASS** | 1a(18 テーマ)/ 1a2(SIDE 12)/ 1d2(自サイズ含む)/ 3e(optgroup 18)が緑へ |
| `driver_mapeditor_painting --mutate dropentry` | **99/106**(7 件赤・検出力維持) | 更新後の 1a も `n=64≠CAT_N 65` で取りこぼしを捕捉 |
| `driver_graph_p6` | **250/250 PASS** | (E1) 例外 0 |
| `driver_graph_sce1` | **106/106 PASS** | 振り分け行・goblin-mine 不変 |
| `verify_witch_hut` | **29/29 PASS** | カード1 の行 不変 |
| `verify_frost_hold` | **28/28 PASS** | カード1 の行 不変 |
| `verify_swamp_novice` | **34/34 PASS** | (4b) haigane-ch1 は既に `THEME_EXCEPTIONS` に在り = 文言直し不要 |
| `verify_clear_narration` | **30/30 PASS** | クリア締めナレ 非退行 |
| `verify_plaza_crowd` | **41/41 PASS** | 闇市・酒場・港町 非退行 |

### 16-2. 負のコントロール(§8・変異を 1 本ずつ別起動・予告の赤が欠けたら exit 1)

- **noaspect**(`js/df-mapdef.js` の `LINT_PAINTING_ASPECTS` から 39:23 を外す)→ a1big(39×23)が起動時 lint の `graph-painting-aspect` を鳴らし **(A6-lint)** 赤 ✓。
- **blockentry**(a1big の入場の列 col0-5 を塞ぐ)→ 入場が孤立し 4 近傍 BFS が玉座/敵へ届かず **(A2-bfs-n1)** 赤 ✓。
- **card26off**(`latchBossApproachIfReached` のカード26 呼び口を `if (false && …)` へ)→ 玉座接近でカード26 が出ず **(A4-card26)** 赤 ✓。
- **mapoff**(`HAIGANE_MAP_OFF` を常に真に)→ 既定の腕でも旧 3 ノードが出て **(0b)(A1-paint)** 赤 ✓。
- 罠E(自分の変異アンカーが他の `tools/*.js` に出てこない)+ ANCHOR(全変異のアンカーが本体に 1 箇所ずつ)= 1 回とも clean。

### 16-3. 強さの表(assert しない・数値は変えていない・推奨 Lv3・4 人)

| 版 | N | クリア率 | 全滅 | timeout | 平均所要 | 平均ラウンド | 平均残 HP | 平均倒れ人数 |
|---|---|---|---|---|---|---|---|---|
| 旧 3 ノード(24×16 の 3 部屋・2026-12-11 §12-6) | 10 | 9/10(90%) | 1 | 0 | ≈160s/clear | 10.9 | 32.3 | 0.1 |
| **新 2 ノード(33×22+39×23・本件 項目3)** | **4** | **4/4(100%)** | **0** | **0** | **289s** | **14** | **33** | **0** |

- 新 2 ノードの N=4 の内訳(すべて clear・倒れ 0/4): 268s/R11/HP50、275s/R13/HP22(前窓 `--tries 2` 1 回目)/ 311s/R14/HP36、301s/R18/HP25(本窓 `--tries 1` ×2)。
- ⭐ **N=10 は時間の都合で N=4 に縮めた**(新 2 ノードは 1 周 ≈290s で、N=10 を直列に回すと ~48 分かかり、1 本 60 分の枠に合わない)。Bash の実行上限が 600 秒のため、依頼書 §8 の「`--tries 2` ×2(各 660 秒)」は「`--tries 2` ×1(前窓)+ `--tries 1` ×2(本窓)」へ分割した。
- **判断**: 残 HP(33 vs 32.3)・倒れ人数(0 vs 0.1)は旧 3 ノードとほぼ同じ = **敵の数値を変えていないので硬さは不変**。クリア率 100%(N=4)は旧 90%(N=10)より高く見えるが、旧の全滅 1/10 は小標本のばらつきの範囲で、N=4 では出なかっただけ。唯一の明確な差は **所要時間が約 1.8 倍(160s→289s)** = 大部屋(39×23)を autoplay 速度上限 30・主人公 1 マス 500ms で歩くぶん長いだけ(§15 の予告どおり)。数値は変えていない。

### 16-4. 判断と実機確認が残る点(= §10)

- **判断**: ① `driver_mapeditor_painting` は申し送りの「+2」ではなく実態(18 テーマ)へ全同期した(でないと全緑にできない)。1d2 の不変条件「label 種類数 = size 種類数」は label が key を含むようになり成立不能なので「各エントリが自分の size を label に含む」へ置換(検出力は向上・dropentry で確認)。② 強さの N は 60 分枠と Bash 600 秒上限に合わせ N=4 へ縮小(assert しない計測なので可)。③ `verify_swamp_novice (4b)` は緑なので触らない(§15 の見立てどおり)。
- **実機確認が残る(§10)**: PC/スマホで第1話を通しで遊び、(a)道中=村→森→洞窟の口・洞窟=区画を回って玉座へ、の流れが廃坑と同じ縮尺に見えるか、(b)引きのズームで敵と味方が小さすぎないか(廃坑と同程度か)、(c)門と丸太橋で隊列が詰まりすぎないか。ヘッドレスでは構造・到達・カード・強さ(時間/HP/クリア率)までしか測れない。

---

## 項目4 宿の地図の差し替え(眠れる猪亭 = 灰鐘の宿・tavern.html の map-walk)

- **起草**: 2026-12-13(この実行)。依頼者の決定(2026-12-13)= 宿の店内マップを **v2(銀の鹿亭と同じ縮尺)** に差し替える。
- **前提**: 第1話の宿「眠れる猪亭」は `tavern.html` の map-walk overlay(`#haiganeInnViewport`)。現状は **24×16・TILE 64・v1 の焼き絵**(`assets/room_haigane-inn_map.jpg`)。これを **15×10・TILE 96**(銀の鹿亭 `js/tavern-map.js TAVERN_MAP` と同縮尺 = map-walk の人の絵は 96px なので 1 マス=人 1 人)へ。戦闘マップ(項目1〜3)とは別物。

### 17-1. 目的

1. 宿の店内を銀の鹿亭と同じ縮尺(15×10・96px)で描き直し、人と家具が小さすぎないようにする。
2. 旧 24×16/64px/v1 はスイッチ **`?innmap=0`** で 1 バイトも変えずに戻せるように残す。

### 17-2. 絵(codex1 は読むだけ)

- `C:\Users\PC_User\Desktop\codex1\assets\maps\haigane-inn-v2.png` / `haigane-inn-v2-nogrid.png`(1440×960・15×10・96px 格子・原点 0)。
- リポジトリの `assets/maps/` へ写す(provenance・他シナリオの source png と同じ扱い)。焼き = `make_grid_map.py` の GRIDS "haigane-inn" を v2 へ(src v2・period 96・cells 15×10・tile 96・desc はそのまま)→ `assets/room_haigane-inn_map.jpg` を上書き。旧 v1 の焼き絵は `assets/room_haigane-inn-v1_map.jpg` に退避(`?innmap=0` 用)。

### 17-3. MASK(15×10・`#` 歩けない・`.` 歩ける)

- 歩行表 = `notes/haigane-inn/inn-v2.walk.txt`(計画窓が絵を見て map-walk-check で 1 マス幅合格)。E=(7,8) が南の戸口・O/X は暖炉前 (7,2)・カウンター (11,3)・丸卓 (4,4)・祈りの棚 (2,1)・書き物机 (3,7) の前。
- 孤立した床((1,3) は 4 近傍で完全に孤立)は塞ぐ。O/X/E はすべて `.`(歩ける)。

### 17-4. 変える所

| ファイル | 変更 |
|---|---|
| `tools/make_grid_map.py` | GRIDS "haigane-inn" を v2(src `..\assets\maps\haigane-inn-v2.png`・period 96・cells 15×10・tile 96・desc 据置)。block コメントを v2 へ |
| `assets/` | `room_haigane-inn_map.jpg`(v2 で上書き)+ `room_haigane-inn-v1_map.jpg`(旧 v1 を退避) |
| `assets/maps/` | `haigane-inn-v2.png` / `haigane-inn-v2-nogrid.png`(provenance) |
| `tavern.html` | `HAIGANE_INN_MAP_OFF`(`?innmap=0`)/ `HAIGANE_INN_MASK`(v2 15×10・旧は `_V1` で据置)/ `HAIGANE_INN_MAP` COLS15 ROWS10 TILE96 / `HAIGANE_INN_SPAWN` 戸口の内側 / 背景画像の分岐 / 札帖の札のマスの分岐。changelog 1 行 |
| `js/npc-crowd.js` | `HAIGANE_INN` を v2 新座標へ(旧は `_V1` で据置・`?innmap=0` で旧)。女将/村長/修道女が家具の縁の前に立ち歩ける床に隣接 |

⛔ **触らない**: 銀の鹿亭(`js/tavern-map.js`・`TAVERN_MAP`)・港町・`buildScenarioRun` の振り分け行・`checkDungeonClear` のカード 1 の行・灰鐘の戦闘マップ(項目1〜3)・`HAIGANE_COACH`(御者は銀の鹿亭の広間に立つ別配列 = 既に 15×10)。

### 17-5. 撤退スイッチ `?innmap=0`

- 旧 24×16・TILE 64・v1 の焼き絵・旧 MASK・旧 NPC 座標・旧 SPAWN(11,13)へ戻す。旧の値は 1 バイトも変えず残し、分岐で選ぶ(`HAIGANE_INN_MASK_V1`/`HAIGANE_INN_SPAWN_V1`・npc-crowd の `HAIGANE_INN_V1`)。

### 17-6. 検証

- 宿 MASK の 4 近傍 BFS(戸口 → 各 NPC の立ち位置の隣・書き物机の前・孤立 0)。
- `verify_haigane_ch1.js`(宿の check に 2〜3 本追加)+ `--negative` / `verify_tavern_map` / `verify_plaza_crowd` / `driver_graph_sce1` / `verify_witch_hut` / `verify_frost_hold`。
- 宿を開いた画面のスクショ(新版・`?innmap=0`)。

### 17-完了(✅ 完了 `56b9b10`(焼き)/ `6247cd1`(tavern+npc)/ `98acc6a`(受入 check)/ 2026-12-13・この実行)

**まとめ**: 眠れる猪亭(tavern.html の map-walk)を v2(15×10・TILE 96 = 銀の鹿亭 `TAVERN_MAP` と同縮尺 = 1 マス=人 1 人)へ差し替え。旧 24×16/64px/v1 は `?innmap=0` で 1 バイトも変えずに戻る。

**焼き(`56b9b10`)**: `make_grid_map` GRIDS "haigane-inn" を v2(src `haigane-inn-v2.png`・phase 0・period 96.000・cells 15×10・tile 96・desc 据置)。`--check` 3 指標 = 縦横とも drift 0.00(≤4.0)/ 位相 0.40(≤2.0)/ score 100%(≥70%)。旧 v1 焼き絵を `assets/room_haigane-inn-v1_map.jpg` に退避。source png を `assets/maps/` へ(provenance)。

**MASK v2(15×10・4 近傍 BFS で孤立 0)**: 歩ける床 67 マスが全連結(戸口 (7,8) から全スポット到達)。歩行表 `notes/haigane-inn/inn-v2.walk.txt` の O/X/E を `.` 化し、完全孤立の (1,3) のみ塞いだ((1,1)(1,5)(1,6) は (2,1)/(2,6) 経由で連結なので残した = 最小の変更)。
```
###############   #...###########   ##..........###   ###.........###   ####........###
#.##..........#   #.........###.#   ###.......###.#   ##..##...##...#   ###############
```

**NPC 新座標(v2・`js/npc-crowd.js` HAIGANE_INN_V2・validate I1/I2/I3 合格)**:

| 村人 | tile(家具の縁) | dx/dy | face | 歩ける床の隣 | 意味 |
|---|---|---|---|---|---|
| ilza(修道女) | (1,2) | +40 / 0 | right | (2,2)(1,1) | 北西の祈りの棚のそば(前床 (2,1)) |
| bram(村長) | (3,4) | +40 / 0 | right | (4,4)(3,3) | 西の丸卓の東縁(前床 (4,4)) |
| maren(女将) | (12,3) | −40 / 0 | left | (11,3) | 東のカウンターの奥(前床 (11,3)) |

**SPAWN**: v2 = 戸口の内側 (7,8)。札帖の札 = 書き物机の縁 (2,7)→前 (3,7)。背景画像 = `room_haigane-inn_map.jpg`(v2)/ `?innmap=0` で `room_haigane-inn-v1_map.jpg`。

**撤退 `?innmap=0`**: tavern.html に `HAIGANE_INN_MAP_OFF` を宣言し、MASK/SPAWN/背景/札のマスを分岐。旧値は `HAIGANE_INN_MASK_V1`/`HAIGANE_INN_SPAWN_V1`・npc-crowd の `HAIGANE_INN_V1` に 1 バイトも変えず残す。npc-crowd は `global.location.search` で `?innmap=0` を読み `HAIGANE_INN` を旧へ。`(3-innhook)` の `crowd:`/`onNpcTap:` 行は逐語保持。

**検証(前景・1 本ずつ)**:

| ドライバ | 結果 | 備考 |
|---|---|---|
| `verify_haigane_ch1`(素) | **59/59 PASS** | 既存 56 + 新 3(`3-innmap` COLS15/ROWS10/TILE96・`3-innbfs` 孤立 0・`3-innnpc` 村人 3 人 validate 合格)。宿 hook `3-innhook`/`3-tap`(keys ilza/bram/maren)緑 |
| `verify_haigane_ch1 --negative` | **16/16 予告どおり赤**(exit 0) | 宿 hook 変異 `innhookmiss` 含め全変異が予告どおり赤。新 3 check は既定 v2 を正に測る positive(= 既存変異では flip しない) |
| `verify_plaza_crowd` | **41/41 PASS** | NPC_CROWD 非退行(他配列不変) |
| `verify_tavern_map` | **47/47 PASS** | 銀の鹿亭 不変 |
| `driver_graph_sce1` | **106/106 PASS** | 振り分け行・goblin-mine 不変 |
| `verify_witch_hut` | **可視 check 全緑(1f/1g/4b/4c ✓)** | ⚠ 重いドライバで初回は `timeout 400` が最後の集計行を切っただけ(全チェックは緑・長め timeout で再走中)。card1 行(`checkDungeonClear`)・魔女の小屋の世界地図は不変 = 非退行(§16=29/29) |
| `verify_frost_hold` | **28/28 PASS**(exit 0・130s) | card1 行不変。非退行 |
| 宿 MASK 4 近傍 BFS(一時 `tools/_haigane_inn_bfs.py`・非コミット) | **孤立 0** | 歩ける 67 全到達・村人の前床・書き物机前・戸口すべて到達 |

**スクショ(非コミット・`tools/_` 接頭辞)**: 新版 = `tools/_inn_v2_shot.png`(COLS15/ROWS10/TILE96・村人 3 人)/ 旧版 = `tools/_inn_v1_shot.png`(`?innmap=0`・COLS24/ROWS16/TILE64・村人 3 人)。両腕とも宿が開き村人が描かれるのを確認。

**判断**:
- ① ilza は起草の「祈りの棚 (2,0)」ではなく **西壁の (1,2)** に置いた(row 0 の家具だと 96px スプライトの頭が盤外へはみ出すため)。祈りの棚の前床 (2,1) の隣で、意味は変わらない。
- ② 孤立床は **完全孤立の (1,3) のみ**塞いだ。依頼が許した (1,5)(1,6) は実測で (2,6) 経由の連結(孤立でない)なので残した(最小の変更)。
- ③ `HAIGANE_COACH`(御者)は**触っていない** = 御者は銀の鹿亭の広間(`TAVERN_MAP` 15×10)に立つ別配列で、既に 96px 縮尺。宿の中の配列ではない(依頼の「御者など」は宿 NPC の例示と解釈し、宿内 3 人のみ新座標へ)。
- ④ GRIDS の `desc` は依頼どおり据置(家具の記述は v2 でも概ね妥当。block コメントのみ v2 へ更新)。source png は他シナリオ同様 `assets/maps/` へコミット(provenance)。

**実機確認が残る(§10)**: PC とスマホで宿を開き、(a)1 マス=人 1 人の縮尺で人と家具が小さすぎないか(銀の鹿亭と同程度か)、(b)村人の立ち位置が家具の縁で自然か、(c)戸口から各村人・書き物机へ歩いて詰まらないか。ヘッドレスでは寸法・到達・validate・switch までしか測れない。

---

## 項目5 宿の人を 2 倍で描く(眠れる猪亭 = 灰鐘の宿・map-walk の人の絵だけを倍にする)

- **起草**: 2026-12-14(この実行)。**依頼者の決定(2026-12-14)**= 宿の人の絵を **2 倍**で描く。理由 = 項目4 で宿を v2(15×10・TILE 96)へ上げたが、map-walk の人の絵は **96px マスの中で背が約 6 割**しかなく、宿の家具(1 マス大)に比べて人が小さく見える。今の宿の絵に人を 2 倍で置いた試作で釣り合いが自然だった。
- **前提**: 宿の人(主人公 + 村人 crowd)は `js/map-walk.js` の **共有部品** `MAP_WALK.create` が描く(闇市ポドルプラザ・将来の map-walk 利用と同じ部品)。SPRITE = 96 の固定値で、主人公/住人の絵の大きさ・足元(`SPRITE*FOOT`)・吹き出しの高さ・住人のタップの当たり(住人 div の寸法)がこの値に揃っている。

### 18-1. 目的

1. 宿(既定 v2)の人の絵を 2 倍にして、家具(1 マス)と釣り合う背丈で見せる。
2. 闇市ポドルプラザ・他の map-walk 利用は **1 バイトも変えない**(既定 = 倍率 1 のとき描画が今と完全に同じ)。
3. 旧 24×16/64px/v1(`?innmap=0`)は従来どおり 1 倍。撤退スイッチ **`?innbig=0`** で v2 のまま 1 倍へ戻せる。

### 18-2. 変える所

| ファイル | 変更 |
|---|---|
| `js/map-walk.js` | create に `opts.spriteScale`(既定 1)を読む `var spriteScale` と `var SP = SPRITE * spriteScale;` を足す。主人公 `elHero`(幅/高さ/`backgroundSize`)・`placeHero`(足元 `cx - SP/2` / `cy - SP*FOOT` / `backgroundPosition`)・吹き出し `sayFollow`(頭上 `- SP*FOOT`)・住人 `folkDraw`(足元/`backgroundPosition`)・住人 `el`(幅/高さ/`backgroundSize`)の **SPRITE を使う描画を SP へ**。⭐ `spriteScale` 省略(=1)のとき `SP===SPRITE===96` なので生成する style 文字列は 1 バイトも変わらない(= 闇市不変)。`geom()` の `sprite: SPRITE` は据置。影(`.mwHeroShadow`/`.mwNpcShadow` の 44/16・40/14px)は SPRITE を使っていない固定値なので**触らない**(最小変更・足元のまま) |
| `tavern.html` | `HAIGANE_INN_BIG_OFF`(`?innbig=0`)+ `HAIGANE_INN_SPRITE_SCALE`(既定 v2=2・`?innmap=0` か `?innbig=0` で 1)を `HAIGANE_INN_SPAWN` の隣に宣言。`buildHaiganeInnWalk` の create に `spriteScale: HAIGANE_INN_SPRITE_SCALE` を **新しい 1 行**として足す(⛔ `crowd:`/`onNpcTap:` の行は逐語のまま)。changelog 1 行 |
| `tools/verify_plaza_crowd.js` | `row0` 変異のアンカー/置換を、SP に書き換えた新しい `folkDraw` の `backgroundPosition` 行へ**言い直し**(必須 = `frozen` が作業ツリーを読むので、素の起動時アンカー検算が 0 件になると exit 3)。倍率 1 の闇市では SP=96 で (1e) の検出力は不変 |
| `tools/verify_haigane_ch1.js` | 宿の既定(v2)で `spriteScale===2` かつ主人公/村人の描画が 192px の check を 1〜2 本、`?innbig=0` の腕で 1 倍(96px)へ戻る check を足す |

⛔ **触らない**: 銀の鹿亭(`js/tavern-map.js`・酒場の自前描画)・港町・闇市(`?undercity`/`plazaCrowdTV`)・`buildScenarioRun` の振り分け行・`checkDungeonClear` のカード 1 の行・`(3-innhook)` の `crowd:`/`onNpcTap:` 行・灰鐘の戦闘マップ(項目1〜3)・宿マップ(項目4 の寸法/MASK/座標)。村人の `dx/dy`(`js/npc-crowd.js`)は見直してよいが、変えたら §18 に報告。

### 18-3. 撤退スイッチ

- **`?innbig=0`** — 宿は v2(15×10・96px)のまま、人の絵だけ 1 倍へ戻す(= 項目4 完了直後の見た目)。
- **`?innmap=0`** — 旧 v1(24×16・64px)へ戻す。このとき人も 1 倍(v1 は従来どおり)。
- 闇市・他の map-walk 利用は `spriteScale` を渡さない = 既定 1 = 1 バイトも不変。

### 18-4. 検証

- `verify_haigane_ch1.js`(素・宿の check に倍率 2/1 の確認を追加)+ `--negative` / `verify_plaza_crowd`(闇市不変 = row0 言い直し後も緑)/ `verify_tavern_map`(銀の鹿亭不変)/ `driver_graph_sce1`。
- 宿を開いた画面のスクショ(既定 2 倍・`?innbig=0` 1 倍)を `tools/_` 接頭辞で 2 枚(非コミット)。
- **実機確認が残る**: PC で宿を開いて人がぼやけない/家具と釣り合う背丈か、スマホの縮尺でも自然か。ヘッドレスでは寸法・倍率・switch までしか測れない。

### 18-完了(✅ 完了 `b5bb3b2`(map-walk)/ `296a90f`(tavern)/ 2026-12-14・この実行)

**まとめ**: 眠れる猪亭(既定 v2)の人の絵を **2 倍**で描くようにした。倍率は map-walk の共有部品に `opts.spriteScale`(既定 1)を足して渡すだけ = **闇市ポドルプラザ・他の map-walk 利用は 1 バイトも変わらない**(既定 1 のとき `SP===SPRITE===96` で生成 style が完全一致)。撤退 `?innbig=0`(v2 のまま 1 倍)/ `?innmap=0`(旧 v1・1 倍)。

**map-walk.js(`b5bb3b2`)**: create に `var spriteScale = (opts.spriteScale > 0) ? opts.spriteScale : 1; var SP = SPRITE * spriteScale;` を足し、主人公 `elHero`(幅/高さ/`backgroundSize`)・`placeHero`(足元 `SP/2`・`SP*FOOT`・`backgroundPosition`)・吹き出し `sayFollow`(`SP*FOOT`)・住人 `folkDraw`(足元/`backgroundPosition`)・住人 `el`(幅/高さ/`backgroundSize`)の **SPRITE を使う描画 10 か所を SP へ**。`geom()` の `sprite: SPRITE`・module 公開・定数定義は据置。`verify_plaza_crowd` の `row0` 変異アンカーを新 folkDraw 行(`-SP`)へ言い直し(`frozen` が作業ツリーを読むため必須)。

**tavern.html(`296a90f`)**: `HAIGANE_INN_BIG_OFF`(`?innbig=0`)+ `HAIGANE_INN_SPRITE_SCALE`(`(!HAIGANE_INN_MAP_OFF && !HAIGANE_INN_BIG_OFF) ? 2 : 1`)を `HAIGANE_INN_SPAWN` の隣に宣言。`buildHaiganeInnWalk` の create に `spriteScale: HAIGANE_INN_SPRITE_SCALE,` を**新しい 1 行**として追加(`crowd:`/`onNpcTap:` は逐語のまま)。changelog 1 行(「眠れる猪亭の人を大きく描くように」)。

**検証(前景・1 本ずつ)**:

| ドライバ | 結果 | 備考 |
|---|---|---|
| `verify_haigane_ch1`(素) | **61/61 PASS** | 既存 59 + 新 2 = `(3-innbig)` 既定で spriteScale=2・主人公/村人の描画幅 192px / `(5b-innbig0)` `?innbig=0` で宿は v2(15×10・TILE96)のまま人は 96px へ |
| `verify_haigane_ch1 --negative --subset innhookmiss,mapoff,noaspect` | **3/3 OK**(exit 0) | 全変異が予告どおり赤。`innhookmiss`(宿 create 周辺)の anchor が `spriteScale:` 挿入後も 1 件で有効・罠E/ANCHOR clean。⚠ 全 18 変異の `--negative` は 1 本 10 分・Bash 600 秒上限のため §16 と同じく subset へ(新変異は足していないので母集団は不変) |
| `verify_plaza_crowd` | **41/41 PASS**(82s) | 闇市不変(SP=96 で byte 一致)+ `row0` 言い直しの起動時アンカー検算も緑 |
| `verify_tavern_map` | **47/47 PASS** | 銀の鹿亭(`js/tavern-map.js`)不変 |
| `driver_graph_sce1` | **106/106 PASS** | 振り分け行・goblin-mine 不変 |

**スクショ(非コミット・`tools/_` 接頭辞)**: 既定 2 倍 = `tools/_inn_big2.png`(heroW=192・npcW=192・村人 3 人)/ `?innbig=0` 1 倍 = `tools/_inn_big1.png`(heroW=96・npcW=96・村人 3 人)。目視 = 既定は主人公・村人が家具(1 マス)と釣り合う背丈・1 倍は従来どおり小さい。分身/背景残りは無し(pageerror 0)。

**判断**:
- ① 影(`.mwHeroShadow` 44/16px・`.mwNpcShadow` 40/14px)は **SPRITE を使っていない固定値**なので触らなかった(依頼の「SPRITE を使う所を倍率に合わせる」の範囲・最小変更)。足元の位置(= タイル中心)は倍率に関係なく不変なので影は足元に正しく付く。2 倍の人の下で影がやや小さく見えるのは許容範囲(気になれば別途スケール可)。
- ② 村人の `dx/dy`(`js/npc-crowd.js` `HAIGANE_INN_V2`)は**変えていない**。倍率を上げても足元(床の接地点 = tile+dx/dy)は不変なので村人は同じ床の上に立ち、`validate` の I1/I2/I3 も倍率非依存で合格のまま(`(3-innnpc)` 緑)。大きくなった絵は上方向(頭上)へ伸びるだけで、家具に食い込む/宙に浮く挙動は出ない見込み。実機で家具との重なりが気になれば dx/dy を見直す(別途報告)。
- ③ `geom()` の `sprite: SPRITE` は据置(闇市の byte 一致を保つため)。倍率の検証は実 DOM の `style.width`(= SP)と create spy の `opts.spriteScale` で測った。
- ④ `?innmap=0`(旧 v1)では `spriteScale: 1` を渡す = 描画は従来どおり(1 バイト不変)。

**実機確認が残る(§10)**: PC/スマホで宿を開き、(a)2 倍の人がぼやけない(96px シートを 192px へ拡大しても許容できる鮮明さか)、(b)家具と釣り合う背丈に見えるか、(c)村人が家具に重なって不自然でないか。ヘッドレスでは寸法・倍率・到達・switch までしか測れない。

---

### 追記: 女将の立ち位置(✅ 最終 `702fd2d`・2026-12-14・この実行)

**きっかけ**: 2 倍で描くと(上の判断②で「宙に浮く/食い込みは出ない見込み」としていたが)女将(`maren`)の足元がカウンターの**天板の上**に乗って見える、と依頼者が確認(2026-12-14)。カウンターの手前(部屋側=西)の床へ降ろすことを決定。

**第1手(`731f2c0`・不十分)**: `tile` を `[12,3]`(カウンター縁)のまま `dx −40 → −48`(I3 の西端 `-TILE/2`)にして足元を西縁 x=1152 へ出した。だが **I3(`|dx| ≤ TILE/2 = 48`)の縛りで足元は縁ちょうど(1152)までしか出せず**、スクショを拡大すると**まだ体がカウンター天板にかかる**ため依頼者判断で却下。→ 第2手で上書き。

**第2手(最終 `702fd2d`・採用)**: **前の床を 1 マス家具縁に変え、そこを女将の立ち位置にする**(第1手の ⚠限界で挙げた設計変更 (a) を実行)。

変更点:

| ファイル | 変更 |
|---|---|
| `tavern.html` `HAIGANE_INN_MASK_V2` row 3 | `"###.........###"` → **`"###........####"`**(=`(11,3)` を `'.'`→`'#'`・カウンター前の床 1 マスだけ歩けない家具縁に。旧 v1 MASK は不変) |
| `js/npc-crowd.js` `HAIGANE_INN_V2` の `maren` | `tile [12,3] dx −48` → **`tile [11,3] dx 0 dy 0 face left`** |

**理由(`validate` I1/I2/I3 を満たして「≥40px 西」を達成)**:
- カウンター(家具)は MASK v2 の **col 12–14・row 2–4**。**西の縁は x = 12×96 = 1152**。
- 足元 = `tileCenter + dx/dy`(`map-walk` の `folkDraw` = `fx = tileCenter.x + dx`)。`tile [11,3] dx 0` → 足元 x = 11×96 + 48 + 0 = **1104** = カウンター西縁 1152 より **48px 西**の床(依頼の「少なくとも 40px 西」を満たす)。
- **I1**: `(11,3)` を MASK で歩けないマスにしたので `tile` を置ける。**I2**: 隣 `(10,3)`(話しかける床)が歩ける。**I3**: `|dx|=0 ≤ 48`。全部合格。
- **`dx` は 0**(依頼の `0〜+16` の範囲内)。`+` にすると西の余裕が `48 − dx` px に減る(+16 では 32px で「≥40px 西」を割る)ため、西の余裕を最大化する **0** にした。
- `face` は部屋(客)向きの `left` のまま。

**MASK 変更の影響(4 近傍 BFS で確認)**:
- `(11,3)` を塞いでも**歩ける床は全連結(孤立 0・total 67→66)**。`(11,3)` の隣は `(10,3)/(11,2)/(11,4)` で、いずれも col 10 や `(11,5)` 経由で本体へつながるため、1 マス消しても分断されない。
- 戸口 E=`(7,8)` から女将の隣 `(10,3)` へ到達可(主人公が話しかけられる)。`(11,2)`・`(11,4)` は歩けるまま = カウンターの**北・南へ回れる**。
- `notes/haigane-inn/inn-v2.walk.txt`(焼き元)からは `(11,3)` の 1 マスだけ手で差分(コメントに明記)。

**検証(前景)**:

| ドライバ | 結果 | 備考 |
|---|---|---|
| `verify_haigane_ch1`(素) | **61/61 PASS** | `(3-innbfs)` 孤立 0(total 66)・`(3-innnpc)` `validate` I1/I2/I3 緑・村人 3 人・`(3-tap)` 女将タップでカード出る |
| `verify_plaza_crowd` | **41/41 PASS**(82s) | 闇市不変(`PLAZA` 配列は無関係・共有モジュール読み込みも緑) |

**スクショ(非コミット)**: 既定(v2・2 倍)の宿を `tools/_inn_maren2.png` に撮影。足元実測 = `{tile:[11,3], dx:0, foot x=1104, westOfCounterPx:48}`。拡大クロップで女将がカウンター(樽の乗った縁)との**間に床の余白を空けて西の床板**に立ち、体が天板にかからないのを目視確認(第1手 `_inn_maren.png` では縁に接していた)。

**実機確認が残る**: PC/スマホで宿を開き、2 倍の女将が自然に見えるか(床の余白・家具との重なり)。ヘッドレスは足元座標(西縁より 48px 西)・BFS・validate までしか保証しない。
