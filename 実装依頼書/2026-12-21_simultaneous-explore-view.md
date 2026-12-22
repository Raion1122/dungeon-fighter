# 探索フェーズの仲間を「全員同時に動いて見える」ようにする — 計算(追従先・経路)は今のまま、見た目の滑りだけ重ねる(戦闘 ATB の探索版)

- **起草**: 2026-12-21(計画窓) / **ステータス**: 承認済(2026-12-22・坂田さんおすすめのまま — ①既定 ON・②(あ)完全同時・③`exploreRallyToPlayer` も同時)
- **触るファイル**(予定・承認後に実装窓が名前で確定):
  - `index.html`(探索ターンの仲間追従 `exploreAllyTurn` / `exploreRallyToPlayer` を「確定(今の順)+ 再生(重ねる)」へ / `?simulexplore` の読み / changelog 1 行)
  - `tools/verify_simul_explore.js`(新規・受入 + 負のコントロール)
  - 本依頼書 / `実装依頼書/README.md`(承認時に行を更新)
- ⛔ **触らないファイル(別 PC が並走中)**: `index.html` の **`dfCornerCheck` / `dfCornerChoice` まわり**(判定パネル/罠の選択の器 = 直近コミット `94a8381` の領域)と **`tools/verify_corner_check.js`**。読むのは可。本チケットの作業範囲には**入れない**。
  - ⚠ `index.html` は全ページ共有ファイル。`git add .` 禁止・**ファイル単位 add**・`git diff --cached index.html` を読んでから commit。コーナーチェックの hunk が混ざっていないことを必ず確認する。
- ⭐ 行番号は書かない(別窓のコミットでずれる)。実装窓は着手前に **名前で** 測り直す(§2-6 のコマンド)。
- ⚠⚠⚠ 戦闘 ATB(`2026-12-20_simultaneous-combat-view.md`)と**同じ考え方の探索版**。幸い土台(`slideAnim` の確定パス・`simulReplay`・安全弁の型)は戦闘で既に敷いてある(§2-5)。だが探索は**素の速度で走る検証ツールがある**点が戦闘と決定的に違う(§2-2)。だから「論理位置はバイト一致」を設計の土台に据える。

---

## 承認の前に決めてほしいこと(番号付き・各点だけ読めば分かる)

> ⭐ すべて「おすすめ」を仮置きしてある。このまま承認なら、おすすめのとおり実装する。

1. **既定で ON にするか。**
   おすすめ = **ON**(= 依頼の目的そのもの)。`?simulexplore=0` を付けたときだけ今の「1 人ずつ」に戻す。
   (戦闘 ATB も既定 ON・`?simul=0` で戻す、と同じ運用。)
2. **重なりの度合い。**
   - (あ) **完全同時「ザーッ」= 仲間全員がいっせいに滑り出す**(おすすめ。依頼者の言葉「ザーッ」に一致)
   - (い) ごく軽いずらし(先頭から十数 ms 刻み)で「サッ サッ」と連なって見せる
   おすすめ = **(あ) 完全同時**。(い) を選ぶ場合も実装は同じで、ずらし幅の定数を 0 でなく小さい値にするだけ。
3. **置き去りの仲間を呼び寄せる動き(`exploreRallyToPlayer`)も同時にするか。**
   おすすめ = **する**(これも今は 1 人ずつ。戦闘終了直後や扉の単線で遅れた仲間を呼び戻す、まれな経路)。
   同じ「確定+再生」で統一すれば、挙動差がなくなる。

⛔ 下は**聞かずに決めた**(既定が明らか):
- 移動そのものの速さ(`slideMs 600` / `postSleep 40`)は**変えない**。重ねるだけ(§12 やらないこと)。
- カメラは今も主人公だけを追う(`cameraFollowTick` は主人公狙い)。**変更なし**(戦闘で要った「カメラを主人公だけに」は探索では元から満たされている)。

---

## 1. 目的

探索フェーズは、主人公が 1 タイル進むたびに `exploreAllyTurn()` が仲間を **1 人ずつ** 追従させる。各仲間が
`await allyAdvanceTowardPoint(..., {steps:1, slideMs:600, postSleep:40, silent:true})` を直列の `for` ループで
順番に滑るため、3 人なら仲間が動き終わるのに **約 1.86 秒**(§2-3 実測)かかり、ひと足ごとに「もさもさ」と
仲間が代わる代わる動いて見える。依頼者の言葉 =「全員が同時に『ザーッ』と動く見え方にしたい」。

**追従先の計算(どのタイルへ動くか)は今のまま**(= 隊列・経路・詰み防止の振る舞いを 1 ミリも変えない)に保ち、
**見た目の滑りだけを重ねて** 仲間が同時に動いて見えるようにする。これは戦闘 ATB(計算はイニシアチブ順のまま、
アニメだけ重ねる)の探索版で、同じ「確定パス(今の順で解決)+ 再生パス(重ねる)」の型を使う。

⭐ **敵は探索中すでに同時に動いている**。`exploreEnemyTurn()` は `await Promise.all(moves)` で全敵を並列に
1 タイル滑らせる(§2-1)。つまり「探索で複数ユニットを同時に滑らせる」実績はすでに本番にある。本チケットは
**仲間をそれと同じ『同時』へ揃える**。ただし仲間には敵に無い「電車方式(ally[i] は ally[i-1] の旧タイルへ)」の
依存があるので、素朴な並列化ではなく「確定 → 再生」で論理位置を先に確定させてから滑りを重ねる(§4)。

