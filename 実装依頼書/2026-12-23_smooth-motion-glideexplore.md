# フェーズ③：探索も止まらずに歩く（動きを滑らかに・探索グライド）

- **起草**: 2026-12-23（計画窓・非対話） / **ステータス**: **起草・承認待ち**（2026-12-23）
- **出どころ**: 坂田さんの要望「探索は止まらずに走る」。承認済の順番の**③**（①戦闘グライド済 → ②速さ・待ち（`2026-12-23_smooth-motion-pace.md`）→ **③探索グライド（本依頼書）** → ④角丸め・向き補間）。
  - ⭐ これは開発会議 `dev-meetings/2026-12-22_smooth-motion.md` の**第5フェーズ（`?glideexplore`・積極版）の前倒し**。会議で「探索も止まらず歩く＝主人公の滑りと仲間の同時追従を**時間的に重ねる**」と方向・危険・検証の枠だけ置いた（計画書「第5フェーズ」節）。本依頼書はそれを `index.html` で名前で測り直して詰めたもの。
- **触るファイル**（予定・承認後に実装窓が名前で確定）:
  - `index.html`（`?glideexplore` の読み 1 関数・`heroSlideOneTileExplore` の手番構造で「主人公の**次の**滑りを仲間の**再生**と時間的に重ねる」口・探索の歩きの尺／間（`HERO_SLIDE_MS`・`HERO_POST_SLIDE_MS`・`TURN_PAUSE_TICKS`）の短縮・changelog 1 行）
  - `tools/measure_smooth_motion.js`（③の受入の目盛り＝「探索の谷 9→0 近く」「論理バイト一致」を足す＝**ゲーム変更とは別コミット**・§8）
  - 本依頼書 / `実装依頼書/README.md`（承認時に行を更新）
- ⛔ **触らないファイル / 触らない枝**:
  - **`dfCornerCheck` / `dfCornerChoice` まわり（CSS・JS）と `tools/verify_corner_check.js`**。読むのは可。§2-4 でぶつかる恐れを検討済（＝ぶつからない設計にする）。
  - `slideAnim` の **`window.__simulResolving` 枝**（確定パス）と、そこが控える **記録 `moves` / `dur`**（§2-3）。
  - 戦闘の移動 3 本（`playerAdvanceOneTile`・`allyAdvanceTowardPoint`※・`enemyAdvanceOneTile`）の**戦闘手番としての振る舞い**／`?glidewalk`（①）・`?pace`（②）・`?curve`（④）。
    - ※ `allyAdvanceTowardPoint` は探索でも使う（`exploreAllyTurn` が `steps:1` で呼ぶ）。③は**探索の呼び口の重ね方**を変えるだけで、`allyAdvanceTowardPoint` 本体・戦闘の呼び口は触らない。
  - `autoplay` の畳み分岐（`window.__autoplay`）・`aStar`・`cameraFollowTick`・乱数（`Math.random` / `d20` / `rollDiceDD`）・探索判定（`runRoomSearchCheck`）・罠（`runTrapDisarmCheck` / `checkTrapTrigger`）・遭遇開始の論理。
  - ⚠ `index.html` は全ページ共有ファイル。`git add .` 禁止・**ファイル単位 add**・`git diff --cached index.html` を読んでから commit。コーナーチェック／戦闘移動の hunk が混ざっていないことを必ず確認する。
- ⭐ **行番号は書かない**（別窓のコミットでずれる）。実装窓は着手前に **名前で** 測り直す（§2-7 のコマンド）。
- ⚠ ③は①②④とは**別スイッチ・別撤退**（`?glideexplore`）。

---

## 承認の前に決めてほしいこと（番号付き・各点だけ読めば分かる・多くて 4 つ）

> ⭐ すべて「おすすめ」を仮置きしてある。このまま承認なら、おすすめのとおり実装する。
> ⛔ 既定 ON（`?glideexplore=0` で従来へ）は会議で承認済み（判断点①＝依頼の目的）＝ここでは聞かない。

1. **重ねる深さ（主人公の歩きと仲間の追従をどこまで重ねるか）。**
   いま主人公は「1 タイル滑る → 仲間の同時追従（`exploreAllyTurn`）を**待つ** → 次へ」で、各タイルで止まる（実測 谷 9 / 1 タイルあたり停止 **778ms**・§2-2）。
   - **(あ) 主人公の次の滑りを、仲間の**再生パス**（`simulExploreReplay` の `Promise.all`）と完全に重ねる（おすすめ）** = 仲間が滑っている間に主人公も次のタイルへ進む＝止まらない。仲間の追従先の**計算**（確定パス＝電車順）は従来どおり待つ（ここは一瞬・論理の要）。
   - (い) 半分だけ重ねる = 主人公は仲間が**動き出したら**進む（再生の頭だけ重ねる）。安全寄りだが、まだ少し間が残る。
   おすすめ = **(あ) 再生と完全に重ねる**（＝「止まらず走る」を最もはっきり出す。危険は §2-3 の `__simulResolving` 非かち合いで封じる）。

