# 地底の菌糸洞(fungal-cave)の実装 — 本筋外の行き先 1 か所(発光キノコの地底洞・2 ノード・Lv8)

- **起草**: 2026-12-05(計画窓) / **ステータス**: **承認済**(2026-12-05 依頼者承認「承認してノートに記載」)
- **着手**: **項目1〜4 すべて済み = 完了**(項目4 = §7 の言い直し前半 10 本[`86cea71`〜`88aeee5`・§12-5]+ 後半 = 全数走査 326 本[main `89dd78c`・12/8〜12/9]完走と (D4) の言い直し[`1d659f0`・§12-6])(2026-12-10・裏実行 branch `duet/20261210-125118`)。項目1(素材)= `03b30c4`(2026-12-05)。項目2(本体・STEP1〜6)済み。項目3(受入・詰み直し・強さの直しで n1 手下 2→1 → クリア 4/10・否定テスト 11 本赤・依頼者「このまま push」2026-12-08・§12-3)。項目2 の全数走査前提は満たした(走査 323 本 12/06 完走 + 答え取り直し 35 本 12/07 完了・push 済み)。詳細は §12-3〜§12-6。
- **番号**: 振らない(README の #120 以降は番号を振らない運用 = desert-tomb / misty-manor / sea-wreck / crater-shrine の 4 か所と同じ。詳細は §11)
- **触るファイル(本実装で)**: `index.html` / `tavern.html` / `js/df-mapdef.js` / `tools/make_grid_map.py` / `tools/codex1_sprites.json` / `js/changelog.js` / `assets/`(焼き MAP 2 枚 + スプライト 3 体 + 受注帯 + クリア音声)/ `tools/verify_fungal_cave.js`(新規)
- ⛔ **触らないファイル**: `js/world-map.js` / `world.html`(ワールドマップに点を置かない = crater-shrine と同じ。SITES 不在)・`town.html` / `title.html` / `audio.js`(クリア音声の配線が id キーで自動なら不要。§4-STEP6 で確認)・`js/save-slots.js` / `js/tavern-map.js` / `js/npc-crowd.js`・勝利判定 / `defeatEnemy()` / `runEncounter` の手番ループ / `checkTrapTrigger()`。
- **会議**: `dev-meetings/2026-12-05_fungal-cave-plan.md`(第2段・依頼者承認済み)/ `dev-meetings/2026-12-05_next-after-sea-wreck.md`(第1段)。
- **型**: `実装依頼書/_TEMPLATE_new_location.md`(dev-loop 4 項目・足す口の全数・地図 4 段・受入ドライバの型・言い直す golden)。前の行き先 = **crater-shrine(火口の社)** の足跡を写す。

---

## ⚠⚠ 実装の着手は「全数走査が緑で終わってから」(会議の決定)

- **項目1(絵の取り込み)まで**は、コードの本体に触らない(焼き・台帳・検査)ので先行してよい。絵は **2026-12-05 に Codex から納品済み**(下記 §6 の取り込み元)。
- **項目2 以降(本体・受入・非退行)は、12/04 の順番の ④(検証の赤の取り直し + 火口の社・難破船の全数走査・約 13〜16 時間)が緑で終わってから始める**。走査を 2 本重ねない(会議の決定)。
- ⚠ **この起草の時点で全数走査(`C:\Users\PC_User\.claude\dev-loop\sweep1205\`)が走行中**。実装窓もブラウザを使う検証ツール(`tools/driver_* / verify_* / probe_*`)は走査と同じ port でぶつかるので、走査が終わるまで流さない。

---

## 1. 目的

本筋外の行き先を 1 か所足す(発光キノコの生える地底の洞 = 新バイオーム)。火口の社(crater-shrine)と同じ「本筋外・2 ノード・ワールドマップに点を置かない・酒場の依頼だけ」の型。D&D の地下洞らしい「鍾乳石に化けた怪物」と「岩肌の触手蟲」で、物理偏重パーティに歯ごたえを出す。

**ユーザー決定(2026-12-05・会議 `2026-12-05_fungal-cave-plan.md` の「依頼者の決定」)**:

- **ボスは 2 体**: n0 の中ボス = シャンブリング・マウンド(shamblingMound)/ n1 のボス = ローパー(roper)。両方 Codex に新規発注済み(納品済み)。
- **手下**: グリック(grick)を新規発注(納品済み)。⭐ 会議第2ラウンドでは「手下を廃墟の大蜘蛛で流用すれば絵は 1 体で済む」案もあったが、依頼者がグリックの新規発注を選んだ(岩肌の触手蟲は他の敵とシルエットが被らない)。→ **新しい敵の型は 3 つ**(roper・shamblingMound・grick)。
- **推奨 Lv8**(砦の後に解放・霜の巨人の砦 frost-hold と同じ帯)。⭐ 会議の初期ブレストでは Lv7/Lv9 も議論されたが、最終決定は **Lv8**(第1段の順番の「ローパー CR5 を Lv9 で持たせると硬いだけになる」→ Lv8 が無理のない落としどころ)。
- **主役(ボス)の候補の変遷**: Carrion Crawler は **5e SRD に無く、3.5 の Product Identity 一覧にある**ため却下(beholder / displacer beast と同じ扱い)。Grick Alpha(CR7)も SRD 外。→ ボスは SRD 内の Roper(CR5)+ Shambling Mound(CR5)、手下は Grick(CR2)。

- **舞台**: 発光キノコの生える地底の洞。屋内(霧あり)・**2 ノード**。
  - n0「光る菌糸の回廊」: グリック 3 + 中ボスのシャンブリング・マウンド。胞子の罠。
  - n1「鍾乳洞の地底湖」: グリック 1([34,14]) + ローパー(ボス・鍾乳石に化けている)。⭐ 当初グリック 2 だったが強さの直し(依頼者決定 2026-12-08・§12-3)で 1 へ。
- **依頼主**: 港町フランの薬師(光苔の薬の材料を採りに行った採集人が戻らない)。名前・台詞は §4-STEP1 で決める。
- **報酬 / clearXp / clearGold**: 同じ帯(frost-hold Lv8・crater-shrine Lv7)の間に収める。数値は §2-3 の実測値から決める。
- **撤退**: `?fungal=0`。

---

## 2. 着手前の実測(この窓が本番コードと実ファイルで確かめた事実)

⭐ 行番号は「2026-12-05 時点・この窓での実測」。実装窓は着手前にもう一度測り直す(別窓のコミットでずれる)。

### 2-1. 前の行き先 crater-shrine(火口の社)の足跡 — grep 全数(写し元)

リポジトリ全文で `crater-shrine|craterShrine|salamander` を数えた結果(`index.html` 30 / `tavern.html` 9 / `js/df-mapdef.js` 2 / `tools/make_grid_map.py` 9。⭐ `js/world-map.js` / `world.html` は **0 件** = ワールドマップに点を置かないのが確定)。fungal-cave は同じ口に置く:

| ファイル:行(2026-12-05 実測) | 口 | fungal-cave でどうするか |
|---|---|---|
| `index.html:3986` | `ROAD_CHEST_GOLD["crater-shrine"] = 75` | `"fungal-cave": <値>`(消えた隠し宝箱の金貨。crater=75 を目安) |
| `index.html:4371` | `SCENARIO_TEX["crater-shrine"]`(floor/wall) | `"fungal-cave": { floor, wall }`(無い id は廃坑テクスチャへ落ちる) |
| `index.html:5036` | `NODE_EXTRA_SPAWN_KINDS t["crater-shrine"] = { n0: ["search","loot"], n1: ["search"] }` | 同形。⚠ 宣言しないと罠と宝箱が**黙って 0** |
| `index.html:7447-7469` | `ROOM_PAINTINGS_DEF["crater-shrine"]`(`n0big`/`n1big`・`node:true`・MASK) | `n0big`/`n1big`。屋内扱い(`outdoor` は付けない) |
| `index.html:9330` | `SCENARIO_AMBIENT["crater-shrine"] = { rgb:"236,104,38", alpha:0.26, pulse:0.14 }` | 青緑/紫の 2 色の明滅。§2-2 と §4-STEP4 |
| `index.html:12515` | `ENEMY_TYPES.salamander`(1 体・新規) | `roper` / `shamblingMound` / `grick` の 3 体を足す。§4-STEP2 |
| `index.html:13395` | `SCENARIOS["crater-shrine"]`(title/flavor/perceptionDC/trapCount/trapTypeByNode/hiddenChestCount/clearXp/clearGold/clearNarration/spawns) | 同形。`perceptionDC:14`・`trapCount:1`・`trapTypeByNode:{n0:..,n1:..}` |
| `index.html:17986` | `SCENARIO_NARRATIONS["crater-shrine"]`(開幕 4 行) | 4 行 |
| `index.html:33184` / `33223` | `LORE_SKILL_OF.salamander="arcana"` / `LORE_CR.salamander=5` | 3 体ぶん。CR = grick 2・roper 5・shamblingMound 5(SRD)。技能は §4-STEP2 |
| `index.html:44869` | `NODE_EVENT_SPECS["crater-shrine"]`(入口 A2) | 入口 知覚 DC14。§2-2 で型が変わる |
| `index.html:45041` | `buildScenarioRun` の振り分け 1 行 `if (scenId==="crater-shrine") return buildCraterShrineRun()` | `if (scenId==="fungal-cave") return buildFungalCaveRun()`。⚠ 行を縦に揃え直さない(ドライバが逐語で握る) |
| `index.html:46719` | `buildCraterShrineRun()`(`p6Node` 直呼び) | `buildFungalCaveRun()`。§4-STEP3 |
| `tavern.html:4518-4541` | `scenarios` 1 件(id→place→side→title→difficulty→recommendedLevel→reward→client→dialog→enemies→locked→unlockAfter) | 同形。`recommendedLevel:8`・`locked:true`・`unlockAfter:"orc-fort"`。⚠ id→place の並び厳守 |
| `tavern.html:4660-4669` | 撤退 `?crater=0`(配列から splice・retire 無し) | `?fungal=0`。world は触らない |
| `tavern.html:7887` | `SCENE_ART["crater-shrine"] = true`(受注帯) | `"fungal-cave": true`(§art) |
| `js/df-mapdef.js:81` | `THEMES` に `{ id:"crater-shrine", name }` | `{ id:"fungal-cave", name:"地底の菌糸洞 (fungal-cave)" }`。⛔ `FIELD_THEME_IDS` に入れない(屋内) |
| `js/df-mapdef.js:1930` | `THEME_DEFAULT_ENEMIES["crater-shrine"] = { mob, boss }` | `{ mob:["grick"], boss:"roper" }`(?graph=0 退避用) |
| `tools/make_grid_map.py:702-721` | `GRIDS` に 2 行(corridor + sanctum) | 2 行(corridor + lake)。§6 |
| `tools/codex1_sprites.json:201` | salamander の台帳 1 行 | 3 行(roper・grick・shamblingMound)。§6 |
| `js/changelog.js` | `py tools/add_changelog.py` | 必須(§10) |

⭐ **LINT_PAINTING_ASPECTS は触らない見込み**: crater-shrine は df-mapdef に 2 口(THEMES + THEME_DEFAULT_ENEMIES)だけ = `LINT_PAINTING_ASPECTS` に触っていない。24x16(3:2)は desert-tomb / misty-manor / sea-wreck で既に在る。fungal-cave の MAP も 24x16・tile64 の見込みなら不要(§6 で `--fit` 実測して 24x16 でなければ足す)。

### 2-2. 依頼者の決定(2026-12-05)+ 設計上の罠 3 つ(起草中に本番コードで見つけた)

起草 1 回目で挙げた「聞くべき点 ①〜⑤」に依頼者が答えた。以下が最終決定(本依頼書は全節これに揃えてある):

- **① 入口の判定** = 推奨どおり。知覚 DC14。**成功で正体と弱点の手がかり + n1 のグリックへ #114 の既存の先制**(`applySurpriseStun`)/ **失敗は罰なし**。→ 罠A で確定。
- **② ローパーの擬態** = **菌糸洞専用の演出を新しく作る**(推奨の「語りだけ」ではない)。⛔ Sce4 の `startsDormant` / `initGuardians` / `tryAwakenGuardian` / 石化フィルタ / 砦のバナー・語りは**一切使わない・触らない**。→ 罠B で中身を確定(`?fungalreveal=0`)。
- **③ マウンド** = 飲み込みは推奨どおり「1 戦闘 1 回・マウンドの手番の行動」(`koboldSnare` の写し)。**雷を受けると回復する仕組み(5e の Lightning Absorption)を新しく作る**。→ 罠C で全数表・受入・言い直しを確定。
- **④ グリックの触手の先の切れ** = 項目1 で本番サイズに置いてから依頼者に聞く(§6)。
- **⑤ 受注帯** = 推奨どおり n0 の MAP から切り出す(追加発注なし。§art)。

#### 罠A【決定 = 採用】— 入口の「知覚で不意打ち」は #114 の向き(party→enemy)で実現する

会議:「知覚 DC14 成功 = 不意打ちを受けない / 失敗 = ローパーが先に触手を伸ばす(#114 の仕組み・新しいダイスは足さない)」。
**実測**(`index.html:30527-30574`):#114(`AMBUSH_ROUND_ON`)は **パーティ → 敵**の不意打ちだけ。`markAmbushOpen`(:30543)は `!(e.def && e.def.isBoss)` で **ボスを対象外**にする。`applySurpriseStun`(:30567)が「先制ラウンドを得る」唯一の付与点。**「敵がパーティを不意打ち(パーティ無防備)」機構は本番に無い**(`roadVigilance` :42156 は逆にパーティ側の備え)。ローパーはボスなのでどちら向きでも無防備にできない。

会議:「知覚 DC14 成功 = 不意打ちを受けない / 失敗 = ローパーが先に触手を伸ばす(#114 の仕組み・新しいダイスは足さない)」。
**→ 採用する実現(ゼロ新ダイス・戦闘ループ非変更・crater-shrine の A2 と同型)**:

- 入口の判定は **crater-shrine の `NODE_EVENT_SPECS` と同じ標準 A2**(知覚 DC14)。候補0=判定なし(無罰)/ 失敗=手がかりを得そびれるだけ(無罰)/ ファンブルも無罰(`damageOnFumble:false`・ローパー戦の前)。
- **成功/クリティカル** = 語りで「濡れて光る鍾乳石の正体 = ローパー」を明かし、**弱点(雷は効かない・冷などの手がかり)**を出す(crater の「成功で弱点」と同型)。さらに、見破ったご褒美として n1 入場時に **#114 の既存 `applySurpriseStun` / `markAmbushOpen` を n1 の非ボスのグリックに当てる**(= 油断した触手蟲に先制・新ダイスゼロ・既存機構の再利用)。
- **失敗/候補0** = 手がかり無し・先制窓も開かない(= 普通の戦闘。ローパーが擬態を解いて触手を伸ばす = §4-STEP2 の 1 戦闘 1 回のボス行動がそのまま出る)。
- ⚠ **ローパー自身は不意打ちされない**(ボス除外・エンジンの規則)。これはどの向きでも同じ = 「失敗でローパーがパーティを不意打ち(= パーティ無防備)」は本番に機構が無く**作らない**(依頼者了承。先制はグリック側だけ)。
- ⚠ 入口判定は n0 で開くが、先制窓は n1 のグリックに当てる = **成功フラグを run スコープの変数 `fungalForewarned`** に持たせ、n1 入場で読む(§4-STEP3 / STEP5)。この変数は罠B の擬態バレの語りの出し分けにも使う(見破っていれば「予期したとおり」の語りへ)。

#### 罠B【決定 = 菌糸洞専用の擬態演出を新設】— `startsDormant`(Sce4 の砦の機構)は使わない

会議:「ローパーは鍾乳石に化けて動かない(`startsDormant` の型を写す・`faction` は写さない)」。
**実測(なぜ startsDormant を使えないか)**(`index.html:29621-29680`):`startsDormant` は `initGuardians()`(全シナリオで無条件に走る・:42209)が **inactive + dormant + 灰色の石化フィルタ**(`guardian-dormant` / `grayscale(0.85)…`)にし、接近 400ms tick `tryAwakenGuardian`(:29662)が **「⚙ 古代王国の守護者、起動!」のバナー + 「床が震え、石の巨人がゆっくりと頭をもたげた…古代王国の術式が…」の DM 語り**(:29638-29642)で一斉覚醒する。これは **Sce4 の砦の守護者専用の演出** = ★#105 の `animatedArmor`/`gargoyle` と同じ罠。依頼者決定②どおり、これは**一切使わず・触らず**、fungal-cave 専用の擬態演出を新設する。

**→ 新設する擬態演出(`?fungalreveal=0` で撤退・乱数列不変・他の敵に触らない)**:

- **擬態の仕込み** = 専用関数 `initFungalReveal()`(セットアップ末尾で `spawnCages` / `initGuardians` / `initCaelum` と**並べて呼ぶが別関数**)。n1 の roper を見つけて **`e.inactive = true`**(⛔ `passiveNpc` は**立てない** = `checkDungeonClear` :23177 の `every(!alive || passiveNpc)` に引っかからない = **倒すまでクリアしない**のは保つ)+ 擬態ビジュアル(アニメを 1 コマ目で止める + 石に寄せる淡い色味)。⛔ Sce4 の `guardian-dormant` クラス / 石化フィルタ値は**使わない** = `setEnemyVfx(idx, "<石筍寄りの淡い色の filter>")` か fungal 専用 CSS クラスで表す。`FUNGAL_REVEAL_ON`(`?fungalreveal=0`)で skip = roper は最初から普通の active な敵(擬態なし)。
- **動かない根拠(実測)**:`moveEnemies`(:22140)・`exploreEnemyTurn`・エンカ検出(:25767)・感知(:22708)・脅威(:28808)はすべて **`if (e.inactive) ... continue/return`** で inactive を飛ばす = roper は**動かず・交戦を起こさず・感知されない**(= 石筍のまま)。mimic / 封印ハイドラ / 檻の獣と同じ既存の作法。
- **正体バレ** = 専用接近 tick `tryRevealRoper()`(400ms・`tryAwakenGuardian` の**形だけ**写し・⛔ 砦の関数は呼ばない)。戦闘外でパーティが reveal 半径(`GUARDIAN_AWAKEN_RADIUS` 相当)に入ったら **1 回だけ**:短いバナー + 語り「鍾乳石が身じろぎし、一つ目が開いた——」(⭐ `fungalForewarned` が真なら「予期したとおり、あの鍾乳石は——ローパーだ」へ差し替え)+ 擬態フィルタ解除 + **`e.inactive = false`**。⛔ `Math.random` を 1 つも引かない(乱数列不変)。`def.ropeDC` を持つ roper だけが対象(他の敵に触らない)。`roperRevealed` で 1 回に縛る。
- **詰み防止**:inactive-only は倒すまでクリアしない(:23177)。reveal 半径を交戦間合い以上にして**戦闘が始まる前に**正体が出るようにし、roper は到達可能な目的地タイル(salamander の (32,13) 相当)へ置く = 取り残しで詰まない。`setInterval(tryRevealRoper, 400)` は crater/既存の tick と同じ寿命。
  - ⚠⚠ **2026-12-07 追補(項目3 の強さ実測で詰みを発見 → 依頼者決定で直した)**:接近 reveal だけでは不十分だった。autoplay のパーティが岩に化けたローパーに近づかず、手下(グリック)を倒したあと reveal 半径に入らないまま部屋が終わらない**詰み**が N=10 中 6 回出た(§12-3(b))。**依頼者決定(2026-12-07)= 部屋のほかの敵が全部倒れたら、ローパーが自分から正体を現して襲ってくる**(接近 reveal はそのまま残す)。実装 = `tryRevealRoper` に第 2 トリガー「同じノードのローパー以外の生きている敵が 0(手下全滅)」を足し、接近/手下全滅の共通本体を `revealRoper(ri, cause)` に括り出した。手下全滅のときだけ語りの頭に一言足す(演出は同じ)。乱数不変・`?fungalreveal=0` 不変・他の行き先/敵に無影響。受入 = (3c-cleared)/(3c-minionblock)・負のコントロール `nocleared`。

#### 罠C【決定 = 飲み込みは 1 戦闘 1 回・雷で回復は新設(単一シームに 1 分岐)】

会議:マウンド = 「2 回続けて当たったら包み込み、1 手番拘束 + 毎手番の打撃」+「雷を受けると回復する体質(Lightning Absorption)」。

**飲み込み(確定 = 他の 4 本と同じ型)**:既存のボスの特別行動 4 本(`koboldSnare` / `inflictWoundsTouch` / `mummyDreadfulGlare` / `hagMistPassage`・`index.html:25164-25600`)は**すべて「1 戦闘に 1 回・ボスの手番の行動」**で、手番ループ(`enemyAttackTurn` の :41091-41141)で `if (def.<flag> && !enemy.__<name>Used)` のゲートの後に 1 行呼ぶだけ。`moundEngulf(idx)` を `koboldSnare`(:25164)から写す(STR セーヴ DC15 → 失敗で拘束 + 打撃)。dispatch は `if (def.engulfDC && !enemy.__engulfUsed)` を :41091 の並びに 1 本。⛔ 「2 連続ヒット発火」は作らない(共有の近接解決に結合する = 型 §3 違反。依頼者③で「1 戦闘 1 回のセーヴ発火」に決定)。

**雷で回復(新設)— ⭐ 単一シームに 1 分岐で入る**:
- ③b **雷 → 敵のダメージは 100% `resolveElementDefense(idx,"lightning",dmg)`(:20462)の 1 関数を通る**(`?enemytraits=0` でゲート・33072 のコメントが「読むのはこの関数だけ」と名指し)。種別の付いていない雷は**無い**(敵→敵の雷も無い。`spawnEnemySpellBolt("cold")` は稲妻の見た目だが属性は cold = 対象外)。= **1 分岐で全部捕まえられる**。雷の出どころ全数(すべて resolveElementDefense を通る):

  | # | 出どころ | 適用点(全部 resolveElementDefense) |
  |---|---|---|
  | 1 | 魔法使い ライトニングボルト(`allyLightningBolt` :34776)+ 巻物 `scroll-lightning-bolt`(同じ skill)+ #71 壁反射(同じ loop) | `index.html:34876` `resolveElementDefense(idx,"lightning",dmg)` |
  | 2 | エルフ ライトニングアロー(`allyLightningArrow` :36954)+ 森の書 `grimoire-lightning-arrow` | `:37015`(本体)/ `:37054`(飛び散り) |
  | 3 | 武器の追加ダメージ `bonusDmgType:"lightning"`(:27300/27353/27380) | `:28001` `resolveElementDefense(targetIdx,bonusType,extra)` |
  | 4 | 武器の余波 `shockwaveType:"lightning"` | `:27965` `resolveElementDefense(i,"lightning",sdmg)` |

- ③a **1 分岐**(`resolveElementDefense` の冒頭に早期 return・それ以外は 1 ビットも変えない):

  ```js
  // ★ fungal-cave: Lightning Absorption (shamblingMound だけ・雷のときだけ)
  if (ENEMY_TRAITS_ON && e && e.def && e.def.lightningAbsorb && element === "lightning") {
    const heal = Math.max(0, Math.min(dmg, (e.maxHp || e.hp) - e.hp));   // 最大 HP を超えない
    return { immune: false, resisted: false, dmg: -heal, lightningAbsorbed: true, heal: heal };
  }
  ```

  呼び口(上の 4 経路)は返り値の `.dmg` を `enemy.hp -= dmg` する(:20655 ほか)= **負の dmg で回復**・`heal` は構築時に headroom 上限なので**最大 HP を超えない**。`e.maxHp` は createEnemy(:15663 `maxHp: def.hp`)が持つ。⛔ `def.lightningAbsorb` を持つのは **shamblingMound だけ**・`element === "lightning"` のときだけ = **それ以外の敵・それ以外の種別は早期 return に入らず従来どおり**。
- `lightningAbsorb` は **ENEMY_TYPES の def フラグ**(依頼者③a「def に」)。⛔ `ENEMY_TRAITS` には置かない(`enemyElementMult` / `verify_enemy_traits` の表を汚さない)。
- ⚠ **表示の小追加**:負の dmg をそのまま `showDmgAt` へ流すと「-N」になる。回復の見せ方(緑の「+N 吸収」等)は呼び口で `.lightningAbsorbed` を見るか `showDmgAt` 側で負を回復表示に畳む = 「1 分岐」の例外的な小追加(§8 で assert)。
- 手がかり:魔法使いのライトニングが逆効果になるので、入口 A2 の success/crit の語りと伝承(lore)で「雷は効かない/かえって力を与える」を出す(§4-STEP2 / STEP5)。
- ③c 受入・③d 言い直し golden は §8 / §7 へ。

### 2-3. 数値の実測(出発点・強さの実測で直す)

| 対象 | 写し元(実測) | → fungal-cave の出発点 |
|---|---|---|
| ローパー(ボス) | salamander `hp:155 ac:15 atk:8 2d6+5 displaySize:140`(crater)・SRD Roper CR5 AC20 HP93 触手 reach50ft・噛み4d8+4 | HP は Lv8 帯(frostGiant 138 / salamander 155)に合わせる。AC は SRD 20 だと長引く懸念(会議)→ 控えめから。噛み 4d8+4。拘束 DC15 |
| シャンブリング・マウンド(中ボス) | SRD Shambling Mound CR5 AC15 HP136 | 中ボスなので HP は実測で決める(ボス 2 体なので n0 で重くしすぎない) |
| グリック(手下) | SRD Grick CR2 AC14 HP27・触手2d6+2→くちばし1d6+2・**魔法でない斬打刺に抵抗**(`physicalResistance`・`index.html:20411-20420` で半減) | `physicalResistance:true`。頭数は n0=3 / n1=2 から(会議:硬すぎ対策で少なめから) |

⭐ **強さは assert しない**(型 §6)。受入とは別に Lv8・4 人・N=10 でクリア率/全滅率/所要/残 HP を記録し §12 へ(数値の判断は依頼者)。推奨 Lv を上げても仲間の帯は動かない(★#107: `qGetTier` の 5〜10 は [5,8])= 効くのは敵そのもの。

### 2-N. changelog の要否

`scripts/hooks/check_changelog.py` の `GAME_LOGIC = ("index.html","tavern.html","audio.js")`。本チケットは **index.html と tavern.html を触る → 必須**(§10)。プレイヤー向けの実在する変化 = 「新しい行き先『地底の菌糸洞』」= 嘘ではない。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `index.html` | §2-1 の index 口すべて(テクスチャ/罠種/絵/ティント/敵 3 体/シナリオ/語り/伝承/振り分け/build 関数/入口 A2/特別行動 2 本 + dispatch 2 行 + 鳴き声 cry 3 本)+ **擬態演出 `initFungalReveal()` / `tryRevealRoper()`(新規関数・`?fungalreveal=0`・罠B)** + **`resolveElementDefense`(:20462)冒頭に lightningAbsorb の 1 分岐 + 回復表示の小追加(罠C)** + changelog 連動 |
| `tavern.html` | scenarios 1 件 + 撤退 `?fungal=0` + `SCENE_ART["fungal-cave"]` |
| `js/df-mapdef.js` | THEMES 1 行 + THEME_DEFAULT_ENEMIES 1 行(LINT は 24x16 なら不要) |
| `tools/make_grid_map.py` | GRIDS 2 行(corridor + lake) |
| `tools/codex1_sprites.json` | 台帳 3 行(roper / grick / shamblingMound) |
| `js/changelog.js` | `add_changelog.py` で 1 行 |
| `assets/` | 焼き MAP 2 枚 + `*_anim.png` 3 体 + 受注帯 + クリア音声 |
| `tools/verify_fungal_cave.js` | 新規(§8・port base 10711) |

⛔ `js/world-map.js` / `world.html` は開かない(点を置かない = crater-shrine と同じ・§2-1 で 0 件を確認)。

---

## 4. 実装手順(dev-loop 4 項目)

| 項目 | 中身 | 終わりの印 |
|---|---|---|
| 1 実測 + 素材 | §2-1 の口を測り直す・**名指し golden の今の色を控える(§8 末)**・MAP 2 枚の焼き付けと MASK・スプライト 3 体の取り込みと検査・台帳 3 行 | 焼き上がり 2 枚・台帳 3 行・実測表 |
| 2 本体 | STEP1〜6 すべて・新しい敵 3・特別行動 2(ローパー引き寄せ・マウンド飲み込み)・**擬態演出(initFungalReveal/tryRevealRoper・?fungalreveal=0)**・**雷吸収(resolveElementDefense 1 分岐 + 回復表示)**・入口判定・染め・語り・クリアナレ/音声・changelog 1 行 | 煙テスト + 予告どおりの赤の一覧 |
| 3 受入 | `tools/verify_fungal_cave.js`(port 10711〜)・強さの実測(N=10・assert しない) | 素 N/N × 3・`--negative` 全変異 OK |
| 4 非退行 + 記録 | §7 の言い直し(敵の全数表 3 本 × 3 型 + 鳴き声・側カウント系)・全数走査(約 13〜16 h)・§12・README の行 | 帰属の緑→赤 0 |

### STEP1 — scenarios(tavern.html)+ テーマ(df-mapdef.js)+ シナリオ本体(index.html)

- `tavern.html` の `scenarios` に 1 件(`crater-shrine` の 4518-4541 を写す):`id:"fungal-cave"` → `place:"地底の菌糸洞"`(または港町近くの地名)→ `side:true` → `title`(place と別語・依頼名)→ `difficulty:"★★★★"` → `recommendedLevel:8` → `reward` → `client`(港町フランの薬師。名前/role/type を決める)→ `dialog`(採集人が戻らない・光苔の薬の材料)→ `enemies:[{グリック},{シャンブリング・マウンド,boss},{ローパー,boss}]` → `locked:true` → `unlockAfter:"orc-fort"`。
- `index.html` の `SCENARIOS["fungal-cave"]`:`title`/`flavor`/`perceptionDC:14`/`trapCount:1`/`trapTypeByNode:{ n0:"sporeBurst", n1:"slimeSlip" }`(語りだけ・新ダイスゼロ)/`hiddenChestCount:2`/`clearXp`/`clearGold`/`clearNarration`(固有の締め)/`spawns`(?graph=0 退避用の顔ぶれ)。
- `SCENARIO_NARRATIONS["fungal-cave"]`(開幕 4 行)。`SCENARIO_TEX` / `ROAD_CHEST_GOLD` / `NODE_EXTRA_SPAWN_KINDS`(n0:["search","loot"] / n1:["search"])/ `ROOM_PAINTINGS_DEF`(n0big/n1big・MASK)/ `SCENARIO_AMBIENT`(§STEP4)。
- `df-mapdef.js`:THEMES に `{ id:"fungal-cave", name }`(⛔ FIELD_THEME_IDS に入れない)+ THEME_DEFAULT_ENEMIES `{ mob:["grick"], boss:"roper" }`。

### STEP2 — 敵 3 体(ENEMY_TYPES)+ 特別行動 2 本 + 伝承 + 鳴き声

- `ENEMY_TYPES` に 3 体(salamander :12515 を物差しに `sheetW/H`・`frameW/H`・`cols`・`displaySize`・`meleeRange`/`hitRange`・`attackDuration`/`attackHitFrame`/`attackCooldown` を写す。寸法は台帳と一致させる):
  - `grick`:手下。`physicalResistance:true`(:20411 で半減)。displaySize は手下サイズ。⛔ `bodyRatioX/Y` は displaySize < 176 なら付けない(既定導出)。
  - `shamblingMound`:中ボス。`isBoss:true`。`engulfDC:15`(飲み込み・§2-2 罠C 決定)。**`lightningAbsorb:true`(雷で回復・def フラグ・§2-2 罠C)**。displaySize は中ボス。
  - `roper`:ボス。`isBoss:true`。`ropeDC:15`(引き寄せ)。⛔ `startsDormant` は**付けない**(§2-2 罠B = 擬態は `initFungalReveal` で別に作る)。
  - ⚠⚠ **シルエットが既存と違うボスは `bodyRatioX/Y`/`bodyOffX/Y` を row2 の alpha bbox から再測定**(★#107 / サハギンの教訓 = 旧値のままだと `driver_wallbox` (2a) が落ちる)。displaySize ≥ 176 なら `N_LARGE`、比率を付けたら `N_RATIO` を wallbox で言い直す(§7)。
- **特別行動 2 本**(`index.html:25164` の `koboldSnare` を写す・それぞれ `window.__<name>Probe` を置く・他の敵に付けない):
  - `roperTendrilPull(idx)`:`pickEnemyTarget` で 1 体 → d20 + DEX + セーヴ vs `def.ropeDC` → 失敗で **1 手番拘束(prone)+ ローパーの隣へ引き寄せ**。リングオブフリーアクションは拘束を防ぐ。写し元 = `sovereignPressEye`(:25097)+ `koboldSnare`。
  - `moundEngulf(idx)`:STR セーヴ vs `def.engulfDC` → 失敗で拘束 + 打撃(§2-2 罠C 決定 = 1 戦闘 1 回のセーヴ発火)。⛔ 「2 連続ヒット発火」は作らない(共有近接に結合する)。
  - dispatch は `enemyAttackTurn` の :41091-41141 の並び(行動選択 `pickBossAction` の **前**)に 2 本足す:`if (def.ropeDC && !enemy.__ropeUsed){ enemy.__ropeUsed=true; await roperTendrilPull(idx); await sleepMs(1100); return; }` と同形の engulf。⭐ `def.ropeDC`/`def.engulfDC` を持つのは roper / mound だけ = 既存の敵の手番と乱数列は 1 ビットも動かない。
  - ⚠ roper / mound とも `isBoss` なので HP50% で既存の汎用激怒(:41065)が走る(salamander も同じ)。許容(新フラグ不要)。気になれば `ragePhaseHpRatio` で調整。⛔ `fearDC` を名乗らない(戦闘開始の全体恐怖が黙って起きる)。
- 伝承:`LORE_SKILL_OF` に 3 体(grick/roper/shamblingMound の技能 = SRD の種別から決める)、`LORE_CR` に 3 体(grick 2・roper 5・shamblingMound 5)。
- 鳴き声:`SPEECH_LINES` の**参照の代入**で `enemy.cry.<型>` を 3 本引く(★#105 = 文言を直書きすると変異アンカーが 2 回ヒット / ★#111 = 鳴き声が無いと `driver_speech_v2` (A1) の列挙に出る)。
- 雷で回復(`lightningAbsorb`)= **`resolveElementDefense`(:20462)の冒頭に 1 分岐**(§2-2 罠C ③a のコード)+ 回復表示の小追加。shamblingMound の def フラグだけが効く。
- 体質(⚠ 置き場所に注意):
  - grick の `physicalResistance` は **ENEMY_TYPES の def フラグ**(gargoyle :12047 / stoneGolem :12071 と同じ・:20411 で半減)= ⛔ `ENEMY_TRAITS` には書かない。
  - mound の `lightningAbsorb` も **def フラグ**(§2-2 罠C)= ⛔ `ENEMY_TRAITS` には書かない。
  - ⇒ 3 体とも `ENEMY_TRAITS`(元素 resist/immune/sleepImmune の表)に**新しいキーを足さない**(grick/roper は元素耐性なし・mound の雷は def フラグの吸収で表現)= `verify_enemy_traits` の「体質表のキー数」は増えない見込み(§7 で実測確認)。
  - roper/mound/grick の「弱点」は**伝承 LORE と A2 の語り**で出す(salamander と同じ方針)。⭐ 雷吸収は `ENEMY_TRAITS` に無い = 標準の弱点開示に乗らないので、A2 success/crit の語り(STEP5)と mound の flavor / 専用 lore 行で「雷は効かない・かえって力を与える」を明示する。

### STEP3 — buildFungalCaveRun(index.html)

- `buildScenarioRun` の振り分けに `if (scenId==="fungal-cave") return buildFungalCaveRun();`(:45041 の隣。⚠ 縦揃えし直さない)。
- `buildFungalCaveRun()`(`buildCraterShrineRun` :46719 を写す):2 ノード・`p6Node` 直呼び。n0 = 光る菌糸の回廊(グリック 3 + マウンド)。n1 = 鍾乳洞の地底湖(グリック 1([34,14]) + ローパー・boss。⭐ 強さの直しで 2→1・§12-3)。⚠ 入場に最も近い群れも全員 melee(入場即交戦しない = A2 が先に開く)。⚠ 敵タイルは MASK で全部 `.`。出口 hint は `always:true`(n1 が boss ノードで知覚ゲートに負けて汎用文に落ちるのを避ける = crater/misty/sea-wreck と同型)。
- 罠A の先制:n1 入場で `fungalForewarned` が真なら `applySurpriseStun(<n1 のグリックの idx>)`(§2-2 罠A)。
- **擬態演出の配線(§2-2 罠B)**:セットアップ末尾(`spawnCages` / `initGuardians` / `initCaelum` を呼ぶ並び・:42209 付近)に `initFungalReveal()` を**別関数として**足す(roper を `inactive:true` + 擬態ビジュアル・`FUNGAL_REVEAL_ON` でゲート)。接近 tick は `setInterval(tryRevealRoper, 400)`(`tryAwakenGuardian` の :29680 と同じ寿命・⛔ 砦の関数は呼ばない)。reveal 時に `fungalForewarned` で語りを出し分ける。⛔ `initGuardians` / `tryAwakenGuardian` 本体は 1 バイトも触らない。

### STEP4 — 染め(SCENARIO_AMBIENT)

- `SCENARIO_AMBIENT["fungal-cave"]`:青緑/紫の生物発光。crater の `{ rgb, alpha, pulse }` を写し、色を青緑へ(紫は 2 色目を出すなら実装の余地・まずは 1 色)。明滅は**遅く浅く**(iOS の発熱/酔い対策・ノエル指摘)。alpha の上限 **0.30**(これ以上は床を潰す)。塗るのは `exploredTiles` だけ(3 状態フォグの暗黒契約は 1 画素も変えない)。`pulse` は crater の 0.14 より控えめ(遅い明滅)。

### STEP5 — 入口 A2(NODE_EVENT_SPECS)

- `NODE_EVENT_SPECS["fungal-cave"]`(crater の :44869 を写す):`check:"perception"`・`dc:14`・`classes`(知覚が得意な職)・`prompt`(濡れていないのに光って揺れる鍾乳石)・`success`/`crit`(正体=ローパー + 弱点の手がかり)・`fail`(気づかない)・`proceed`(そのまま進む・無罰)。`damageOnFumble` は **false(決定・ローパー戦前)**。
- ⭐ success/crit の語りに **「マウンドは雷を吸って力を増す(雷は撃つな)」の手がかり**を必ず入れる(§2-2 罠C = 雷吸収は `ENEMY_TRAITS` に無く標準の弱点開示に乗らないため、ここと mound の flavor / 専用 lore 行が唯一の告知口)。ローパーの弱点(例: 冷)の手がかりも併記。
- 成功で `fungalForewarned = true`(run スコープ)→ STEP3 の n1 入場で #114 の先制窓(§2-2 罠A)+ 擬態バレ語りの出し分け(§2-2 罠B)。

### STEP6 — クリアナレ + 音声 + changelog

- `clearNarration`(SCENARIOS 内の固有文字列・crater :13404 と同型)。
- VOICEVOX 朗読音声 `nar_clear_fungal-cave.mp3`(青山龍星しっとり・crater の `nar_clear_crater-shrine.mp3` と同じ作り方)。⚠ **クリア音声の読み込みが scenario id で自動**(`nar_clear_<id>.mp3` を引く)なら index.html だけで足りる = `audio.js` は触らない。**実装窓はここを実読で確認**(id キー自動なら ⛔ audio.js 非変更 = changelog の対象も index/tavern だけ)。
- changelog(§10)。

---

## 5. 撤退スイッチ

- **`?fungal=0`** — `tavern.html` が自分のページで読み、`scenarios` から `fungal-cave` を splice(crater の `?crater=0` :4660-4669 と同型)。⚠ ワールドマップに点を置かない = `world.html` / `world-map.js` は読まない・retire 無し。ページ遷移はまたがない(sessionStorage へ写さない)。`index.html` は判定しない(卓に出なければ入れない)。
- **`?fungalreveal=0`**(擬態演出・§2-2 罠B)— `index.html` 内で `FUNGAL_REVEAL_ON` を折り、`initFungalReveal()` を skip = roper は最初から active な普通の敵(擬態ビジュアル・接近バレ無し)。⚠ 判定はこの 1 箇所・ページ内完結(sessionStorage へ写さない)。⛔ ⚠ 酒場からの遷移をまたぐ必要がある場合は #113/#114 と同じく sessionStorage へ写す作法にする(実装窓が遷移経路を実読して決める。index 直起動のドライバで効けば十分なら不要)。
- **雷吸収(§2-2 罠C)の撤退** — 新しいスイッチは足さない。`resolveElementDefense` の分岐は `ENEMY_TRAITS_ON` を見るので **`?enemytraits=0` で従来どおり(雷は普通に減る)**に戻る(体質の表ごと無効になる既存の撤退に相乗り)。

---

## 6. 地図 — 発注 → 格子の検算 → 焼き付け → MASK(型 §2)

- **取り込み元(2026-12-05 Codex 納品済み)**:
  - MAP:`C:\Users\PC_User\Desktop\codex1\assets\maps\fungal-cave-corridor-v1(-nogrid).png` / `fungal-cave-lake-v1(-nogrid).png`。
  - スプライト(⭐ **v3** = ローパー/グリックは直しを 2 回出した版):
    `codex1\assets\roper\roper-walk-attack-right-6-aligned-v3\` /
    `codex1\assets\grick\grick-walk-attack-right-6-aligned-v3\` /
    `codex1\assets\shamblingMound\shamblingMound-walk-attack-right-6-aligned\`。
- **焼き**:`make_grid_map.py` の `GRIDS` に 2 行(crater の corridor/sanctum :702-721 を写す)。`out = room_fungal-cave_n0_map` / `room_fungal-cave_n1_map`。本命と `-nogrid` の差分で線を直接測り、(0,0)/64.000/24x16(納品が 24x16 の見込み・`--fit` で実測して差し替える)。`--check` で drift ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%(⛔ 緩めない)。
- **MASK**(5 規則):外周 1 マスは `.`・平置きは塞がない・通れない物(地底湖の水面・鍾乳石の林)は `#`・入口の行は端から端まで開ける・孤立 0。敵タイルは全部 `.`。4 近傍 BFS で入場から連結を確認。焼き上がりに MASK を赤で重ねて目視。
- **台帳**(`tools/codex1_sprites.json`):3 行(salamander :201 の形を写す)。例 roper = `{ "key":"roper", "out":"assets/roper_anim.png", "format":"enemy", "cell":96, "cols":6, "char_ratio":<実測>, "scale_from":"walk", "center":"feet-fit", "attack_scale":"auto", "walk_dir":"roper/roper-walk-attack-right-6-aligned-v3/*walk*frame-*.png", "attack_dir":"roper/roper-walk-attack-right-6-aligned-v3/*attack*frame-*.png" }`(grick / shamblingMound も同形・dir は v3)。→ `py tools/pack_codex1_sprites.py --all --only <key>`。必ず `check_sprite_doubling.py` / `check_alpha_bg_residue.py`。

### ⚠ 項目1 の目視(グリックの触手の先の切れ)— 依頼者に聞くべき点④

- 会議の「絵の納品」: **グリックの attack 2・5 コマ目に触手の先の切れが残る**。依頼者の決定 = 項目1 で**ゲームの床に置いて実際の大きさで見て、目立つなら直しを出す**。⇒ 焼き MAP の上(n0 の床)にグリックを置いた本番サイズのスクショを依頼者へ出し、目立つか聞く(`check_sprite_doubling.py` / `check_alpha_bg_residue.py` は通ったうえで、見た目の判断は依頼者)。

---

## 7. 言い直しが要る既存 golden(件数・ハッシュ系)

⛔ 期待値を緩めない。測定点を新しい正しい値へ移し、前の値は撤退の世界へ当て直す。

**敵の型を 3 つ足すので、閉じた全数表で縛る本(★#111)を言い直す**:

- `verify_enemy_traits` (0b)(0c) — ⚠ **本チケットは `ENEMY_TRAITS`(元素 resist/immune/sleepImmune の表)にキーを足さない**見込み(grick の physicalResistance・mound の lightningAbsorb はどちらも **def フラグ**で表の外)。だから「体質表のキー数」は増えない可能性が高い。ただし本ドライバは `resolveElementDefense` を回す(§2-2 罠C で分岐を足した関数)+ ENEMY_TYPES 総数を数える節があり得る ⇒ **項目2 の後に `post1205.tsv` と突き合わせて実測**(雷吸収の分岐は `def.lightningAbsorb` を持つ既存敵が 0 なので既存ケースでは不活性 = 非退行の見込みだが、要確認)。
- `verify_lore_check` (0b)(0c)(0d)(1h) — `DRV_SKILL` / `DRV_SLUG` / `N_*`。3 体とも SRD に元があり LORE_CR 持ち(grick 2 / roper 5 / shamblingMound 5)。
- `driver_wallbox` (1a 装置 `N_RATIO`)+ displaySize ≥ 176 の大型なら (2a)(2b) の `N_LARGE`。⚠ ボス 2 体(roper / mound)の `bodyRatioX/Y` を再測定してから数える(★#107 / サハギン)。
- `verify_frost_hold` (3h) `NONBOSS_BREATH` — **触らない**(roper/mound/grick に息は無い)。
- `driver_speech_v2` (A1) — 3 体に `enemy.cry.<型>` を足せば列挙に出ない(足さないと赤)。⚠ (A1) は #111 時点から**着手前に赤**(非帰属)。

**③d 雷吸収(`resolveElementDefense` の挙動に触る)で言い直す可能性のある本**:

- `verify_enemy_traits` — 上記(`resolveElementDefense` を直接回す本)。雷を `def.lightningAbsorb` 持ち(= 新設の shamblingMound のみ)へ当てる節は本ドライバには無い見込み(既存敵に lightningAbsorb が無い)= 非退行の見込み。要実測。
- `verify_bolt_aim`(#68)/ `verify_bolt_bounce`(#71)— ライトニングボルトの幾何と命中を握る。既存の対象敵に `lightningAbsorb` は無い = 分岐に入らない = **非退行の見込み**。⚠ ただし「雷の choke を 1 本触った」ので、項目4 で `post1205.tsv` と必ず突き合わせる(緑→赤 0 を確認)。
- `verify_lore_check` — 雷の弱点表示を見る節があれば、3 体の弱点(雷吸収)が `ENEMY_TRAITS` に無い前提で非退行(標準の弱点開示に雷吸収は出ない = 語りで出す設計)。
- ⭐ **雷吸収は choke 1 本の分岐**なので影響面は狭い(既存敵は全員 `def.lightningAbsorb` 無しで分岐に入らない)。それでも「共有関数を触った」= 項目4 の全数走査で雷・ボルト・ダメージ種別に関わる本を**名指しの母集団へ追加**して帰属を確認する。
- 擬態演出(罠B)は **inactive ベースの新規関数**(既存の `initGuardians` 等を触らない)= 既存 golden を言い直す見込みは無い(新規受入 §8 で縛る)。

**側(side)/ 件数系**(crater-shrine と同じ「点は置かないが側は増える」):

- `verify_quest_draw` / `verify_tavern_map`(side 件数・scenLen)/ `verify_quest_visibility`(side 件数)/ `verify_party_four` (0a)(scenarios 件数)。
- `verify_counterspell` (4c) / `verify_run_chronicle` (0c) — 「HP を引く点」の総数(特別行動 2 本で `hp -=` が増える。点が手番の内か外かを確かめてから)。
- ⚠ **ワールドマップの点/札/SITES を握る golden(`verify_world_map` / `verify_world_steps` / `verify_world_heromark` / `verify_quest_walk` の NODES/SITES/sha1)は、点を置かないので触らない見込み**(crater-shrine と同じ)。

- ⭐⭐⭐ **名指し golden の「今の色」は、ブラウザで流さず**、全数走査が終わってから `C:\Users\PC_User\.claude\dev-loop\sweep1205\run_post1205\post1205.tsv`(`00614bf` で全部を流したもの・走査が終わってから読める)から写す。走査中は port がぶつかるので `verify_*` を自分で流さない。
- 名指しの母集団 = `grep -l -E "crater-shrine|fungal-cave|SITES|boardFacts|nextLocked|lightning|resolveElementDefense|ElementDefense|boltaim|boltrays" tools/verify_*.js tools/driver_*.js` + `verify_lore_check` + `driver_graph_p6`。全数は項目4 の走査で拾う(雷の choke を触ったので lightning / bolt 系を必ず含める)。
- ⚠ HP を引く点・`ENEMY_TYPES` の数・体質表のキー数は、**強さの見直し(項目3)の後の本番で数え直す**(項目2 の予告値を写経しない・★#107)。

---

## 8. 受入条件 — `tools/verify_fungal_cave.js`(新規・port base 10711)

`tools/verify_crater_shrine.js`(port 10706〜10710)または `verify_kobold_warren.js` を写す。配信は内蔵 http サーバ・本番は起動時 1 回読んで凍結・変異はメモリ上で差し替え(⛔ 本番は 1 バイトも触らない)。port = 素 10711・変異 10712〜。⛔ 8765 は使わない。全数走査は直列。

### §0 装置(母集団ガード)

- **(0a)** 検証シーム(`__ropeProbe` / `__engulfProbe`)が 1 回以上捉えている(空振りで永久緑を防ぐ)。
- **(0b)** 2 ノードが組み上がり敵が 0 体でない・pageerror 0。
- **(0c)** 伝承/体質の表は本番の実体から引く(写経でない)。

### §1〜§4 本体(2 経路で突き合わせる)

- **(1)** 登録の整合:tavern の `scenarios` と同ページ・`?graph=0` 退避の顔ぶれ・本筋に入らない・開始直後の卓・本筋 6 本クリアで本筋 null・`findWalkPath` が通る。
- **(2)** 地図:`make_grid_map.py --check`・本番の `aStar`・罠の数と種類・霧。
- **(3)** 特別行動:`__ropeProbe` / `__engulfProbe` を 1 戦闘 1 回・セーヴ成否・装備(リングオブフリーアクション)の例外・**他の敵には出ない**(`def.ropeDC`/`def.engulfDC` を持つのは roper/mound だけ)。
- **(3b)** 入口 A2(知覚 DC14)+ 成功で n1 のグリックに #114 の先制窓が開く / 失敗で開かない(§2-2 罠A)。⚠ **ローパー(ボス)は無防備にならない**ことも当てる。
- **(3c)** 擬態演出(§2-2 罠B):n1 入場直後 roper は **`inactive:true`**(動かない・感知されない)かつ **clear を block している**(= `checkDungeonClear` が通らない)。パーティが reveal 半径に入ると **1 回だけ**バレ語りが出て `inactive:false` になり、戦える。`fungalForewarned` の真偽で語りが出し分かる。⛔ `window.__guardiansAwakened` など Sce4 の状態は**動かない**(砦機構を使っていない証拠)。`?fungalreveal=0` では roper が最初から active(擬態なし)。
- **(3d)** 雷吸収(§2-2 罠C・③c):shamblingMound に雷(allyLightningBolt 等)を当てると **HP が増える**かつ **`maxHp` を超えない**。同じ雷を**他の敵**(例 grick)に当てると**従来どおり減る**。**雷以外**(炎・物理)を mound に当てると**従来どおり減る**。`?enemytraits=0` で mound も雷で減る(撤退)。
- **(4)** 語り(開幕 4 行 = `#dmBody` を MutationObserver で拾う・★#105)・撤退 `?fungal=0`・クリアナレ。
- **(6)** 恒等:既存シナリオの罠の座標・種類・乱数の呼び出し回数・次の乱数が着手前 commit と同じ(`git show <rev>:index.html` を `?__base=1` で配る)。

### ⛔ 測らないこと

- 強さ(クリア率・HP)は assert しない(数値は依頼者判断・§12)。

### 負のコントロール(`--negative` で内蔵・赤くならなければ exit 1)

| 変異 | 注入する欠陥 | 赤くなるべき節 |
|---|---|---|
| `startsdormant` | roper に Sce4 の `startsDormant` を足す(罠B で禁じた機構 = 砦バナー混入 / 砦語りが出る) | (3c) |
| `revealstays` | `tryRevealRoper` を無効化(roper が永久に inactive = 倒せず詰む) | (3c) |
| `revealguardian` | 擬態を `initGuardians`/`guardian-dormant`/砦バナーで作る(罠B の誤実装) | (3c) |
| `ropeall` | `ropeDC` を全敵に付ける(他の敵でも引き寄せが出る) | (3) |
| `engulfall` | `engulfDC` を全敵に | (3) |
| `noforewarn` | A2 成功でも先制窓を開かない | (3b) |
| `bossambush` | `markAmbushOpen` のボス除外を外す(ローパーが無防備になる) | (3b) |
| `absorbnone` | 雷吸収の分岐を外す(mound が雷で**減る**) | (3d) |
| `absorball` | `def.lightningAbsorb` の判定を外し全敵が雷で回復(grick も回復) | (3d) |
| `absorbovermax` | heal の `maxHp` 上限クランプを外す(mound が最大 HP を超える) | (3d) |
| `absorbfire` | 吸収の `element === "lightning"` を外す(mound が炎でも回復) | (3d) |
| `nokinds` | `NODE_EXTRA_SPAWN_KINDS` を落とす(罠/宝箱が黙って 0) | (2) |
| `nocry` | 3 体の `enemy.cry` を外す | (0a)/(speech) |
| `rngleak` | 特別行動・擬態 tick で `Math.random` を 1 つ足す(恒等が割れる) | (6) |
| 罠E | 自分のアンカーが他の `tools/*.js` に出ない自己検査 | 装置 |

⭐ **§2-2 の罠を再現する変異**(`startsdormant` / `revealguardian` / `bossambush` / `noforewarn` / `absorbnone` / `absorball` / `absorbovermax`)を必ず入れる。担当は机上で書かず `--mutate` で 1 本ずつ実走して決める(走査が終わってから)。⚠ 変異が 12 本を超えると 1 腕の所要が延びる → 項目3 で `--negative` の実測 × 1.3 が走行器の 1 腕上限(★#107 = 10800 秒)に収まるか確かめる。

### 既存 golden の非退行

- §7 の本を走らせて、`post1205.tsv` の色と照合(項目4)。緑→赤 0。

---

## 9. 実機/実感の確認(ここが本当の受入)

- Lv8 で卓に並ぶか(推奨 Lv8・4 人の表示)。
- 青緑/紫の明滅で iPhone に発熱・カクつきが出ないか。
- ローパーの引き寄せ・マウンドの飲み込みが小さい画面で分かるか(吹き出しの回数)。
- 入口の正体バレの文が読めるか・一言で伏線(鍾乳石の違和感)が伝わるか。
- **グリックの触手の先の切れ**(§6 の依頼者判断④)。
- ⚠ ローカルは http 起動が必須(file:// は音が出ない)。

---

## 10. changelog(⚠ index.html / tavern.html を触るので必須)

```
py tools/add_changelog.py "<b>新しい行き先「地底の菌糸洞」</b> — 発光キノコの地底洞。鍾乳石に化けたローパーと菌糸のマウンドが待つ(港町フランの薬師の依頼・推奨 Lv8)。"
```

---

## art — 必要な絵(すべて Codex・2026-12-05 納品済み)+ 受注帯

- MAP 2 枚・ローパー・シャンブリング・マウンド・グリック = **納品済み**(§6 の取り込み元。依頼文 = `codex1/requests/2026-12-05_fungal-cave-maps.md` / `_roper-boss.md` / `_shambling-mound.md` / `_grick.md`・会議で承認・12/05 投下済み)。
- **受注帯(酒場の依頼の帯)【決定⑤ = n0 MAP から切り出し・追加発注なし】**:
  - crater-shrine / misty-manor / desert-tomb と同じく、**納品済みの n0 MAP(fungal-cave-corridor)から受け取り側で `assets/scene_fungal-cave.png` を切り出す**(真俯瞰の洞内を帯に焼く)+ `tavern.html` の `SCENE_ART["fungal-cave"]=true`(crater は :7887)。MAP 自体が Codex 発注物なので CLAUDE.md の「画像は全部 Codex」に反しない。⛔ 専用帯の追加発注はしない(依頼者⑤)。

---

## 11. やらないこと

- ⛔ ワールドマップに点/札を置く(crater-shrine と同じ = 酒場の依頼だけ・`world-map.js`/`world.html` 非変更)。
- ⛔ 飲み込みを「2 連続ヒット発火」で作る(共有の近接解決に結合する・§2-2 罠C 決定 = 1 戦闘 1 回のセーヴ発火)。
- ⛔ 雷で回復を `resolveElementDefense` の **1 分岐の外**で作る(他の種別・他の敵・他の適用点を触らない。choke 1 本だけ・§2-2 罠C ③a)。
- ⛔ ローパーの擬態に Sce4 の `startsDormant` / `initGuardians` / `tryAwakenGuardian` / 石化フィルタ / 砦バナー・語りを使う/触る(§2-2 罠B 決定 = 専用の `initFungalReveal`/`tryRevealRoper` を新設)。
- ⛔ 「敵がパーティを不意打ち(パーティ無防備)」の新機構(§2-2 罠A。本番に機構が無く依頼者了承で作らない)。
- ⛔ 既に出荷済みの素材の作り直し・隣接の別シナリオ。
- ⛔ **番号を振る**:README の #120 以降は番号を振らない運用(desert-tomb / misty-manor / sea-wreck / crater-shrine の 4 か所は README に行も番号も無い)。本チケットは番号なしで README に 1 行足す(用意してある行は下記)。
- ⛔ **`実装依頼書/README.md` の行追加は済ませてある**(本起草と同時・番号なし・ステータス「起草・承認待ち」)。別窓の実装着地を待つ事情は無い(全数走査は read-only の検証ツールで、README を読まない)。用意した行:

  | — | [2026-12-05_fungal-cave.md](2026-12-05_fungal-cave.md) | **起草・承認待ち** | 0% | 地底の菌糸洞(発光キノコの洞・本筋外・2 ノード・Lv8・点を置かない)。敵 3 新型 roper/shamblingMound/grick・特別行動 2(引き寄せ・飲み込み=koboldSnare 写し)・入口 知覚 DC14(成功で正体+弱点+グリック先制)。②ローパー擬態=菌糸洞専用演出を新設(inactive+専用 tick・`?fungalreveal=0`・Sce4 機構は不使用)。③マウンド=雷で回復を新設(`resolveElementDefense` の 1 分岐・雷の出どころ 4 経路は全部この choke を通ると実測)。絵は 12/05 納品済み(roper/grick は v3)。受入 verify_fungal_cave port 10711。着手は全数走査が緑になってから |

---

## 12. 実装結果

### 12-1 項目1(素材の取り込み)の結果(2026-12-05 計画窓で実施)

⚠ **index.html / tavern.html / js/ / audio.js は 1 バイトも触っていない**(項目1 の範囲 = `tools/make_grid_map.py` / `tools/codex1_sprites.json` / `assets/` のみ)。**項目2 以降は全数走査が緑で終わってから**。

#### (a) MAP 2 枚 — 焼き + 格子の検算

- 取り込み元(codex1 納品・2026-12-05)を `assets/maps/` へコピー(crater-shrine / sea-wreck と同じく source PNG も追跡):`fungal-cave-corridor-v1(-nogrid).png` / `fungal-cave-lake-v1(-nogrid).png`(各 1536x1024)。
- `tools/make_grid_map.py` の `GRIDS` に 2 行追加 → **焼き上がり**:`assets/room_fungal-cave_n0_map.jpg`(0.34 MB)/ `assets/room_fungal-cave_n1_map.jpg`(0.31 MB)。
- **格子の検算(両マップとも 3 指標オール OK)**:

  | マップ | cells | tile | 倍率 | 縦 周期/ドリフト/位相/score | 横 周期/ドリフト/位相/score |
  |---|---|---|---|---|---|
  | n0 corridor | 24x16 | 64 | x1.0000(歪み 0.00%) | 64.000 / **0.00** / 0.75 / **100.0%** | 64.000 / **0.00** / 0.75 / **100.0%** |
  | n1 lake | 24x16 | 64 | x1.0000(歪み 0.00%) | 64.000 / **0.00** / 0.75 / **100.0%** | 64.000 / **0.00** / 0.75 / **100.0%** |

  (許容 = ドリフト ≤ 4.0 / 位相 ≤ 2.0 / score ≥ 70%。1536x1024 を等倍で 24x16@64 に恒等焼き。)
- ⚠⚠⚠ **`--fit-around 64` の一次解は phase 63.50 / period 64.030 / cells 22x15 の偽解**(端の線 x=0/y=0 を line_response の edge パディングが捨てた・★#104/#105 と同じ既知パターン)。素材は 1536x1024 = 24x16 ちょうど @ 64px なので真値は **phase 0 / period 64.000 / 24x16**。これを貼って `--name` で焼いたら検算 100% = 真値で確定。⛔ 22x15 は貼らない(西の入口の列が切れる)。
- ⚠ **今回の納品は codex がグリッドを「絵に描き込んでいる」**(1px code overlay ではない)。本命と `-nogrid` の差分は render 全体に散り(corridor diffpx 15579・全 x%64/y%64 に分布)、crater/sea のような「差分が全部 64k の上(位相外 0)」の clean diff **ではない**。だから位相/周期の確証は差分ではなく **`--check` の 3 指標 100%** で取った(結果は同じ = phase 0 / period 64)。

#### (b) MASK 草案(⛔ ROOM_PAINTINGS_DEF にはまだ入れない = 項目2)

⭐ 認証用の格子オーバーレイ画像を出した(§(d) `grid_n0_24x16.png` / `grid_n1_24x16.png`・24x16 の黄色格子 + 列/行番号 + row 7 を緑枠)。これを見て項目2 で tile 単位の MASK 文字列を書く。以下は LOCAL 座標(col 0-23 / row 0-15)の**領域案**:

- **共通規則**:外周 1 マス(col 0/23・row 0/15)は `.`(sealRing が塞ぐ)。平置きの発光キノコは塞がない見込みだが、大きな傘・石筍・水面・岩壁は `#`。入口の行(row 7)は端から端まで開ける。孤立 0。
- **n0「光る菌糸の回廊」**:
  - 塞ぐ(`#`)= 上の帯のキノコ/根(row 1 の col 2-4・7-8・11-13・16-18・20-21)/ 下の帯のキノコ(col 1-2 の row 11-13・col 8-9 の row 10-11・col 12-13 の row 12-13・col 20-22 の row 11-13)。
  - 開き(床)= 中央 rows 3-9 の広い暗い床(= 敵 2 群とマウンドの空き床)。
  - **row 7 = 全マス床で確認済**(col 1-23 まで遮るものなし・緑枠で目視)。西の入口 (2,7) も床。
- **n1「鍾乳洞の地底湖」**:
  - 塞ぐ(`#`)= **上部の地底湖(水面)= col 1-14 × row 0-4**(歩けない)+ 岸のキノコ / 上辺右の石筍(col 16-18 の row 1-2・col 21-22 の row 1)/ 下半分 rows 9-15 の石筍クラスタ(col 1-2・4-6・8-11・13-15・17-19・21-23 の各所)+ 散在キノコ。
  - 開き(床)= **中央 rows 6-8 の横断路(full width)** + 上辺右の床(col 15-23 の row 2-5)+ 下半分の床ポケット(石筍の間)。
  - **row 7 = 全マス床で確認済**(col 1-23・緑枠で目視)。
  - **ボス(ローパー)の空き床** = 下半分〜中央の床ポケット(例 local (16,10) 付近・石筍に囲まれて「鍾乳石に化ける」のに合う)= `.`。手下グリック 1([34,14]・強さの直しで 2→1・§12-3)はその近くの床ポケット。⚠ 正確な slot 座標 + MASK 文字列は項目2 の buildFungalCaveRun で確定(敵タイルは全部 `.`)。

#### (c) スプライト 3 体 — 取り込み + 検査

- `tools/codex1_sprites.json` に 3 行追加 → `pack_codex1_sprites.py --all --only roper shamblingMound grick`(source root = `C:\Users\PC_User\Desktop\codex1\assets`)で `assets/{roper,shamblingMound,grick}_anim.png` を生成。**3 体とも 576x480・96px セル・6 列・5 行**。

  | key | 取り込み元(dir / ファイル名) | char_ratio | 分身(doubling) | 背景残り(residue) |
  |---|---|---|---|---|
  | roper | `roper/…-v3/` `*-walk-right-*-safe-frame-*` / `*-attack-right-*` | **0.78**(初回 0.88 は幅広の触手攻撃が左右 6px はみ出す CLIP WARNING → 0.78 へ下げて fit OK) | **candidate-sheets=none**(row3 attack の wide-pose WARN は触手を伸ばした単一の体 = 正常) | 0 |
  | shamblingMound | `shamblingMound/…-aligned/`(v1) | 0.80 | **✅ clean** | 0 |
  | grick | `grick/…-v3/` `*-walk-right-6-v2-safe-frame-*` / `*-attack-…` | 0.70 | **❓ 要目視**(row2 col2 に細い 2nd=10px の塊 = 触手・「細い 2nd(尾/触手)は正常」) | 0 |

  `check_alpha_bg_residue.py` = **18 シート検査で背景残りの疑い 0 件**(閾値 0.980)= 3 体とも透過に背景の焼き込み無し。
- ⚠ char_ratio 3 値は**項目1 の暫定値**(最終は項目2 で displaySize と合わせて再調整)。displaySize 見込み = grick は ruinSpider(86)・roper/mound は項目2(§8 の wallbox で bodyRatio 再測定)。

#### (d) 見本画像(⛔ リポジトリに入れない = logs のみ)

置き場所:`C:\Users\PC_User\AppData\Local\df-duet\logs\20261205-171607\`

- **`grick_tips_ingame.png`** — n0 の床の上に grick の attack 6 コマを **displaySize 86**(= ruinSpider 見込み)で並べ、F1〜F6 の番号 + **F2・F5 を赤枠**(依頼者判断④ の触手の先の切れ)。⭐ 所見:86px では grick は小さく、触手の先の切れは目立ちにくい(最終判断は依頼者)。
- **`fungal_sprites_ingame.png`** — n0 の床に roper(150*)/ shamblingMound(130*)/ grick(86)の walk 1 コマ(* = displaySize 暫定)。
- **`grid_n0_24x16.png` / `grid_n1_24x16.png`** — 焼き MAP に 24x16 の格子 + 列/行番号 + row 7 緑枠(項目2 の MASK authoring 用)。

#### (e) 名指し golden の色

⏸ **今はやらない**。全数走査が終わってから `C:\Users\PC_User\.claude\dev-loop\sweep1205\run_post1205\post1205.tsv`(`00614bf` で全部流したもの)から写す(§7)。走査中に `verify_*` を自分で流すと port がぶつかって偽の赤が出るため。

---

### 12-2 項目2(本体)の結果(2026-12-07・ブリッジ branch `duet/20261207-184625`)

#### (a) コミット(意味ごとに分割)

| hash | 件名 | 内容 |
|---|---|---|
| `e2f7310` | 菌糸洞 項目2 STEP1 — テーマ定義 (df-mapdef.js) | THEMES 1 行 + THEME_DEFAULT_ENEMIES 1 行(`{mob:[grick],boss:roper}`)。屋外テーマには入れない。 |
| `3cf5618` | 菌糸洞 項目2 STEP1〜6 本体 (index.html / tavern.html) | STEP1〜6 の本体を 1 コミットへ(下記理由)。SCENARIOS/NARRATIONS/TEX/ROAD_CHEST/NODE_EXTRA_SPAWN/ROOM_PAINTINGS/AMBIENT・敵 3 体・特別行動 2(`fungalGrabAction`→`roperTendrilPull`/`moundEngulf`)・雷吸収(`resolveElementDefense` 1 分岐 + `showDmgAt` 負値=緑「+N 吸収」)・擬態演出(`initFungalReveal`/`tryRevealRoper`・`?fungalreveal=0`)・罠A 先制(`tryFungalForewarnSurprise`)・入口 A2(知覚 DC14 無罰)・clearNarration・受注帯 `scene_fungal-cave.png`・SCENE_ART・`?fungal=0`・changelog 1 行。 |
| `3446528` | 菌糸洞 項目2 — 着地スモーク smoke_fungal_cave.js | crater スモークの写し。素の実行 **21/21 PASS**。 |
| `28d02db` | 菌糸洞 項目2 STEP6 — クリア締め音声 mp3 + 締めナレ検証を言い直し | VOICEVOX ENGINE 0.25.2・青山龍星しっとり(speaker84)で `nar_clear_fungal-cave.mp3`(26.251s)生成 → manifest + script.json ミラー。index は id キー自動(`nar_clear_<sid>`)= audio.js 不変 = changelog 対象外。検証言い直し 3 本(下記)。 |

⭐ **コミット分割の判断**:changelog フックが「index/tavern を触る各コミットに changelog 更新必須」で、STEP1〜6 はほぼ全部 index.html を触るため STEP 毎に割ると changelog を 5 回捏造する羽目になる。crater-shrine の先例(`f2bc493` が本体 1 コミット)に倣い本体を 1 コミットへ束ね、df-mapdef(非ゲームロジック)・スモーク・音声は別コミットへ分けた。

#### (b) 測り直しの結果(着手前・§2 の主張の再測定)

- **§2-1 の口の行番号はすべて現行コードと一致・ずれ無し**(index.html は項目1 以降 別窓に触られておらず、ROAD_CHEST_GOLD 3986 / SCENARIO_TEX 4371 / NODE_EXTRA_SPAWN 5036 / ROOM_PAINTINGS 7447 / AMBIENT 9330 / salamander 12515 / SCENARIOS 13395 / NARRATIONS 17986 / LORE 33184・33223 / resolveElementDefense 20462 / koboldSnare 25164 / dispatch 41091 付近 / 設定呼出 42209 / A2 44869 / 分岐 45041 / buildCraterShrineRun 46719)。
- §4-STEP6 の確認:クリア音声の読込は **id キー自動**(`"nar_clear_" + sid`・index.html:17916)= `audio.js` は不要(⛔触らない)を実読で確定。

#### (c) 予告(§7)より良かった点(言い直しが不要だった)

- **driver_wallbox 28/28 PASS(言い直し不要)**:3 体とも displaySize < 176(grick 86 / mound 150 / roper 145)+ `bodyRatio` 無し(salamander 先例の既定導出)にしたため、`N_LARGE`/`N_RATIO` の golden が動かなかった。§7 の「displaySize ≥ 176 なら N_LARGE / 比率を付けたら N_RATIO」の条件に当たらない設計を選んだ。
- **verify_enemy_traits 15/15 PASS(非退行)**:3 体は `ENEMY_TRAITS`(元素表)に鍵を足さず def フラグ(physicalResistance / lightningAbsorb)で表現したため体質表は 13 鍵のまま。雷吸収は `resolveElementDefense` の分岐で `enemyElementMult` に非干渉。72 種の元素倍率も動的一致。
- **雷の choke 非退行**:verify_bolt_bounce 15/15 PASS・verify_bolt_aim 全 OK・実プレイ雷再計算一致 9/9・pageerror 0(= 既存敵は誰も `def.lightningAbsorb` を持たず分岐に入らない)。

#### (d) 流した検証(素の実行・直列・8765 不使用・⛔--negative 無し)

| 検証 | 結果 |
|---|---|
| smoke_fungal_cave(新規) | **21/21 PASS**・pageerror 0 |
| smoke_crater_shrine(回帰) | **17/17 PASS**・pageerror 0 |
| verify_bolt_bounce | **15/15 PASS** |
| verify_bolt_aim | 全 OK・実プレイ雷再計算 **一致 9/9**・0 FAIL(最終集計行は 200s ラッパで切れたが失敗ゼロ) |
| verify_enemy_traits | **15/15 PASS** |
| driver_wallbox | **28/28 PASS** |
| verify_clear_narration | **29/29 PASS**(言い直し後) |
| verify_clear_voice | **9/9 PASS**(言い直し後・固有 17/17) |
| probe_phase2_live_narration | **13/13 PASS**(言い直し後・fungal-cave live fire ・rng 0) |
| verify_lore_check | **22/26**(FAIL 4 = §7 予告どおり) |
| driver_speech_v2 | **45/46**(FAIL 1 = 着手前からの赤) |

#### (e) 項目4 へ回す赤(直さず報告・§7 の予告どおり)

- **verify_lore_check (0b)(0c)(0d)(1h)** — ドライバ内蔵の SRD golden(69 鍵)が grick/roper/shamblingMound を「欠」判定。**ゲーム側は正しい**(ログが「グリック(脅威度2)」「シャンブリング・マウンド(脅威度5)」「ローパー(脅威度5)」を表示)。= 項目4 の golden 言い直し。
- **driver_speech_v2 (A1)** — 「72 件中 71 に cry」=残り 1 件は **私の 3 体ではない既存の欠け**(salamander/tombWarden/manorWraith のいずれか)。§7 が「着手前に赤・非帰属」と予告済み。私の 3 cry(grick/roper/shamblingMound)は正しく在る。
- 他に side/件数系(verify_quest_draw / verify_tavern_map / verify_quest_visibility / verify_party_four 等)は本回未走(§7・項目4 の全数走査で帰属確認する)。

#### (f) 依頼書からの逸脱と理由(§2-2 罠A/B/C の最終判断)

- **罠A(先制)**:`applySurpriseStun` は渡した index を全員 stun するため、n1 の**非ボスのグリックだけ**を targets にして渡す実装にした(ローパーはボス除外ではなく「渡さない」ことで無防備にならない)。発火は `currentNodeId === "n1"` の戦闘開始・1 回だけ。
- **罠B(擬態)**:`initFungalReveal`/`tryRevealRoper` を新設(`inactive:true`・⛔`passiveNpc` は立てない=倒すまでクリアしない・⛔Sce4 の `startsDormant`/`initGuardians`/`guardian-dormant`/砦バナーは不使用)。接近 tick で 1 回だけ reveal・`fungalForewarned` で語り出し分け・`Math.random` 不引。`?fungalreveal=0` で擬態なし。
- **罠C(雷吸収)**:`resolveElementDefense`(:20462)冒頭に 1 分岐(`def.lightningAbsorb` && `element==="lightning"`・heal は `maxHp` クランプ・負 dmg を返す)。4 経路すべてこの choke を通ると §2-2 の実測どおり。表示は `showDmgAt` の負値=緑「+N 吸収」の小追加。`?enemytraits=0` で従来どおり減る。

### 12-3 項目3(受入・強さ実測・詰みの発見と直し)の結果(2026-12-07・ブリッジ branch)

#### (a) 受入ドライバ + 強さ実測台

- `tools/verify_fungal_cave.js`(新規・port base 10711・`025ece6`)= verify_crater_shrine.js 写し。負のコントロール 12 本内蔵
  (absorbnone/absorbovermax/ropeall/engulfall/bossambush/noforewarn/startsdormant/revealguardian/revealstays/nokinds/nocry/**nocleared**)。
  変異アンカーが本体に 1 箇所ずつ当たる起動時検算(ANCHOR:*)を素の実行でも通す。素の実行 **43/43 PASS**(2026-12-07 の詰み直し後)。
- `tools/probe_fungal_balance.js`(新規・`025ece6`)= probe_crater_balance.js 写し。推奨 Lv8・4 人の autoplay を N 回回し
  クリア率/残 HP/倒れ人数/擬態バレ到達を吐く(数値は一切変えない)。

#### (b) ⚠ 最初の強さ実測で「詰み」を発見(依頼者が直し方を決定)

- **最初の実測(N=10・Lv8・詰み直し前)**:クリア **2** / 全滅 **2** / **時間切れ 6**。
  - 時間切れの 6 回はすべて n1 で「**擬態バレ=no・倒れ 0・HP 残り**」= パーティの自動の動きが岩に化けたローパーに近づかず、
    **手下(グリック)を倒したあと部屋が終わらない詰み**。見破られた 4 回の内訳 = クリア 2・全滅 2(= 見破られさえすれば決着する)。
  - ⚠ probe は回を重ねると xp が持ち越され Lv8→Lv10 に上がっていた(各回が同じ Lv から始まっていなかった)= 強さの数字としては不正確。
- **依頼者の決定(2026-12-07)**:**部屋のほかの敵が全部倒れたら、ローパーが自分から正体を現して襲ってくる**
  (近づいたら見破れる今の演出はそのまま残す)。
- **直し(本回実装)**:
  - `index.html` の `tryRevealRoper`(接近 tick)に **第 2 のトリガー**を足した = 「同じノードのローパー以外の生きている敵が 0(手下全滅)」で
    擬態を解く。接近/手下全滅の共通本体を `revealRoper(ri, cause)` に括り出し、手下全滅のときだけ語りの頭に一言足す(演出は同じ)。
    ⛔ `Math.random` は 1 つも引かない(乱数列不変)/ `?fungalreveal=0` は従来どおり(擬態中のローパーがいなければ常に return = 他の行き先・他の敵に無影響)。
  - `tools/verify_fungal_cave.js` に (3c-cleared)「手下全滅で近づかなくても正体を現す」/ (3c-minionblock)「手下が残れば近づかない限り現さない」を追加し、
    負のコントロール **nocleared**(手下全滅トリガーを殺す)を 1 本足した。
  - `tools/probe_fungal_balance.js` の各回を**同じ Lv(--xp の値・既定 Lv8)から**始まるよう直した(出発直前に xp と cleared を既定値へ戻す)。
- ⚠ **直し後の N=10 の再実測は本窓では未実施**(⛔ 強さ実測と --negative はこの窓では流さない運用 = ブリッジ窓が流す)。
  直し後は時間切れの詰みが消え、クリア率が上がる見込み(手下全滅で必ず決着へ向かう)だが、数字は再測で確定する。

#### (c) 本回の素の実行(⛔ --negative と probe はこの窓では流さない)

| 検証 | 結果 |
|---|---|
| verify_fungal_cave(新規・詰み直し後) | **43/43 PASS** × 3 回 → n1 手下 2→1 後は **44/44 PASS** × 3 回(新チェック (2d-n1minion) を追加・§12-3(d)) |
| verify_lore_check(菌糸洞 3 体を SRD 一覧へ追加・`7906c70`) | **26/26 PASS**(本窓前段で実測) |
| smoke_fungal_cave(回帰) | **21/21 PASS** |
| smoke_crater_shrine(回帰) | **17/17 PASS** |

#### (d) 強さの直し(依頼者決定 2026-12-08: n1 の手下を 2→1)

- **詰み直し(c3b5928)後の再実測(N=10・Lv8・4 人)**:クリア **1** / 敗北 **9** / 時間切れ **0**。
  敗北はすべて n1 の擬態バレ後 = 詰みは消えたが、**擬態バレ後の n1 が重すぎる**(ローパー + グリック 2 が一気に来る)。
- **依頼者の決定(2026-12-08)**:**最後の戦い(n1 鍾乳洞の地底湖)の手下を減らす。ローパーの数値と n0 は変えない。**
- **直し(本回実装・`index.html` buildFungalCaveRun)**:n1 の `slots` を **グリック 2 → 1**(残すのは入場から遠い `[34, 14]`・`[32, 12]` を外した)。
  ローパーの def(HP/AC/atk/ropeDC)と n0 の顔ぶれ(グリック 3 + マウンド)は 1 ビットも変えない。近くのコメントも 1 体へ直した。
  - ⭐ 1 体でも成り立つことをコードで確認(`verify_fungal_cave` (2d-n1minion)):入場 (18,13) から最も近い**生きた**敵(グリック [34,14])は
    **16.03 タイル ≥ 13**(ボスは inactive で交戦しない)= 入場即交戦しない。先制(`tryFungalForewarnSurprise`・(3b-surprise))と
    手下全滅の自己バレ(`tryRevealRoper` の minionsCleared・(3c-cleared)/(3c-minionblock))は 1 体でも成立(受入が緑)。
  - 更新情報:既存の菌糸洞の行に「(最後の戦いの手応えを調整)」を 1 か所だけ足した(新しい行は足さない)。
- **直し後の再実測(手下 2→1・`4702b30` 後・ブリッジ窓 2026-12-08)**:`probe_fungal_balance`(Lv8・4 人・N=10)=
  **クリア 4/10(40%)** / 敗北 6 / 時間切れ 0。平均所要(クリア時)**118.8s**・平均残 HP **19.7**・平均倒れ人数 **0.6**・擬態バレ到達 **10/10**。
  内訳 = `clear,defeat,defeat,clear,defeat,defeat,clear,defeat,defeat,clear`。
  - 敗北 6 回はすべて n1 の擬態バレ後で、倒れたのは 4 人中 1 人(**主人公が倒れて負け**)。クリア 4 回は倒れ 0。
  - ⭐ 直す前(`c3b5928` のあと)はクリア **1/10** → 手下を 1 体にして **4/10** へ改善(擬態バレは毎回到達 = 詰みは出ない)。
- **否定テスト(`verify_fungal_cave --negative`・ブリッジ窓 2026-12-08)**:予告した赤 **11 本がすべて実際に赤**(32/44・exit 0)= 受入の牙が効いている。
- **依頼者の決定(2026-12-08)**:**このまま push。**

### 12-4 残った宿題(項目4・実機・強さ再測)

- **強さの再実測**(ブリッジ窓):詰み直し後の `probe_fungal_balance.js`(各回 Lv 固定)を N=10 で流し、クリア率/所要/倒れ人数を §12 に追記。
- **--negative**(ブリッジ窓):`verify_fungal_cave.js --negative` で 12 本の変異(nocleared 含む)が予告どおり赤を出すことを確認。
- **項目4**:§7 の言い直し全部(verify_lore_check は `7906c70` で済・driver_speech_v2 (A1) は既存欠けなので別途)+ 全数走査(約 13〜16 h)。
- **実機でしか確かめられない点**:青緑の明滅の iOS 発熱/酔い・引き寄せ/包み込み/正体バレの文が小画面で読めるか・グリックの触手の先の切れ(項目1 の依頼者判断④)・http 起動での音声再生・手下全滅で自分から出てくる演出が自然に見えるか。

### 12-5 項目4 前半(§7 の「既存の検証の言い直し」)の結果(2026-12-08・ブリッジ branch `duet/20261208-112405`)

- **範囲**:この窓が `7819e25` で名指し 38 本を素のまま流し、緑 27・赤 11。うち `driver_speech_v2` (A1) は着手前からの赤(菌糸洞の 3 cry は正しく在る・非帰属)なので触らない。残り 10 本を言い直した(⛔ 期待値は緩めず、測定点を新しい正しい値へ移した)。
- ⛔ **本体(index.html / tavern.html / world.html / js / audio.js / assets)は 1 バイトも触っていない**。触ったのは `tools/` の 10 本と本依頼書だけ。
- **直した 10 本の素の実行(直列・1 本ずつ・8765 不使用・⛔ --negative と全数走査はこの窓では流さない)**:全部 **exit 0**。

| 本 | 節 | 前の値 → 新しい値 | 根拠 | 素の実行 |
|---|---|---|---|---|
| `verify_party_four` | (0a) | `scenarioCount === mainCount + 12`(計 18)→ **+13(計 19)** | side に fungal-cave(地図無し)1 件増。本筋 6 は不変 | **17/17 PASS** |
| `verify_quest_visibility` | (0b) | `scenarios.length === 18 / SIDE_N === 12` → **19 / 13** | 同上。札 (0c)=13 は SITES(12)+港町 1 で不変(菌糸洞は map-less で札にならない) | **39/39 PASS** |
| `verify_tavern_map` | (6a)(7b) | (6a) `scenLen 18 / sideLen 12`→**19 / 13**・(7b) `scenLen === mainLen + 12`→**+13** | 同上。(7b) の本筋卓 6 枚は不変・SITES 12 も不変 | **47/47 PASS** |
| `verify_world_map` | (4s-1) | `MAP_LESS` 6 本 → **7 本(fungal-cave 追加)** | 地図に札を出さない side の台帳。菌糸洞は NODES/SITES を持たない=地図無し。SITES(12)側は不変 | **57/57 PASS** |
| `verify_quest_draw` | (0c)(1c) | (0c) `sd 12 / sdL 11 / SC_ALL 18`→**13 / 12 / 19**・(1c) `unlocked.length === 18`→**19** | side+1(locked・unlockAfter orc-fort)。(1c) の抽選 26 回は元から全 ok=固定値だけ外れ。変異 dup の見逃し確率も 19 で再計算 =(18/19)(17/19)≒0.848 ⇒ 0.848^26 ≒ **1.4e-2 < 0.05**=N_1C=26 のまま赤を出す | **19/19 PASS** |
| `verify_run_chronicle` | (0c) | `HP_WRITE_EXPECTED 51`(a20+b31)→ **53(a22+b31)** | +2 は両方 a(`hp -=`)。① 実点 = `fungalGrabAction` の `ally.hp -= dmg`(index.html:25525・ローパー引き寄せ/マウンド包み込みの共有本体)。呼び口は `enemyAttackTurn` の dispatch(pickBossAction の前)=**手番の内**・加害者ローパー/マウンド・倒れれば `RunChronicle.fall` で年代記に乗る(koboldSnare 等と同じ経路)。② 実点でない 1 = `resolveElementDefense` の雷吸収分岐の**コメント**(index.html:20654)に含まれる文字列 `hp -= dmg` を正規表現が拾った分(⛔ index は触らないので計数に含めて 53) | **74/74 PASS** |
| `verify_counterspell` | (4c) | `hpNow.total === 51`(45+1+1+1+3)→ **53**(+ 菌糸洞 2 点) | run_chronicle (0c) と同じ 2 点。`HP_ADDED_FUNGAL = 2` を足し内訳の説明にも 2 点を追記。pre(`7ae53c7`)=45 は不変 | **25/25 PASS** |
| `verify_swamp_novice` | (4b) | `THEME_EXCEPTIONS` に fungal-cave **無し → 追加** | 菌糸洞が `ROOM_PAINTINGS_DEF` に n0big/n1big を正当に足した(着手前 cdaaf91 に無いキー)=魔女の司祭チケットが触ったのではない。例外表に 1 行足して (4b) を緑・(4b2) は差分ありで緑 | **34/34 PASS** |
| `verify_kobold_warren` | 装置(exit 3) | 変異 `ringall` のアンカー `if (hasFree) { rec.ring = true; } else {...}`(index に 2 件)→ koboldSnare 固有の `const r = parseDice(def.snareDice || "1d6");`(1 件)へ | 菌糸洞の `fungalGrabAction`(:25507)が koboldSnare(:25418)から写したため同じ行が 2 件に。注入点を koboldSnare 側だけに一意化(変異の中身=rec.ring/HIT/`__snareProbe.push`/return は不変・hasFree で早期 return=(3d) が赤)。exit 3 の陰に別の赤は無く、通しで走り切った | **21/21 PASS** |
| `verify_frost_hold` | (6b) | `KEEP_BASE.runEncounter cee74c8 → 3cf5618`・`resolveElementDefense`(既定 0298eca)→ **KEEP_BASE に追加 3cf5618** | git で確認:resolveElementDefense の 0298eca 比の差分は雷吸収分岐 9 行だけ(削除 0)・HEAD===3cf5618。runEncounter の cee74c8 比の差分は `tryFungalForewarnSurprise();` の 1 行だけ(罠A・削除 0)・HEAD===3cf5618。どちらも菌糸洞(3cf5618)で正当に drift した関数=基準をその版へ取り直す。残り 6 関数は 0298eca のまま不変 | **28/28 PASS** |

- ⚠ **依頼の見立てからの逸脱(frost_hold)**:依頼は「resolveElementDefense の基準だけ 3cf5618 へ・ほかの関数の基準は動かさない」だったが、実測すると **runEncounter も** cee74c8 から正当に drift していた(菌糸洞の罠A先制 `tryFungalForewarnSurprise();` の 1 行・§12-2(f))。これは不具合ではなく出荷済みの承認機能なので、(6b) を exit 0 にするには runEncounter の基準も菌糸洞のコミット(3cf5618)へ取り直すのが正しい(= §7 の「測定点を新しい正しい値へ移す」と同じ)。両関数とも git で「差分は菌糸洞の 1 件だけ・HEAD===3cf5618」を確認した上で動かした。それ以外の 6 関数の基準は動かしていない。
- ⚠ **自分の言い直しで一度踏んだ罠(quest_visibility)**:(0b) のラベルに place 文字列「地底の菌糸洞」をそのまま書いたら、本ドライバ固有の「ソースに実データのリテラルを書いていない」自己検査(`selfSrc.indexOf(s.place)`)に引っかかって赤になった。ラベルを id「fungal-cave」表記へ直して解消(39/39)。他 9 本に同種の自己検査は無い(`readFileSync(__filename)` を持つのは quest_visibility だけと確認)。
- **残り(項目4 後半・この窓の範囲外)**:`--negative`(菌糸洞 12 変異・kobold_warren の ringall 再アンカーが --negative で (3d) を赤にすること)と全数走査(約 13〜16 h)はブリッジ窓が流す。走査が緑で終わるまで **項目4 は完了にしない**。`verify_lore_check` は `7906c70` で済・`driver_speech_v2` (A1) は既存欠けで別途。

### 12-6 項目4 後半(全数走査と (D4) の言い直し)の結果(2026-12-10・裏実行 branch `duet/20261210-125118`)

- **全数走査 326 本**(main `89dd78c`・12/8 15:00〜12/9 16:50)完走。赤 **23 本**(前回 76)。新しく赤になった 2 本はどちらも**本体の不具合ではない**:
  - `driver_mapdef_step1` = 走査環境に前回の基準用の作業場所が残っていたせい(外して流し直すと **208/208**)。本体とは無関係の環境残り。
  - `driver_cleanup_phase1` (D4) = 菌糸洞の本体(`3cf5618`)で `fungalGrabAction`(ローパーの引き寄せ roperTendrilPull / マウンドの包み込み moundEngulf の共有本体・index.html:25532)に「主人公が倒れたとき `updateInfo(MSG_DEFEAT_YOU)`」の単文 1 行が増えたのに、(D4) の答え 21 が追いついていなかった(§7 の言い直し一覧の載せ漏れ)。→ 今回 **21 → 22** に言い直した(★[菌糸洞 3cf5618] の注釈を足し、内訳を単文 9 → 10 行へ・末尾に菌糸洞の 1 行を加筆・期待値 `uses === 22`・⛔ === は緩めない)。まず今の index.html で実測して `uses=22`(三項式 6 行 ×2 + 単文 10 行)・増えた 1 行が `fungalGrabAction`(index.html:25455〜)のものだと確認したうえで直した。**素の実行 28/28 PASS**(以前と同数)・コミット **`1d659f0`**。旧文言のリテラルは増えていない((D1) は party=0 hero=0 のまま)。
- **残り 21 本は前回からの赤**(失敗数は前回と同じか減った)で、**菌糸洞のせいではない**(§12-5 で触れた `driver_speech_v2` (A1) の既存欠けなどを含む非帰属の赤)。
- **項目4 はこれで完了とする**(§7 の言い直しは前半 = §12-5 の 10 本、後半 = 本節の (D4) 1 本ですべて反映。全数走査も完走し、菌糸洞に帰属する新規の赤は 0)。