---

## 2. 着手前の実測(この窓が本番コード・実ファイルで確かめた事実・基準 HEAD `94a8381`)

### 2-1. 探索の移動の呼び口(全数・リポジトリ grep で実測)

| 関数 / 呼び口 | いつ | 何をするか |
|---|---|---|
| `exploreAllyTurn(oldPlayerTile)`(定義) | 主人公が 1 タイル到達するたび | 生存仲間の開始タイルを**先にスナップショット**(`startTiles`)→ `for (i)` で **1 人ずつ直列に** `await allyAdvanceTowardPoint(ally, wx, wy, {steps:1, slideMs:600, postSleep:40, silent:true})`。ally[0]→主人公の旧タイル / ally[i]→ally[i-1] の旧タイル(電車方式)。各仲間の後に `if (ACTION_PRIORITY_ON) await apTryTravelCast(ally)`(道中詠唱) |
| `exploreRallyToPlayer()`(定義) | `heroAI` が backline 待機中(置き去り救済) | 遅れた仲間(>160px)を主人公位置へ **1 人ずつ直列に** `await allyAdvanceTowardPoint(...,{steps:1,slideMs:600,postSleep:30,silent:true})` |
| `exploreEnemyTurn()`(定義) | 主人公 1 タイル後 | 各敵(chase/search/returning のみ)を `moves.push(exploreMoveEnemyOneTile(i))` → **`await Promise.all(moves)`**(= **敵は既に同時**) |
| `heroSlideOneTileExplore(wp, oldPlayerTile)` | 主人公の 1 タイル離散スライド | ① 主人公スライド → ② `runRoomSearchCheck()` → ③ `runTrapDisarmCheck()` → ④ `checkTrapTrigger()` → ⑤ `await waitSkillCheckIdle()` → ⑥ **`await exploreAllyTurn(oldPlayerTile)`** → ⑦ `await exploreEnemyTurn()` → ⑧ `checkTrapTrigger()` → ⑨ `await sleepMs(HERO_POST_SLIDE_MS)` |
| `heroAI()` | 毎フレーム | `exploreAllyTurnRunning \|\| exploreEnemyTurnRunning` の間は主人公前進を抑止。backline 未揃いなら `exploreRallyToPlayer()` を呼ぶ |
| `allyAdvanceTowardPoint(ally, wx, wy, opts)` | 上記が呼ぶ(戦闘の `allyBasicAttack` も呼ぶ共有関数) | `getUnitOccupiedTiles(ally)` で避け集合 → `firstTileStep` で 1 歩 → `ally.slideTargetTile` を予約 → `await slideAnim(setPos, …, slideMs)` → `await sleepMs(postSleep)` |
| `slideAnim(setPos, fromX, fromY, toX, toY, durationMs)` | すべての移動の 1 本道 | **既に `window.__simulResolving` 分岐を持つ**(確定パス中は `setPos(toX,toY)` で論理を即最終・from→to を `__simulCurTurn.moves` へ記録)。§2-5 |

- ⭐ **変える対象は ⑥ の `exploreAllyTurn` の直列ループ 1 点だけ**(+ 判断 3 を採るなら `exploreRallyToPlayer`)。
  `heroSlideOneTileExplore` の①〜⑨の順(主人公→探索判定→罠→仲間→敵)は**そのまま保つ**。重ねるのは「仲間の中で」だけ。
- ⭐ `updateAllyFollow()` は既に no-op(`/* no-op (ターン制へ移行) */`)。リアルタイム追従は廃止済み = 触らない。

### 2-2. ⚠⚠⚠ 設計上の罠 — 探索は「素の速度で走る検証ツール」がある(戦闘と決定的に違う)

戦闘 ATB は「全 verify/probe は `__autoplay>1` で走る」ことを安全弁の土台にできた(`__autoplay>1`→従来経路→
HP/年代記/DOM が 1 バイトも動かない)。**探索はそうではない**。実測:

- `tools/driver_grid_p5.js` は `index.html?intel=0`(= **autoplay 無し = 素の速度**)で起動し、`exploreAllyTurn` /
  `exploreAllyTurnRunning` を参照する。ただし**計測の前に盤面を凍結**(`encounterActive = true`)し、`exploreAllyTurn` は
  冒頭の `if (encounterActive) return;` で早期 return する。grid_p5 は `exploreAllyTurnRunning`/`exploreEnemyTurnRunning` を
  **静止待ち**にだけ使い、幾何は `firstTileStep`/`getMoveLimit` を直接呼んで測る。⇒ **安全弁(autoplay)では守られないが、
  凍結と pathing 直呼びのおかげで、再生の重ねは踏まない**。守る条件 = (a) `exploreAllyTurnRunning` のラッチは
  **確定 + 再生の両方を跨いで立てたまま**にする(再生中に静止判定されない) (b) `firstTileStep`/`getMoveLimit`/避け集合の
  **論理**を変えない。
- **素の速度の実機プレイ probe**(`probe_raider_a2_realplay.js` / `probe_arcane_realplay.js` /
  `probe_temple_a2_realplay.js` / `probe_wreck_realplay.js`)は **autoplay を付けず**にパーティを事件ゾーンへ歩かせる。
  ⇒ ここでは explore-simul が**実際に engage する**(安全弁の外)。これらが見るのは判定パネルの DC・イベント発火・
  クリア可否 = **すべて論理位置に依存**。仲間がどのタイルへ着くかが今とバイト一致なら緑のまま。