2. **探索の歩きの速さ・間を、重ねと一緒に縮めるか。**
   止まりを消しても、1 タイルの滑りが `HERO_SLIDE_MS = 380ms`・着地後 `HERO_POST_SLIDE_MS`（④ ON で 80ms）・ターン休止 `TURN_PAUSE_TICKS = 12`（≈360ms）あると「ゆっくり連続歩行」になる。
   - **(あ) 歩きの尺・休止も詰める（おすすめ）** = `HERO_SLIDE_MS` 380→**260**（＝②の「速く歩く」思想と揃える・ただし探索は glide の巡航連結ではないので 0.22 秒まで詰めず中庸に）・`TURN_PAUSE_TICKS` 12→**4**（止まりが消えれば長い休止は不要）。走る感が出る。
   - (い) 止まりを消すだけ（尺・休止は据え置き）= 連続はするが「ゆっくり歩く」まま。最小リスク。
   おすすめ = **(あ)**。ただし速くしすぎると探索判定・遭遇開始の**間合い**が忙しくなるので、`HERO_SLIDE_MS` は 260 を下限の目安に（§2-4 の早送り・コマ飛び検出で裏取り）。

3. **一歩ごとの出来事（罠・扉・遭遇・宝・技能判定・判定パネル）が起きるタイルで、どうするか。**
   止まらず歩かせても、それらを**飛ばしたり前後させたりしてはいけない**（§2-5 で全数を洗い出した）。
   - **(あ) 出来事のあるタイルでは必ず止まる（おすすめ）** = そのタイルで `runRoomSearchCheck` / 罠 / 遭遇 / 判定パネル（`waitSkillCheckIdle`）が起きるなら、主人公はそこで**従来どおり止まって待つ**。glide（重ね）は「**何も起きない静かなタイルの仲間追従**」だけに効かせる。
   - (い) 出来事も重ねる = 判定パネルや罠の選択（`dfCornerChoice`）が開いている間も主人公が歩き続ける＝**地雷**（UI と論理が絡む・§2-4）。見送り。
   おすすめ = **(あ) 出来事のあるタイルは止まる**（glide は静かなタイルの追従だけ）。

4. **スイッチ名と既定。** おすすめ = **`?glideexplore`・既定 ON**（`?glideexplore=0` で今の「1 タイルごとに止まる探索」へ戻る）。会議の案どおり。①②④とは別々に戻せる。

⛔ 下は**聞かずに決めた**（会議で承認済み・既定が明らか・理由は §2）:
- **`__simulResolving` 枝・記録 `moves`/`dur` は 1 バイトも変えない**／主人公の生スライドを仲間の**確定**パスとかち合わせない（§2-3）。
- **一歩ごとの判定（`runRoomSearchCheck` / 罠 / 遭遇 / 扉 / 会話）の実行順・実行回数は不変**（§2-5）。
- **autoplay（全 verify/probe）・simul-explore の安全弁は従来どおり**（③は素速度の見た目だけ・§2-6）。
- **`dfCornerCheck` / `dfCornerChoice` / `verify_corner_check.js` は触らない**（§2-4）。

---

## 1. 目的

探索の歩きは、主人公が **1 タイル滑るたびに止まる**（実測 10 タイルで谷 9 回・1 タイルあたり停止 778ms・§2-2）。止まりの正体は ease（①④）ではなく**手番の構造**：`heroSlideOneTileExplore` が 1 タイル滑るたびに、中で仲間の同時追従（`exploreAllyTurn`）と敵の探索ターン（`exploreEnemyTurn`）を **`await`** し、さらに着地後の間＋ターン休止（≈360ms）を取ってから次へ行く。simul-explore（`246387c`・既定 ON）で**仲間の追従は全員同時**になったが、主人公自身は「1 タイル滑る → 仲間の同時追従を待つ → 次へ」の構造が残り、**主人公の歩きがタイルごとに止まる**。

③は**主人公の次の滑りを、仲間の同時追従（の再生）と時間的に重ねて**、探索も止まらず流れるようにする。**論理（誰がどのタイルへ着くか・探索判定・罠・遭遇の開始）は 1 ビットも変えず**、見た目の「いつ滑るか（＝止まるか）」だけを変える。

**ユーザー決定（会議 2026-12-22・承認済み）**:
- ③を**既定 ON**・スイッチ `?glideexplore`・**重ねる深さは完全に重ねる**（会議 判断点②＝積極版・本依頼書 判断点1あ）。
- ⭐ ③は**探索だけ**。戦闘の止まりは①（済）、速さ・待ちは②。

---

## 2. 着手前の実測（この窓が本番コードと実ファイルで確かめた事実・基準 HEAD `c1c35e7`）

⭐ **この節が依頼書の価値の大半。** 数値には出所を、コマンドはそのまま貼る。