⇒ **結論(この罠の設計への翻訳)**: 探索の「同時化」は、仲間の **論理位置(どのタイルへ動くか)を今とバイト一致**に
保たねばならない。素朴な `Promise.all`(ループを並列化)だと、`allyAdvanceTowardPoint` が
`getUnitOccupiedTiles`(= **滑り途中の論理座標**)を読み合い、`firstTileStep` の 1 歩が今と変わりうる(戦闘依頼書の
罠 C と同型)。だから **「確定パスで今の順(電車方式)に 1 人ずつ論理を最終タイルへ置き、from→to を記録 → 再生パスで
見た目だけを重ねる」**(§4)。この罠は §8 の負のコントロール `logicdrift`(確定を並列化/スナップショットを省く)で
機械検査する。

### 2-3. 1 探索ターンの秒数(実機で実測)

**計測**: 廃坑(goblin-mine)を **autoplay 無し(素の速度)**・スマホ幅 430×900 で起動し、主人公が自動探索で歩く間、
主人公と各仲間の論理座標を 20ms 間隔でサンプリング → 仲間ごとの「動いている区間」と開始のずれを後処理で算出。
計測スクリプト = `C:\Users\PC_User\AppData\Local\df-duet\logs\20261221-200904\measure_explore_turn.js`(本体外・使い捨て)。
`index.html?diag=1&intel=0` 直起動(probe_simul_realtime.js と同じレシピ)・生存仲間 **3 人**・pageerror 0。

| 指標(仲間 3 人) | 実測 |
|---|---|
| 仲間どうしの開始のずれ(中央値) | **≈ 661ms**(= `slideMs 600 + postSleep 40` と一致 = **完全に直列**の証拠) |
| 仲間 follow バースト(3 人が動き終わるまで・中央値) | **≈ 1,859ms**(1.84〜1.86s) |
| 定常の 1 探索ターン(主人公の歩き始めから次の歩き始めまで・中央値) | **≈ 2,881ms**(2.86〜2.88s) |
| 主人公 1 タイルの滑り | ≈ 310〜360ms(`HERO_SLIDE_MS 380`) |