### 2-1. 探索 1 タイルの手番構造（全数・`heroSlideOneTileExplore` を名前で読んだ）

`heroSlideOneTileExplore(wp, oldPlayerTile)` の中身は次の順（実読み・`heroSliding` ガードで多重起動しない）:

| 順 | 起きること | 名前 | ③で飛ばす？ |
|---|---|---|---|
| 1 | 向き（左右）更新 | `facing` | 不変 |
| 2 | **1 タイル滑る** | `await slideAnim(..., HERO_SLIDE_MS)`（glide 無し＝従来 ease） | 尺短縮（判断点2）・**重ねる起点はここ** |
| 3 | `heroPath.shift` / 訪問履歴 push | — | 不変 |
| 4 | **探索判定（1 部屋 1 ロール）** | `runRoomSearchCheck()` | **飛ばさない**（§2-5） |
| 5 | **罠解除** | `runTrapDisarmCheck()`（開くと `dfCornerChoice` の器・§2-4） | **飛ばさない** |
| 6 | **罠の発動** | `checkTrapTrigger()` | **飛ばさない** |
| 7 | **判定・選択・開錠が閉じるまで待つ** | `await waitSkillCheckIdle()`（`skillCheckActive` を 40ms おきに見る） | **飛ばさない**（出来事のあるタイルは止まる・判断点3あ） |
| 8 | **仲間の同時追従** | `await exploreAllyTurn(oldPlayerTile)`（simul-explore＝確定＋再生） | **重ねる対象**（§2-3） |
| 9 | 敵の探索ターン | `await exploreEnemyTurn()`（`Promise.all`・chase/search の敵だけ） | 重ねる対象（任意） |
| 10 | 罠の再発動 | `checkTrapTrigger()` | **飛ばさない** |
| 11 | **着地後の間** | `await sleepMs(postSlideMs(HERO_POST_SLIDE_MS))`（④ ON で 80ms） | 尺短縮（判断点2） |
| 12 | ターン休止 | `heroTurnPause = TURN_PAUSE_TICKS`（12 ≈ 360ms・次の滑りまでの間） | 短縮（判断点2） |

- ⭐⭐⭐ **止まりの正体は 8（仲間追従）＋11（間）＋12（休止）**。主人公は 2 で滑ったあと、8 で仲間の追従を `await` して**止まり**、11/12 でさらに間を置いてから次の 2 へ進む。③は **主人公の「次の 2（滑り）」を、前タイルの「8 の再生」と時間的に重ねる**。
- **呼び口は 1 か所**: `heroSlideOneTileExplore(wp, oldPlayerTile)` は `heroAI`（30ms の `moveEnemies` tick）の中の `if (heroPath.length > 0)` から呼ばれる（fire-and-forget・`heroSliding` ガード）。`heroAI` は `heroSliding` 中・`exploreAllyTurnRunning` 中・`heroTurnPause>0` 中は前進を出さない＝**今は 1 タイルずつ直列**。

### 2-2. 現状の探索の歩きの実測（`measure_smooth_motion.js`・2026-12-23）

`sampleExplore`（本番 `heroSlideOneTileExplore` を L 字パスへ本番 timing で駆動）:

| 計測（探索・10 タイル L 字・主人公） | 現状値 |
|---|---|
| 止まりの谷 `stop_valleys` | **9**（＝タイル境界ごとに速さ 0 へ） |
| 1 タイルあたりの停止 `dwell_ms` | **778ms** |
| ピーク速さ `vmax` | 0.449 px/ms |
| 距離 `span` / 直角 `turns` | 692px / 1 |
| 境界の jerk | 0.051 |

- 補助（`sampleExploreStep`＝`allyAdvanceTowardPoint {steps:1}` を 5 回・仲間追従の素性）: 谷 4・dwell ≈168-175・span 480。
- 定数の実読み: `HERO_SLIDE_MS = 380` / `HERO_POST_SLIDE_MS = 120`（④ ON で 80）/ `TURN_PAUSE_TICKS = 12`。
- simul-explore の効果（MEMORY `project_simul_explore_view`・関連 `2026-12-21_simultaneous-explore-view.md`）: 3 人で仲間追従 ≈1.86s（1 ターンの 64%）→ 同時化で ≈0.62s（1 ターン ≈2.88s → ≈1.66s）。**仲間が同時に動くようにはなったが、主人公はまだ各タイルで待って止まる**（谷 9 が残っている）。

### 2-3. ⚠⚠⚠ 設計上の罠 — `__simulResolving` の非かち合い／`sleepMs` を消さない

**最大の危険**（会議第2ラウンドで「本物の地雷」と指摘）: `slideAnim` は `window.__simulResolving`（グローバル）が true の間、移動を**即最終位置へスナップ**して記録に控える（確定パス）。`exploreAllyTurn` は **確定パス（`__simulResolving=true` で電車順に論理確定）→ 再生パス（`__simulResolving=false` にして `simulExploreReplay` の `Promise.all` で滑りを重ねる）**の 2 段（§2-1 の 8・コード実読み `exploreAllyTurn` / `simulExploreReplay`）。

- ⛔ **主人公の生スライドを、仲間の「確定パス」（`__simulResolving=true` の窓）とかち合わせない。** かち合うと主人公まで `toX,toY` へ瞬間移動する。確定パスは電車順の計算で**一瞬**（`slideAnim` が同期で `setPos` するだけ・`sleepMs` は `setTimeout(0)`）なので、主人公の滑りは**仲間の「再生パス」（`__simulResolving=false`）とだけ重ねる**。
- ⛔ `slideAnim` の `if (window.__simulResolving) { setPos(toX,toY); …moves.push(…) … }` と記録 `moves`/`dur` は**1 バイトも変えない**。
- ⚠ **`sleepMs` を消さない**（①§12 訂正の教訓・②依頼書 §2-3 と同根）: 待ちを「呼び出しごと飛ばす」と `await`（マクロタスク）の回数が変わり、素速度 probe（`verify_simul_explore` の素アーム・realplay）で結果がぶれうる。③は待ちの**値を小さくする**か**重ねる順序を変える**だけで、`await sleepMs(...)` の**呼び出しは保つ**（0ms でも呼ぶ）。
- この罠の機械検査 = §8 の負のコントロール `confirmrace`（主人公の滑りを仲間の**確定**パスと重ねて論理をずらす）→ `verify_simul_explore` の論理バイト一致／着地タイルが**赤**。

### 2-4. `dfCornerCheck` / `dfCornerChoice` との関係（ぶつかる恐れの検討・結論＝ぶつからない設計）

- `dfCornerCheck`（技能判定パネルの左上小型化 CSS）・`dfCornerChoice`（罠の選択の器の左上小型化 CSS・`runTrapDisarmCheck` が開閉時に body へ付け外し）・`verify_corner_check.js` は**別領域**。③は**開かない**。
- **ぶつかる恐れ**: ③が「止まらず歩く」を**出来事のあるタイルにも効かせる**と、判定パネル／罠の選択（`dfCornerChoice`）が開いている最中に主人公が歩き続け、`waitSkillCheckIdle`（§2-1 の 7）を素通りして UI と論理が絡む。
- **結論（ぶつからない設計）**: 判断点3(あ)＝**出来事のあるタイルでは必ず止まる**。glide（重ね）は **`skillCheckActive` が false・罠の選択が開いていない・遭遇が始まっていない「静かなタイル」の仲間追従**だけに効かせる。`waitSkillCheckIdle` の `await` は**残す**（§2-1 の 7 を飛ばさない）。これで `dfCornerCheck`/`dfCornerChoice` の CSS・JS には一切触れず、パネル／選択が出ている間は従来どおり止まる。§8 の負のコントロール `skipcheck` で「判定中も歩く」改悪が赤になることを機械検査する。

### 2-5. 一歩ごとの出来事の全数（飛ばさない・遅らせない）

`heroSlideOneTileExplore`（§2-1）＋ 探索の tick（`moveEnemies` → `heroAI` / `checkCoinPickup` / `checkAutoChestPickup` / `checkDungeonClear`）で、1 タイルごとに起きうること（名前で確認）:

| 出来事 | 名前 | ③での扱い |
|---|---|---|
| 探索判定（知覚＝罠 / 捜査＝宝箱・ミミック・1 部屋 1 ロール） | `runRoomSearchCheck`（判定成立で `skillCheckActive`＝パネル） | タイルで起きる＝**止まる**（判断点3あ・`waitSkillCheckIdle` を残す） |
| 罠の解除（選択ダイアログ） | `runTrapDisarmCheck`（`dfCornerChoice` の器） | **止まる**（§2-4） |
| 罠の発動 | `checkTrapTrigger`（滑りの前後 2 か所） | 実行順・回数**不変** |
| 遭遇の開始 | `heroAI` の `findNearestAliveEnemy` → 射程内で停止・`tryStartEncounter`（`encounterActive`） | 戦闘に入る＝探索の歩きは止まる（`exploreAllyTurn` 冒頭が `encounterActive` で return） |
| 宝・金貨の回収 | `checkCoinPickup` / `checkAutoChestPickup`（tick 側） | tick で毎フレーム・③は触らない |
| 扉／ノードの遷移 | `heroAI` の `nodeGateReached`（400ms tick が async 遷移を拾う） | **不変**（③は同期の滑り重ねだけ・遷移には触れない） |
| ボス部屋到達ナレ | `narrate("boss_room_enter")` / `tryArcaneSurgeNarration` | `narrationHold` 中は `heroAI` が前進を出さない＝止まる（不変） |
| カメラ追従 | `cameraFollowTick`（独立 rAF・指数平滑） | 触らない（既に滑らか） |