- 1 ターン ≈ 2.88s のうち **仲間の直列 follow が ≈ 1.86s = 約 64%** を占める。これが「もさもさ」の正体。
- ⚠ 立ち上がりの 1 ターン目(≈ 24s)は入場ナレ + 初回探索を含む外れ値なので除外(定常ターン #1〜#3 で測る)。
- 敵は idle のため `exploreEnemyTurn` は実質 0ms(並列・この n0 では非チェイス)。= 仲間 follow が支配項。

**仲間の人数での違い**(直列なので人数に線形):follow ≈ **人数 × 約 660ms**。
- 実測 3 人 = 1,859ms。逆算 1 人 ≈ 660ms / 2 人 ≈ 1,320ms / 4 人(満員)≈ 2,560ms。
- ⇒ **人数が多いほど「もさもさ」が長い**(依頼者の体感と一致)。同時化すれば**人数によらず ≈ 1 スライド(640ms)**に畳める。

### 2-3b. 狙う秒数の見込み

| | 今(OFF・直列) | 狙い(ON・完全同時) |
|---|---|---|
| 仲間 follow バースト(3 人) | ≈ 1,859ms | ≈ **640ms**(= 1 スライド・人数不問) |
| 1 探索ターン(3 人) | ≈ 2,881ms | ≈ **1,660ms(約 0.58×)** |
| 仲間 4 人なら follow | ≈ 2,560ms | ≈ **640ms**(効果はさらに大) |

(= 1 ターンの合計から follow を 1 スライドぶんに置換した見積り。重ねるのは見た目だけで、計算・歩数は不変。)

### 2-4. 守るものの在りか(壊さないために掴む点)

| 守るもの | 本番の在りか | なぜ壊れうるか |
|---|---|---|
| 仲間の着地タイル(論理) | `exploreAllyTurn` の `startTiles` スナップショット + 電車方式の `targetTile` + `firstTileStep` | 並列化で滑り途中座標を読み合うと 1 歩が変わる(§2-2・罠) |
| 探索ターンの順(主人公→判定→罠→仲間→敵) | `heroSlideOneTileExplore` の①〜⑨ | ⑥(仲間)を跨いで⑤判定待ち/⑦敵と重ねると順が壊れる。**重ねるのは⑥の中だけ**に閉じる |
| 静止待ち(grid_p5) | `exploreAllyTurnRunning` / `exploreEnemyTurnRunning` のラッチ | 再生が終わる前にラッチを下ろすと grid_p5 の `waitQuiet` が動きを拾う(§2-2) |
| 道中詠唱 | `apTryTravelCast(ally)`(`executeSkillOn`。接敵直前・1 接敵 1 回・RNG とバフを消費)を仲間ループ内で `await` | 確定パスで演出時計を畳むと詠唱アニメが消える。**RNG/バフは電車順のまま・詠唱は逐次で見せる**(§4-3) |
| 置き去り救済 | `exploreRallyToPlayer` / `warpLaggingAlliesToPlayer` | 救済の発火条件(距離・backline)は論理依存。見た目だけ重ねる(§4) |
| 塔の母の随伴 | `tickTowerMother` / `towerMotherFollowStep`(**別系統の trail 追従**・`exploreAllyTurn` を通らない) | 触らない = 範囲外(§12) |
| 召喚の歩行 | 召喚は `allies[]` に入り `exploreAllyTurn` で動く(index.html の召喚コメント) | 自動的に同時化の対象 = 追加作業なし |

### 2-5. 流用できる戦闘 ATB の土台(= 新規に作らなくてよい)

| 既存 | 役割 | 探索での使い方 |
|---|---|---|
| `slideAnim` の `window.__simulResolving` 分岐 | 確定パス中は論理を即最終へ + from→to を `__simulCurTurn.moves` へ記録 | **そのまま流用**(仲間の滑りが記録される) |
| `window.__simulCurTurn = {seq, side, actor, moves[], fx[]}` / `window.__simulTurns` | 手番ごとの記録箱 | 仲間 1 人 = 1 手番(side 省略 or `party`)で流用 |
| `simulReplay(turns)` | 記録した滑りを側/ずらしで重ねて再生 | 探索は全員同じ側(味方のみ)。ずらし 0(完全同時)or 小で流用。必要なら探索専用の薄い再生関数でも可 |
| `simulDeferFx(play)` | 確定中は演出を退避 | 探索の仲間追従は `silent:true` でロール札を出さない(`showRollAtAlly` を呼ばない)ので **ほぼ不要**(`flashAction`/向きのみ) |
| 安全弁の型(`simulEngaged()` の `(__autoplay||1)>1 && !__simulForce → false`) | 検証ツール保護 | **同型の `simulExploreEngaged()` を新設**(§4-4)。⚠ ただし探索は素速度 probe があるので「論理バイト一致」が本丸(§2-2) |

- ⭐ `simulexplore` / `simulExplore` はコード全体で **0 件**(2026-12-21 実測)= 名前衝突なし。

### 2-6. 着手前の再測定コマンド(実装窓が名前で測り直す)

```
grep -n "async function exploreAllyTurn\|async function exploreRallyToPlayer\|async function exploreEnemyTurn\|async function exploreMoveEnemyOneTile\|async function heroSlideOneTileExplore\|function heroAI\|async function allyAdvanceTowardPoint\|async function apTryTravelCast" index.html
grep -n "function slideAnim\|__simulResolving\|__simulCurTurn\|function simulReplay\|function simulEngaged\|function simulDeferFx" index.html
grep -n "exploreAllyTurnRunning\|exploreEnemyTurnRunning\|const MOVE_SLIDE_MS\|const MOVE_POST_MS\|const HERO_SLIDE_MS" index.html
grep -in "simulexplore\|simulExplore" index.html tools/
# 検証ツールが素速度(autoplay 無し)か autoplay>1 かの仕分け:
grep -rn "autoplay" tools/driver_grid_p5.js tools/driver_graph_arrows.js tools/driver_graph_sce1.js tools/probe_*realplay*.js
# 秒数の再実測(本体外の計測スクリプト):
node C:/Users/PC_User/AppData/Local/df-duet/logs/20261221-200904/measure_explore_turn.js --port 10950 --seconds 30
```

### 2-7. changelog の要否

`scripts/hooks/check_changelog.py` の `GAME_LOGIC` = `("index.html", "tavern.html", "audio.js")`(毎回読む)。
本チケットは **`index.html` を触る → changelog 必須**。プレイヤーに見える変化が実在する(仲間がいっせいに動く)=
嘘要約でないので正当に書ける(§10)。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `index.html` | ① `?simulexplore` の読み(関数 1 本・既定 ON・判断 1)/ ② `exploreAllyTurn` を「確定パス(今の電車順で論理を最終タイルへ + 滑りを記録)+ 再生パス(重ねる)」へ(engage かつ素速度のときだけ。OFF/autoplay は今の直列経路)/ ③ 判断 3 を採るなら `exploreRallyToPlayer` も同型へ/ ④ `exploreAllyTurnRunning` ラッチを確定+再生の両方を跨いで維持/ ⑤ changelog 1 行 |
| `tools/verify_simul_explore.js` | 新規(port base は §8。素 + `--negative`) |
| 本依頼書 / `実装依頼書/README.md` | 承認時に行を更新(§13 に行の文面) |

⛔ **触らない**: `dfCornerCheck`/`dfCornerChoice` と `tools/verify_corner_check.js`(別窓・§冒頭)・`exploreEnemyTurn`(既に同時)・
`firstTileStep`/`getMoveLimit`/`getUnitOccupiedTiles`/`slideTargetTile` の**論理**・`heroSlideOneTileExplore` の①〜⑨の順・
`slideMs`/`postSleep`/`HERO_SLIDE_MS` 等の数値・`tickTowerMother`・`tavern.html`/`world.html`/`audio.js`・セーブへの書き込み。

---

## 4. STEP1 — 探索の「確定 + 再生」本体(肝)

### 4-1. `?simulexplore` の読み(§2-5 の作法)
`const` に畳まず関数に。TDZ 回避・try/catch・ページ内で完結(探索は index.html 内で閉じるので sessionStorage 不要)。

```js
function simulExploreMode() {                 // "off" | "on"
  try { return new URLSearchParams(location.search).get("simulexplore") === "0" ? "off" : "on"; }
  catch (e) { return "on"; }                  // 既定 ON(判断 1)
}
function simulExploreEngaged() {
  if (simulExploreMode() === "off") return false;
  if ((window.__autoplay || 1) > 1 && !window.__simulForce) return false;   // 安全弁(§4-4)
  return true;
}
```

### 4-2. `exploreAllyTurn` を確定 → 再生へ(engage 時のみ)
- **engage しない(OFF / autoplay>1)** → **今の直列ループのまま**(1 バイトも変えない)。
- **engage する** → 次の 2 段にする:
  1. **確定パス**: `window.__simulResolving = true; window.__simulTurns = []`。今の `for (i)` を**そのままの順(電車方式)**で回し、
     各仲間ごとに `window.__simulCurTurn = {actor: ally, moves: [], fx: []}; __simulTurns.push(...)` を立ててから
     `allyAdvanceTowardPoint(...)` を `await`(確定パス中は `slideAnim` が論理を即最終へ置き、from→to を `moves` へ記録)。
     ⇒ **着地タイルは今と完全に同じ順・同じ pathing で決まる**(§2-2 の「バイト一致」)。`window.__simulResolving = false`。
  2. **再生パス**: 記録した `__simulTurns` の滑りを**重ねて**流す。完全同時(判断 2・あ)なら全 `moves` を同時刻に起動して
     `Promise.all`(= 敵の `exploreEnemyTurn` と同じ「同時」)。軽いずらし(い)なら戦闘の `simulReplay` を側 1 つで流用し
     ずらし定数を小さく。⚠ `exploreAllyTurnRunning` は**確定+再生の両方が終わるまで true** のまま(§2-2・grid_p5)。
- ⚠ **`apTryTravelCast(ally)`** は RNG/バフを消費する**計算**。確定パスの電車順で今のとおり `await` する(= バフ/消費の順不変)。
  ただし詠唱アニメ(`executeSkillOn` 内の `dfPlayCast` 等)は確定パスで演出時計が畳まれて見えなくなる。**道中詠唱は
  接敵直前の数少ない見せ場**なので、**再生の後に逐次で 1 回見せる**(= 戦闘依頼書「特別手番は逐次で挟む」と同じ思想)。
  実装の最小形 = 確定パスでは `apTryTravelCast` のバフ適用・ラッチだけ通し(RNG 不変)、詠唱の見た目は再生後に出す。
  ⭐ 道中詠唱は `ACTION_PRIORITY_ON` かつ接敵直前のみ = ほとんどのターンで無関係。

### 4-3. なぜ素朴な `Promise.all` ではダメか(= 却下理由)
`exploreAllyTurn` のループをそのまま `Promise.all` にすると、`allyAdvanceTowardPoint` が
`getUnitOccupiedTiles`(滑り途中の論理座標)を読み合い `firstTileStep` の 1 歩が今と変わりうる → **着地タイルが非一致** →
§2-2 の素速度 probe が揺れる。敵(`exploreEnemyTurn`)が `Promise.all` で平気なのは、敵の狙いが互いに独立
(player/lastSeen/origin)で電車依存が無いから。仲間は電車依存があるので「確定で先に論理を決める」一手が要る。

### 4-4. 安全弁 = 「autoplay>1 では従来経路」+ 肝は「論理バイト一致」
- `window.__autoplay > 1`(graph 系 driver の多く)では `simulExploreEngaged()=false` = 今の直列経路 = 1 バイトも動かない。
- ⚠ **素速度 probe(realplay 系)は安全弁の外**で engage する。ここは安全弁ではなく **確定パスの論理バイト一致**が守る
  (§4-2 の確定が今と同じ順・同じ pathing)。dev 専用 `window.__simulForce`(autoplay 中も engage・テスト用・本番導線からは呼べない)。

---

## 5. STEP2 — 受入ツール `tools/verify_simul_explore.js`(§8 に詳細)

## 6. STEP3 — 非退行の確認(§8 既存 golden)

---

## 7. 撤退スイッチ

- **`?simulexplore=0`** … 今の「仲間 1 人ずつ」直列追従へ戻す(`exploreAllyTurn` / `exploreRallyToPlayer` が従来経路)。
- 既定(クエリ無し)= **ON**(判断 1)。
- ⚠ 判定位置 = `index.html` 内で完結。ページ遷移はまたがない(探索は index.html 内)。セーブには一切書かない(見せ方だけ)。
- ⚠ `window.__autoplay > 1` のときは値に関わらず従来経路(§4-4 安全弁)。

---

## 8. 受入条件 — `tools/verify_simul_explore.js`(新規・port base は実装窓が次の空き番号。戦闘が 9099/9101/9103 を使用 → 例: 9105)

**方針**: 本番ページを実 Chrome(`puppeteer-core`)・http 配信で開く。廃坑 n0 を **素の速度**で起動し(§2-3 と同じ
直 index レシピ)、仲間 3 人の 1 追従ターンを ON/OFF の 2 腕で比べる。観測するのは「仲間の着地タイル(論理)」と
「滑りが同時刻に重なるか(見た目)」の 2 系統。⭐ **決定論のため**: 判定/罠の RNG 分岐で盤面がずれないよう、
`exploreAllyTurn(oldTile)` を**既知の主人公変位で直接駆動**して 2 腕を比べる(戦闘の交絡対策と同じく、両腕とも
`__simulCollapse` 相当で再生の壁時計を畳んで論理だけ突き合わせる)。

### §0 装置(先に母集団を確かめる)
- **(0a)** `?simulexplore` が 2 値を読む(`0`/無し)・既定が `on`(`simulExploreMode()==="on"`)。これが無いと全 assert が空振り。
- **(0b)** 観測した追従ターンで **仲間が 2 人以上 実際に動いた**(`moves` が 2 本以上 / 着地タイルが 2 人以上変わった)。
  ⭐ これが無いと「同時/一致」が 0 件で永久緑。表を写経せず `allies` 実体から引く。

### §1 結果不変(⭐ 本丸 = 「振る舞いを変えない」)
- **(1a)** 同じ盤面・同じ RNG で、**仲間の着地タイルが OFF と ON で全員バイト一致**(§2-2 の論理一致)。
- **(1b)** `firstTileStep` の呼ばれた回数が OFF と ON で一致(= 経路計算が増減していない・grid_p5 が守る不変量を直接確認)。
- **(1c)** `exploreAllyTurnRunning` が **再生の最後まで true**(= 確定+再生を跨ぐ・grid_p5 の `waitQuiet` 不破壊)。
- **(1d)** `heroSlideOneTileExplore` の順(主人公→判定→罠→仲間→敵)が不変 = `exploreEnemyTurn` は `exploreAllyTurn` の**後**に走る。

### §2 見せ方(重なり)
- **(2a)** ON・素の速度で、仲間の滑り(論理座標の変化 or `#…` スプライトの `left/top` 変化)が **2 人以上 同時刻に動く**瞬間がある。
- **(2b)** OFF(`?simulexplore=0`)では仲間の滑り開始が **1 人ずつ(開始のずれ ≈ 640ms)**= 直列(= 今の姿)。

### §3 守るもの
- **(3a)** `exploreEnemyTurn` の敵は OFF/ON とも今どおり並列(本チケットで不変)。
- **(3b)** 道中詠唱(`apTryTravelCast`)が起きる編成でも、消費スロット数・バフ量・撃った回数が OFF と一致(RNG/順不変)。

### §4 スイッチと安全弁
- **(4a)** `?simulexplore=0` → OFF の直列(2b)。
- **(4b)** ⭐ `?autoplay=5`(= 多くの graph driver)では `simulExploreEngaged()=false` = 従来経路(着地タイル・ラッチが OFF と同一)。

### §9
- **(9a)** pageerror / 真の console error 0 件(欠落アセット 404・[DIAG] は除外)。

### ⛔ 測らないこと
- 滑りの**速さ**(`slideMs`/`postSleep`)・カメラの寄り・足踏み等の**見た目の調整**(素の速度の目視=依頼者判断・§9)。
- 完全同時 vs 軽いずらし(判断 2)の**どちらが良いか**(ずらし幅は耳目で動かす余地を残す)。

### 負のコントロール(`--negative` で道具に内蔵・赤くならなければ exit 1)
| 変異 | 注入する欠陥 | 赤くなるべき節 |
|---|---|---|
| `logicdrift` | 確定パスを**並列化**(電車順のスナップショットを使わず live 座標を読む) | (1a)(1b)(着地タイルが OFF と食い違う) |
| `serialvisual` | 再生を**直列**(重ねない)に | (2a)(同時刻に 2 人動く瞬間が出ない) |
| `latchearly` | `exploreAllyTurnRunning` を**再生の前**に false へ | (1c)(静止待ちが動きを拾う) |
| `novalve` | §4-4 の安全弁(autoplay>1→従来)を外す | (4b)(autoplay で着地/ラッチが OFF とずれる) |
| `orderswap` | ⑥⑦を入れ替え、敵を仲間より先に | (1d)(順が変わる) |

⭐ **§2-2 の罠を再現する変異 = `logicdrift`** を必ず当てる(= 論理バイト一致が本当に効いているかの機械検査)。

### 既存 golden の非退行(実装後に必ず・§6)
`index.html` を触るので母集団の全数走査。基準は着手前(`94a8381`)の色。安全弁(autoplay>1)が効けば autoplay 系は緑→赤 0。
⭐ **素速度で走るツールは安全弁の外**なので、下を**既定(simul ON)**で明示的に走らせて緑を確認する:
- **素速度・探索移動を実際に踏む**(本丸の非退行): `probe_raider_a2_realplay` / `probe_arcane_realplay` /
  `probe_temple_a2_realplay` / `probe_wreck_realplay`。
- **素速度・盤面凍結で幾何を測る**: `driver_grid_p5`(⚠ ラッチ(1c)の維持が崩れると赤になる = 設計の検証にもなる)。
- **autoplay 系(安全弁で保護)**: `driver_graph_arrows` / `driver_graph_sce1` / `driver_graph_p6` / `driver_grid_s2` /
  `driver_trap_disarm` / `driver_a2_skill_events`(= これらは今と同じ戦闘/探索を見るはず)。
- ⚠ 実装窓は着手前に `grep -rn "autoplay" tools/` で**探索移動を踏む全ドライバを素速度/autoplay で仕分け**してから走らせる本数を確定する。
  基準値は 2026-12-21 時点。走らせて違ったら期待値を書き換える前に理由を突き止める(別窓のコミットで動くことがある)。

---

## 9. 実機/実感の確認(ここが本当の受入)

⚠ ローカルは http 起動が必須。素の速度(`?autoplay` なし)で:
- 廃坑・森などの探索で、主人公が 1 歩進むと **仲間が「ザーッ」と同時に** 追従し「もさもさ」が取れたか(§2-3 の 1.86s → ~0.64s)。
- 仲間 4 人でも破綻せず同時に見えるか。扉の単線・狭い通路で仲間が重ならず(`slideTargetTile`)通れるか。
- 再生の頭で論理を最終へ置く都合上、スプライトが**一瞬だけ最終位置→戻って滑る**カクつきが出ないか(戦闘 ATB と同機構。
  目立つなら実装窓が再生の起点を調整)。
- 置き去り救済(`exploreRallyToPlayer`)や召喚の追従も同時に見えるか・詰まないか。
- 道中詠唱のあるターンで、詠唱の見せ場が不自然に消えていないか。
- iPhone でフレームを落とさないか。**探索の進み方・詰み防止・クリア可否が変わっていない**こと(体感)。

---

## 10. changelog(⚠ `index.html` を触るので必須)

```
py tools/add_changelog.py "<b>探索中、仲間が同時に動くように</b> — 1 人ずつ追いかけていた仲間が、いっせいに動いて付いてくる。"
```

---

## 11. 実装結果(2026-12-22 実装窓・branch `duet/20261221-200904`)

**承認どおり実装:** ①既定 ON(`?simulexplore=0` で今の 1 人ずつ)/ ②(あ)完全同時(ずらし 0)/ ③`exploreRallyToPlayer` も同時。

### コミット
- `47c7ed4` docs — 依頼書を承認済へ(+ `実装依頼書/README.md` の行)
- `246387c` feat — 本体(`index.html`)+ changelog 1 行
- `1e70483` test — `tools/verify_simul_explore.js`(素 14/14 + 負のコントロール 5 本)
- (本コミット)docs — 本 §11 と README の行を完了へ

### 実装の中身(§4 どおり)
- 新規 `simulExploreMode()`(既定 on・`?simulexplore=0` で off)/ `simulExploreEngaged()`(安全弁 `autoplay>1 && !__simulForce → false`)/ `simulExploreReplay(turns)`(= **完全同時**。全手番の全 move を `Promise.all` で同時起動。`__simulCollapse`/`autoplay>1` では壁時計を畳む)。`window.__simulExploreReplay` シームも追加。
- `exploreAllyTurn` / `exploreRallyToPlayer` を「**確定パス(今の電車順・`startTiles` スナップショットのまま 1 人ずつ論理を最終タイルへ + `slideAnim` の `__simulResolving` 分岐で from→to を控える)+ 再生パス(`simulExploreReplay` で重ねる)**」へ。engage しない(OFF / autoplay>1)ときは**今の直列ループを 1 バイトも変えない**。`exploreAllyTurnRunning` ラッチは確定+再生の両方を跨いで true のまま。
- ⭐ 戦闘 ATB の `simulReplay` は**流用せず**、探索専用の `simulExploreReplay` を新設した(`simulReplay` は `simulMode()`=`?simul` と side/beat のずらしに依存し、既定 OFF では空再生になるため)。共有の `slideAnim` の `__simulResolving` 分岐・`__simulCurTurn`/`__simulTurns`・`simulDeferFx` の型はそのまま流用。
- `apTryTravelCast` は確定パスの電車順で今どおり `await`(RNG/バフ/スロット消費点は不変)。

### §2-6 再測定(基準が依頼書の `94a8381` → 現 `7063248` へ動いた件・§11 で差分を記録)
- 名前での grep は依頼書どおり全一致(`exploreAllyTurn`/`exploreRallyToPlayer`/`exploreEnemyTurn`/`heroSlideOneTileExplore`/`allyAdvanceTowardPoint`/`apTryTravelCast`・`slideAnim`/`__simulResolving`/`__simulCurTurn`/`__simulTurns`/`simulReplay`/`simulEngaged`/`simulDeferFx`)。`simulexplore`/`simulExplore` は実装前 0 件(名前衝突なし)。
- **差分**: `7063248` で戦闘の `simulMode()` 既定が **OFF**(`?simul` 無し=順番制。`?simul=side` で ATB 風)に戻っていた。だが §2-5 の流用部品(`slideAnim` の `__simulResolving` 分岐・`__simulCurTurn`/`__simulTurns`・`simulReplay`・`simulDeferFx`・`simulEngaged` の型)は**すべて残存**し、戦闘の既定が OFF でも探索側から使える(探索は `?simul` と独立の `?simulexplore` + 専用 `simulExploreReplay` で動く)。→ 依頼書の設計をそのまま適用できた。

### 1 探索ターンの秒数(`measure_explore_turn.js`・廃坑 n0・素の速度・仲間 3 人)
| 指標 | OFF(`?simulexplore=0`) | ON(既定) |
|---|---|---|
| 仲間 follow バースト | **≈ 1,840ms** | **≈ 620ms**(≈ 0.34×) |
| 定常 1 探索ターン | **≈ 2,881ms** | **≈ 1,540ms**(≈ 0.53×) |
| 仲間どうしの開始のずれ | **≈ 680ms**(直列) | **0ms**(完全同時) |
| pageerror | 0 | 0 |

### 受入 `tools/verify_simul_explore.js`(port 9105 既定)
- **素 = 14/14 PASS**(0a-on/0a-off/0b/1a/1b/1c/1d/2a/2b/3a/3b/4a/4b/9a)。
- **負のコントロール 5 本**(各クリーンな状態で個別実行・予告どおり赤 → exit 0):`logicdrift`→(1a)赤 / `serialvisual`→(2a)赤 / `latchearly`→(1c)赤 / `novalve`→(4b)赤 / `orderswap`→(1d)赤。
- ⚠ 見せ方の観測アーム(2a/2b)は壁時計タイミングに依存し、**複数スイートを間髪入れず連続起動すると CPU 競合で rAF が詰まり maxConc がぶれる**。1 本ずつクリーンな状態(前の Chrome 終了後)で走らせること。
- ⚠ `index.html` は CRLF。負のコントロールの複数行アンカー(orderswap)は `applyMutation` が CRLF へ正規化して当てる。

### 非退行(既定 = simul ON で実行)
- 素速度(本丸): `driver_grid_p5` **103/103** / `probe_raider_a2_realplay` **12/12** / `probe_arcane_realplay` **exit 0**(魔力暴発ナレ+ボス到達・defeat は塔の重さで既知) / `probe_temple_a2_realplay` **5/5** / `probe_wreck_realplay` **7/7**。すべて pageerror 0。
- autoplay 系(安全弁で保護): `driver_trap_disarm` **44/44** / `driver_graph_arrows` **80/80**。
- **未実行**(計画窓が後で流す): `driver_graph_sce1` / `driver_grid_s2`(どちらも autoplay>1 = 安全弁で従来経路のため非退行の見込み)。

### 実機スクリーンショット
- 素の速度で仲間が同時に滑っている瞬間を 1 枚保存: `C:/Users/PC_User/AppData/Local/df-duet/logs/20261222-091227/simul_explore_together.png`(捕捉スクリプト同梱・repo 外)。

### 判断したこと
- `simulReplay` 流用 vs 専用 `simulExploreReplay` 新設 → **新設**を選んだ(理由は上記。完全同時=ずらし 0 が目的で、side/beat は探索に不要)。
- 負のコントロール `logicdrift` は当初 `ty+1` 歪めだったが A* が水平優先で同着になり空振り → **確定パスの target を自分の start へ(= 移動を取り消す)**歪めに変更し、着地・歩数の両方が確実にずれるようにした。
- (3a) の「敵は Promise.all のまま」は、当初ページ内 `fetch` で確認して負モードの `res.end(string)` 配信と相性が悪くハングしたため、**Node 側で配信ソースを直読み**する方式へ変更した。

### 残(実機/依頼者判断)
- §9 の実機での目視・体感(iPhone 実機でのフレーム落ち、扉の単線・狭通路での重なり、再生頭の一瞬のカクつき、道中詠唱の見せ場、置き去り救済の見え方)。

---

## 12. やらないこと

- ⛔ 追従先・経路・詰み防止の**計算や値**の変更(= 振る舞いを変えない)。`firstTileStep`/`getMoveLimit`/避け集合の論理不変。
- ⛔ 仲間の**本当の並列実行**(素朴な `Promise.all`)— §4-3 で却下(着地タイルが非一致になり素速度 probe が揺れる)。
- ⛔ `slideMs`/`postSleep`/`HERO_SLIDE_MS` 等の**速さの数値**の変更(重ねるだけ)。
- ⛔ `exploreEnemyTurn`(敵は既に同時)・`tickTowerMother`(塔の母は別系統)の変更。
- ⛔ カメラの変更(探索は元から主人公だけを追う)。
- ⛔ `dfCornerCheck`/`dfCornerChoice`/`tools/verify_corner_check.js`(別窓)。`tavern.html`/`world.html`/`audio.js`。セーブへの書き込み。
- ⛔ 新規アセット・新 SFX(見せ方の重ねだけ)。
- ⛔ 戦闘 ATB(`?simul`)側のロジック変更(探索は別スイッチ `?simulexplore`・別経路)。

---

## 13. `実装依頼書/README.md` へ足す行(承認時に起草窓が足す・戦闘行と同じ形・番号は振らない)

```
| — | [2026-12-21_simultaneous-explore-view.md](2026-12-21_simultaneous-explore-view.md) | **起草・承認待ち**(2026-12-21) | 0% | 探索フェーズの仲間追従を「全員同時に動いて見える」へ(既定 ON・`?simulexplore=0` で今の 1 人ずつ) = 追従先の計算は今のまま、見た目の滑りだけ重ねる(戦闘 ATB の探索版)。⭐ 敵は既に `exploreEnemyTurn` の `Promise.all` で同時 = 仲間をそれへ揃える。肝 = 仲間は電車方式の依存があるので素朴な並列は不可(罠 C 同型)→ **確定パス(今の電車順で論理を最終タイルへ + 滑りを記録)+ 再生パス(重ねる)**。⚠⚠ 戦闘と違い**素速度で走る検証がある**(realplay probe は安全弁の外)ので本丸は「論理バイト一致」(負のコントロール `logicdrift`)。実測 = 3 人で follow ≈ 1.86s(= 1 ターンの 64%)→ 同時化で ≈ 0.64s(1 ターン ≈ 2.88s → ≈ 1.66s)。撤退 `?simulexplore=0`。受入 `verify_simul_explore`。⛔ 番号は振らない(#120 以降の運用) |
```