- ⭐ ③は **8（静かなタイルの仲間追従）の重ね**だけ。4〜7・10（判定・罠・遭遇・判定パネル待ち）と 11 前後の `checkTrapTrigger` の**実行順・実行回数は変えない**。「静かなタイル」＝ 4〜7 が何も開かず・遭遇も始まらないタイル、のときだけ主人公の次の滑りを仲間の再生と重ねる。

### 2-6. ②（速さ・待ち）との関係 — 別々に効く／速さの「値」は揃えうる

- ②（`?pace`）は**戦闘だけ**（`GLIDE_CRUISE_PXMS` の巡航と戦闘の `sleepMs`）。③は**探索だけ**（`HERO_SLIDE_MS`・`TURN_PAUSE_TICKS`・仲間追従の重ね）。**別スイッチ・別経路**＝一緒に効かせても独立に戻せる。
- ③の判断点2(あ)で探索の歩きを速くするなら、②の「0.22 秒/マス」思想と**値を揃える**とプレイ感が統一される（探索 `HERO_SLIDE_MS` 380→260 は中庸・探索は glide の巡航連結ではないので 0.22 秒まで詰めない）。だが**コードは別**（③が探索の定数を持つ）。
- ②が未承認・未実装でも③は単独で動く（依存なし）。順番（②→③）は体感の積み上げのためで、技術的依存ではない。

### 2-7. 再測定コマンド（実装窓が名前で測り直す）

```
grep -n "async function heroSlideOneTileExplore\|await exploreAllyTurn\|await waitSkillCheckIdle\|heroTurnPause = TURN_PAUSE_TICKS" index.html
grep -n "const HERO_SLIDE_MS\|const HERO_POST_SLIDE_MS\|const TURN_PAUSE_TICKS" index.html
grep -n "async function exploreAllyTurn\|async function simulExploreReplay\|__simulResolving" index.html
grep -n "runRoomSearchCheck()\|runTrapDisarmCheck()\|checkTrapTrigger()" index.html   # 一歩ごとの出来事
grep -n "dfCornerChoice\|skillCheckActive" index.html                                 # ぶつからない確認
# 前後の計測（本体の外・PNG と JSON を logs へ）:
node tools/measure_smooth_motion.js --port 9181
```

### 2-8. changelog の要否

`scripts/hooks/check_changelog.py` の `GAME_LOGIC` = `("index.html","tavern.html","audio.js")`。本チケットの**本体コミットは `index.html` を触る → changelog 必須**。プレイヤーに見える変化が実在する（探索で止まらず走る）＝嘘要約でないので正当に書ける（§10）。※ `tools/measure_smooth_motion.js` の編集コミット・本依頼書・README はトリガー外。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `index.html` | ① `?glideexplore` の読み（関数 1 本・既定 ON・§4）／ ② `heroSlideOneTileExplore` の手番構造で「**静かなタイルのとき**、前タイルの `exploreAllyTurn`（の再生）の完了を `await` せず、主人公の次の滑りと**時間的に重ねる**」口（§5・§2-3 の非かち合いを守る）／ ③ （判断点2あ）探索の尺・休止 `HERO_SLIDE_MS` 380→260・`TURN_PAUSE_TICKS` 12→4 を `?glideexplore` で分岐／ ④ changelog 1 行 |
| `tools/measure_smooth_motion.js` | ③の受入の目盛り（探索の `stop_valleys` が glide ON で 9→0 近く・論理バイト一致・早送り検出）を足す＝**ゲーム変更とは別コミット**（§8） |
| 本依頼書 / `実装依頼書/README.md` | 承認時に行を更新（§13 に行の文面） |

⛔ `__simulResolving` 枝・記録 `moves`/`dur`・戦闘の移動 3 本の戦闘手番・`?glidewalk`/`?pace`/`?curve`・`autoplay` の畳み・`aStar`・`cameraFollowTick`・乱数・探索判定／罠／遭遇の論理は**動かさない**。
⛔ **`sleepMs` / `await` の呼び出しを消さない**（§2-3）。`waitSkillCheckIdle` の `await` を残す（§2-4）。
⛔ `dfCornerCheck` / `dfCornerChoice` / `verify_corner_check.js` は開かない（§2-4）。

---

## 4. STEP1 — `?glideexplore` の読み（作法）

`const` に畳まず関数に（TDZ 回避・try/catch・ページ内完結・既定 ON）。

```js
function glideExploreMode() {            // "off" | "on"
  try { return new URLSearchParams(location.search).get("glideexplore") === "0" ? "off" : "on"; }
  catch (e) { return "on"; }             // 既定 ON（判断点4＝会議で承認済み）
}
// 探索の歩きの尺・休止（判断点2あ）。?glideexplore=0 で従来値へ。
function heroSlideMs()   { return glideExploreMode() === "on" ? 260 : 380; }   // HERO_SLIDE_MS の代わりに読む
function heroTurnPauseTicks() { return glideExploreMode() === "on" ? 4 : TURN_PAUSE_TICKS; }
```

## 5. STEP2 — 主人公の滑りを仲間の「再生」と重ねる（§2-3 の非かち合いを守る）

> ⚠ ここは**第5フェーズ＝要・重検証**。per-tile の重ね合わせの具体（主人公の滑り起動のタイミング・再生パスとの時間窓の合わせ方・確定パスとの非かち合いの保証）は、実装窓が `index.html` を名前で測り直して詰める。下は**方向と枠**。

考え方（実読みの手番構造 §2-1 に沿う）:
- `exploreAllyTurn` は内部で **確定パス（`__simulResolving=true`・電車順で論理を最終タイルへ・一瞬）→ 再生パス（`__simulResolving=false`・`simulExploreReplay` の `Promise.all`）** を順に通す（`finally` で `await simulExploreReplay`）。
- ③は「**静かなタイル**（§2-4・判定／罠／遭遇が起きていない）」のとき、`heroSlideOneTileExplore` の 8（`await exploreAllyTurn`）を次のように変える:
  - **確定パス（論理を最終タイルへ置く・電車順）は従来どおり `await`**（一瞬・論理の要・ここで主人公を動かさない＝`__simulResolving=true` の窓では主人公の生スライドを起こさない）。
  - **再生パス（`simulExploreReplay`）は `await` せず走らせ、その Promise を主人公の次の滑りと `Promise.all` で重ねる**（＝主人公は仲間が滑っている間に次のタイルへ）。
- 実装の形の案（どちらでもよい・受入 §8 は形に依らず「谷 9→0」「論理バイト一致」で縛る）:
  - (形A) `exploreAllyTurn` に「再生の Promise を**返す**（await しない）」モードを足し、`heroSlideOneTileExplore` が `const followPromise = exploreAllyTurn(...); /* 主人公の次の滑り */ await Promise.all([followPromise, heroNextSlide])` で重ねる。
  - (形B) `heroAI` の前進ゲート（`exploreAllyTurnRunning` 中は前進しない）を「**再生中は前進を許す**（確定中は許さない）」へ緩め、次の滑りが自然に重なるようにする。
- ⛔ `__simulResolving` が true の間（仲間の確定パス）は主人公の `slideAnim` を**起こさない**（§2-3 の罠）。重ねるのは `__simulResolving=false` の再生窓だけ。
- ⛔ 出来事のあるタイル（§2-5）では重ねず従来どおり `await`（止まる・判断点3あ）。`waitSkillCheckIdle` の `await` は残す。

## 6. STEP3 — 探索の尺・休止を詰める（判断点2・`?glideexplore=0` で従来へ）

- `heroSlideOneTileExplore` の `slideAnim(..., HERO_SLIDE_MS)` を `slideAnim(..., heroSlideMs())` に（380→260・④ の ease はそのまま乗る）。
- `heroTurnPause = TURN_PAUSE_TICKS` を `heroTurnPause = heroTurnPauseTicks()` に（12→4）。
- `await sleepMs(postSlideMs(HERO_POST_SLIDE_MS))`（§2-1 の 11）は**呼び出しを残す**（§2-3）。`?glideexplore` ON でさらに詰めるなら `Math.max(0, …)` の床付きで値だけ小さく（任意）。

---

## 7. 撤退スイッチ

- **`?glideexplore=0`** … 探索が**1 タイルごとに止まる**従来（主人公は仲間の同時追従を待ってから次へ・尺 380・休止 12）へ戻る。
- 既定（クエリ無し）= **ON**（判断点4＝会議で承認済み）。
- ⚠ 判定位置 = `index.html` 内で完結。ページ遷移はまたがない（探索は index.html 内）。セーブには一切書かない（見せ方だけ）。
- ⚠ `?glideexplore` は `?glidewalk`（①）・`?pace`（②）・`?curve`（④）と**独立**。`?simulexplore=0`（仲間の同時追従そのもの）とも別口（③は simul-explore の**上に乗る**・§2-6）。

---

## 8. 受入条件 — `tools/measure_smooth_motion.js`（**探索 glide 腕を足す**・計測専用・別コミット）

**方針**: ③は**探索の主人公の止まりの谷を消す**。本丸は「谷が消えた（見た目）」と「論理がバイト一致（`verify_simul_explore` が緑のまま）」の 2 つ。既存の curve④/glide①/pace② 節は**消さず残す**。

### ⚠ 計測機構（足す目盛り）
- **探索 glide 腕**: `sampleExplore`（本番 `heroSlideOneTileExplore` を L 字で駆動）を `?glideexplore`（既定 ON）vs `?glideexplore=0` で測り、主人公の `stop_valleys`・`dwell`・`turn_ms`・**最大 1 フレーム跳び**を比べる。
- **論理バイト一致**: `verify_simul_explore.js`（別ツール）を安全弁の外（素アーム）で回し、仲間の着地タイル・`firstTileStep` 呼び回数・手番順が ON/OFF で不変であることを確認（③の本丸）。

### §e0 装置（先に母集団を確かめる）
- **(e0a)** 探索サンプルが取れている（`samples.length>0`・`span>0`・L 字パスが置けた）。
- **(e0b)** `glideExploreMode` / `heroSlideMs` / 重ねの口（`exploreAllyTurn` の再生を await しない分岐）が**実ファイルに在る**（アンカー文字列を index.html から拾う）。

### §e1 ③の効き（glide ON＝既定）
- **(e1a)** 探索・主人公の `stop_valleys` **ON ≤ 1**（OFF＝9）＝止まりが消えた（③の主指標）。**2 経路で突き合わせる**: 谷のカウントと、速さが `vmax×0.3` を連続で下回る回数。
- **(e1b)** `dwell_ms` ON **< OFF**（1 タイルあたりの停止が縮んだ）／`turn_ms`（10 タイル移動の実時間）ON < OFF。

### §e2 早送りに見えない（上限）
- **(e2a)** ON の**最大 1 フレーム跳び < 16px**（止まりを消しても仲間追従と重ねたときワープしていない・`probe_enc_glide` と同じ考え方）。
- **(e2b)** ON の `vmax ≤ OFF × 1.2`（判断点2あ で尺 380→260 にすると素直に ×1.46 まで上がりうる＝「探索は少し速く歩く」を許す。早送り判定は**跳び**で見る＝e2a を主に）。※ この帯は判断点2 の値しだい。承認値で基準を確定する。

### §e3 恒等（論理不変・③が壊さない量・本丸）
- **(e3a)** `verify_simul_explore` 素 **14/14** が glide ON で**緑のまま**（仲間の着地タイル・手番順・`firstTileStep` 呼び回数が不変＝「誰がどのタイルへ」不変）。
- **(e3b)** 探索判定・罠・遭遇の**発火回数**が ON/OFF で一致（出来事を飛ばしていない・§2-5）。※ 計測が拾えないなら realplay probe（`probe_raider_a2_realplay` 等）の非退行で代替。

### ⛔ 測らないこと
- 「ちょうど良い探索の速さ」の好み（尺 260/300・休止 4/6・重ねの深さ 完全/半分）＝目と手で動かす余地（§9）。

### 負のコントロール（`--negative` で道具に内蔵。赤くならなければ exit 1）
| 変異 | 注入する欠陥 | 赤くなるべき節 |
|---|---|---|
| `keepstop` | glide ON でも 8（仲間追従）を従来どおり `await`（重ねない） | (e1a)（谷が 9 のまま） |
| **`confirmrace`**（§2-3 の罠） | 主人公の滑りを仲間の**確定**パス（`__simulResolving=true`）と重ねて論理をずらす | (e3a)（`verify_simul_explore` が赤＝着地タイル・手番順がずれる） |
| **`skipcheck`**（§2-4 の罠） | 出来事のあるタイルでも重ねる（`waitSkillCheckIdle` を飛ばす・判定中も歩く） | (e3b)（判定/遭遇の発火回数がずれる）＋ realplay probe が赤 |
| `callskip` | 待ちを値でなく呼び出し削除（§2-3 の①§12 同根） | `verify_simul_explore` の素アームが赤（await 回数が変わり結果ぶれ） |

⭐ **§2-3 の罠 = `confirmrace`・§2-4 の罠 = `skipcheck`** を必ず当てる（論理をずらす重ね方／出来事を飛ばす重ね方が赤になることの機械検査）。本丸は `verify_simul_explore.js --negative` 側。

### 既存 golden の非退行（実装後に必ず・既定＝`?glideexplore` ON で走らせる。基準は 2026-12-23 時点）
③は探索の見た目の「いつ滑るか」だけ＝論理不変なので緑のはず:
- **`verify_simul_explore`** 素 **14/14** ＋ `--negative` **5/5**（③の本丸。⚠ 2a/2b は壁時計依存＝**1 本ずつクリーンに起動**。連続起動は protocolTimeout になるので単独再実行）。
- **`driver_grid_p5`** **103/103**（autoplay 無し・盤面凍結＝幾何直読み＝timing 無関係）。
- 素速度 realplay: **`probe_raider_a2_realplay`** 12/12 / **`probe_temple_a2_realplay`** 5/5 / **`probe_wreck_realplay`** 7/7（探索の判定・遭遇の論理が不変）。
- autoplay 系: **`driver_graph_arrows`** 80/80 / **`driver_trap_disarm`** 44/44。
- **`verify_corner_check`** **20/20**（⛔触らない領域の非退行・§2-4）。
- **`measure_smooth_motion`** の既存 curve④/glide①/pace② 節は緑維持（⚠ §1a は④由来の壁時計ゆらぎで稀に赤＝③と無関係・①§12 判断#4）。

⚠ 基準値は 2026-12-23 時点。**走らせて違ったら期待値を書き換える前に理由を突き止める**（別窓のコミットで動くことがある）。

---

## 9. 実機/実感の確認（ここが本当の受入）

⚠ ローカルは http 起動が必須。素の速度（`?autoplay` なし）で:
- 探索で主人公が**止まらず歩き、仲間も一緒についてくる**か（谷が消えたか）。
- **早送り・コマ飛びに見えないか**（止まりを消して仲間追従と重ねたときにワープが出ていないか・§8 e2a）。
- **罠・扉・遭遇・宝・技能判定・判定パネルがちゃんと起きるか**（飛ばしていないか・§2-5）。出来事のあるタイルで止まるのが不自然でないか（判断点3）。
- `?glideexplore=0` で今の「1 タイルごとに止まる探索」へ戻るか。`?simulexplore=0`（仲間の同時追従そのもの）との関係が期待どおりか。
- iPhone でフレームを落とさないか・ピクセル絵がにじまないか。
- 尺 260 か 300 か・休止 4 か 6 か・重ねの深さ 完全/半分＝**目と手で好みを決める余地**（§8 で縛らない）。

---

## 10. changelog（⚠ `index.html` を触るので必須・**本体コミットで**）

```
py tools/add_changelog.py "<b>探索で止まらずに歩くように</b> — ダンジョンの探索で主人公が1マスごとに止まらず、仲間と一緒に続けて歩くようにした（?glideexplore=0 で元へ）。"
```
※ `tools/measure_smooth_motion.js` だけのコミット・本依頼書・README はトリガー外（changelog 不要）。

---

## 11. やらないこと

- ⛔ **①（戦闘グライド・`?glidewalk`・済）／②（速さ・待ち・`?pace`）／④（角丸め・向き補間・`?cornerglide`/`?walkbob`）** = それぞれ別フェーズ・別依頼書。③は**探索の止まりを消す**だけ。
- ⛔ 戦闘の移動 3 本の戦闘手番としての振る舞い・戦闘の `sleepMs`（②の領分）の変更。
- ⛔ `simul-explore`（仲間の同時追従そのもの・`?simulexplore`）の計算・確定パス・記録 `moves`/`dur` の変更（③はその**上に乗る**だけ）。
- ⛔ 探索判定（`runRoomSearchCheck`）・罠（`runTrapDisarmCheck`/`checkTrapTrigger`）・遭遇開始・扉遷移の**論理**の変更／`waitSkillCheckIdle` の `await` 削除（§2-4/§2-5）。
- ⛔ `__simulResolving` 枝・`autoplay` の畳み・`aStar`・`cameraFollowTick`・乱数の変更／`sleepMs`・`await` の呼び出し削除（§2-3）。
- ⛔ `dfCornerCheck` / `dfCornerChoice` / `verify_corner_check.js`（別領域・§2-4）。新規アセット・新 SFX。
- ⛔ **`実装依頼書/README.md` への行追加**は承認時に行う（§13 に文面）。

---

## 12. 実装結果

（実装窓が埋める）

---

## 13. `実装依頼書/README.md` へ足す行（承認時に反映）

```
| — | [2026-12-23_smooth-motion-glideexplore.md](2026-12-23_smooth-motion-glideexplore.md) | **起草・承認待ち**(2026-12-23) | 0% | 動きを滑らかに・フェーズ③（坂田さんの③＝会議の第5フェーズ前倒し）= 探索で主人公が**止まらず歩く**。実測 = 探索 10 タイルで止まりの谷 9・1 タイルあたり停止 778ms。止まりの正体は手番構造（`heroSlideOneTileExplore` が 1 タイルごとに `await exploreAllyTurn`＋間＋休止）。③は主人公の次の滑りを**仲間の再生パス（simul-explore の `Promise.all`）と時間的に重ねる**＋尺 `HERO_SLIDE_MS` 380→260・休止 `TURN_PAUSE_TICKS` 12→4。⭐ **`__simulResolving`（確定パス）とはかち合わせない・記録 `moves`/`dur` 不変**（負のコントロール `confirmrace`）。⭐ 出来事のあるタイル（罠・扉・遭遇・宝・技能判定・判定パネル `waitSkillCheckIdle`）は**止まる**＝重ねは静かなタイルの追従だけ（負のコントロール `skipcheck`）。`sleepMs`/`await` の呼び出しは消さない（①§12 の教訓）。撤退 `?glideexplore=0`・既定 ON（会議で承認済み）・①②④と独立・`?simulexplore` の上に乗る。受入 = `measure_smooth_motion.js` に探索 glide 腕を足して「谷 9→0」＋ `verify_simul_explore` 14/14 緑（論理バイト一致＝本丸）＋ realplay/`driver_grid_p5`/`verify_corner_check` 非退行。⛔ `dfCornerCheck`/`dfCornerChoice`/`verify_corner_check.js`・探索判定/罠/遭遇の論理は触らない。開発計画書 `dev-meetings/2026-12-22_smooth-motion.md` の第5フェーズの前倒し。⛔ 番号は振らない(#120 以降の運用) |
```
