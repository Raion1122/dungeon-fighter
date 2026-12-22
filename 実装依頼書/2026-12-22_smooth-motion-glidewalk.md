# フェーズ①：止まらずに続けて歩く(戦闘)（動きを滑らかに・2 枚目）

- **起草**: 2026-12-22(計画窓) / **ステータス**: **承認済(2026-12-22・おすすめのまま)**
- **出どころ**: 開発計画書 `dev-meetings/2026-12-22_smooth-motion.md`（4 案・承認済 2026-12-22／順番 ④→①→②→③ → 第5フェーズ）の**フェーズ2＝①**。1 フェーズ＝依頼書 1 枚（計 5 枚）の**2 枚目**。1 枚目のフェーズ④は **main `7094051`** で入った（`実装依頼書/2026-12-22_smooth-motion-ease.md` §12）。
- **触るファイル**（予定・承認後に実装窓が名前で確定）:
  - `index.html`（`?glidewalk` の読み 1 関数・`slideAnim` に**グライド・ヒント**の 1 引数・戦闘移動 3 本 `playerAdvanceOneTile` / `allyAdvanceTowardPoint` / `enemyAdvanceOneTile` の **for ループ**で「次も同方向なら途中の `sleepMs(postSlideMs(...))` を飛ばし、巡航で通す」・巡航速度の新定数 1 つ・changelog 1 行）
  - `tools/measure_smooth_motion.js`（①の受入の目盛り＝「glide 腕」を足す＝**ゲーム変更とは別コミット**・§8）
  - 本依頼書 / `実装依頼書/README.md`（承認時に行を更新）
- ⛔ **触らないファイル / 触らない枝**:
  - `index.html` の **`dfCornerCheck` / `dfCornerChoice` まわり**（技能判定パネル／罠の選択の器のコーナー配置 CSS・JS）と **`tools/verify_corner_check.js`**。読むのは可。本チケットの作業範囲には**入れない**。
  - **探索の歩きの関数**＝`heroSlideOneTileExplore`・`exploreAllyTurn`・`exploreRallyToPlayer`・`exploreMoveEnemyOneTile`・`exploreEnemyTurn`。①は**戦闘の移動だけ**。探索は**第5フェーズ**（`?glideexplore`・5 枚目）で別に扱う。
  - `slideAnim` の **`window.__simulResolving` 枝**（確定パス）は**1 バイトも変えない**（§2-2）。
  - ⚠ `index.html` は全ページ共有ファイル。`git add .` 禁止・**ファイル単位 add**・`git diff --cached index.html` を読んでから commit。コーナーチェックや探索関数の hunk が混ざっていないことを必ず確認する。
- ⭐ **行番号は書かない**（別窓のコミットでずれる）。実装窓は着手前に **名前で** 測り直す（§2-7 のコマンド）。
- ⚠ ①は④とは**別スイッチ・別撤退**。④（`?curve`）の実機の体感はまだ坂田さんから聞けていないので、①（`?glidewalk`）は④と**独立に戻せる**ように作る（§2-4 の 4 通りの組み合わせ表を守る）。

---

## 承認の前に決めてほしいこと（番号付き・各点だけ読めば分かる・多くて 3 つ）

> ⭐ すべて「おすすめ」を仮置きしてある。このまま承認なら、おすすめのとおり実装する。
> ⛔ 既定 ON（`?glidewalk=0` で従来へ）と、巡航速度は「今の速さに合わせる」は**計画書で承認済み**（判断点①・③）＝ここでは聞かない（§承認済・§2-6）。

1. **方向が変わるタイル（＝角）で一度止めるか。**
   直線を続けて歩くあいだは巡航で通すが、`firstTileStep` が経路を曲げる（右→下 など）タイルをどう扱うか。
   - **(あ) 角では一度止める（おすすめ）** = 同じ向きに続く**直線だけ**をグライドし、向きが変わるタイルでは従来どおり着地して「間」を取る。角の見た目の丸めは**フェーズ②（`?cornerglide`）の担当**なので、①は直線に専念し②と喧嘩しない。
   - (い) 角でも止めない = 曲がりながら流す。角の処理が②と二重になり、論理（`facing` の切替・経路の読み）とも絡むため**地雷が増える**。
   おすすめ = **(あ) 角では一度止める**（①＝直線の連続化に限定。角は②）。

2. **グライドを効かせる対象（戦闘移動 3 本すべて／味方側だけ）。**
   - **(あ) 3 本すべて（主人公・仲間・敵）（おすすめ）** = 主人公も仲間も敵も同じように止まらず歩く。敵だけ 1 タイルずつ止まると「敵が遅い」ように見え、カイティングの体感（`driver_grid_p5` 2d「敵は主人公より遅くない」）がちぐはぐになる。
   - (い) 味方側（主人公・仲間）だけ = 敵は従来どおり止まる。
   おすすめ = **(あ) 3 本すべて**（止まり方をそろえる）。

3. **グライド走行の最後（実際に止まるタイル）の「着地後の間」。**
   直線の**途中**のタイルの間（`sleepMs`）は①で飛ばす。では走行の**末尾**（目標に隣接して本当に止まる所）の間はどうするか。
   - **(あ) ④の `postSlideMs`（既定 80ms・`?curve=0` では 120ms）をそのまま残す（おすすめ）** = 実際に止まる所では④のやわらかい「間」を尊重する。飛ばすのは**途中のタイルだけ**。
   - (い) 末尾も 0 にして完全に流し切る = きびきびするが、着地の余韻が消えて次の手番（攻撃）に急に見える。
   おすすめ = **(あ) ④の間を末尾に残す**（途中だけ 0）。

⛔ 下は**聞かずに決めた**（計画書で承認済み・既定が明らか。理由は §2・§承認済）:
- **既定 ON**（`?glidewalk=0` で従来）＝計画書 判断点①（承認済）。
- **巡航速度は「今の速さに合わせる」**＝計画書 判断点③（承認済）。実装は「1 タイルを渡る速さ（＝現行のピーク速度）を**上限**に、試作の **0.30 px/ms** を目安に、`measure` の `vmax(glide) ≤ 現行OFF×1.1` を満たすよう実測で合わせる」（§2-6）。= 連続で歩いても**どの瞬間も今より速くは動かない**。
- **スイッチ名は `?glidewalk`**＝計画書 判断点④（承認済）。
- **`slideAnim` の `__simulResolving` 枝は 1 バイトも変えない**／**探索の歩きの関数は触らない**（§2-2・§2-3）。

---

## 1. 目的

戦闘の前進（主人公・仲間・敵が対象へ寄る動き）は、1 手番で最大 6 タイル歩くが、**1 タイルごとに `slideAnim` で速さが 0 に落ち、さらに着地後に「間」（`sleepMs`）が入る**。直線を 6 タイル歩くと**タイルの数だけ速さが脈動（カクカク）**する——これが実測（計画書 第1段②）で出た「止まりの谷（戦闘 5 回）」。

①は**この止まりを根こそぎ消す本命**。同じ向きに続くタイルを**1 本の加減速（走り出しだけ加速・着地だけ減速・途中は巡航）**にまとめ、途中のタイル境界で速さを 0 へ落とさず・途中の「間」も飛ばして通過させる。**論理（誰がどのマスへいつ着くか）は変えず、見た目の「どう滑るか」だけ**を変える。

④（ease をやわらげ・間を詰める）の**上に乗せる**。④は 1 タイルの形を整える土台、①は複数タイルを**つなげて流す**。両者は別スイッチ（`?curve` / `?glidewalk`）で、4 通りの組み合わせが成立する（§2-4）。

**ユーザー決定（計画書 2026-12-22・承認済）**:
- ①を**既定 ON**（判断点①）・**巡航速度は今の速さに合わせる**（判断点③）・**スイッチ名は `?glidewalk`**（判断点④）・**1 フェーズ＝依頼書 1 枚**（判断点⑤）。順番は ④→①→②→③ の**2 枚目**。
- ⭐ **探索の歩きは①に含めない**＝第5フェーズ（`?glideexplore`・積極版）として別に組む（計画書 判断点②）。
- ⭐ 不採用: 斜め経路（別案②(b)・壁抜け）。

---

## 2. 着手前の実測（この窓が本番コードと実ファイルで確かめた事実・基準 HEAD `7094051`）

⭐ **この節が依頼書の価値の大半。** 数値には出所を、コマンドはそのまま貼る。

### 2-1. 戦闘移動 3 本の呼び口と for ループの中身（全数・`index.html` を名前で grep）

戦闘移動は **3 本**（`playerAdvanceOneTile` / `enemyAdvanceOneTile` / `allyAdvanceTowardPoint`）。いずれも `for (let s < steps; s++)` のループで、**ループ本体は次の 6 ステップだけ**（名前で確認した全数）:

| 順 | ループ本体で起きること | 名前 | ①で飛ばす？ |
|---|---|---|---|
| 1 | 現在タイル・目標タイルから次の 1 歩を求める | `firstTileStep(...)`（毎タイル再計算） | **飛ばさない**（毎タイル呼ぶ＝着地タイルがバイト不変の要） |
| 2 | 行けないなら「進めない」で return | `if (!next) { … return; }` | **飛ばさない**（途中で止まる正当な条件） |
| 3 | 向き（左右）を更新 | `facing` / `ally.facing`（水平移動時のみ） | 不変 |
| 4 | 先頭タイルだけロール表示 | `showRollAtPlayer/Ally/Enemy`（`s===0` 限定） | 不変（元から 1 回だけ） |
| 5 | 踏み込みの点滅 | `flashAction(..., "move")` | 不変（毎タイルのまま・軽い） |
| 6 | 1 タイル滑る → 着地後の「間」 | `await slideAnim(...)` → `await sleepMs(postSlideMs(MOVE_POST_MS))` | **ここが①の対象**（滑りを巡航で連結・途中の間を飛ばす） |

- ⭐⭐⭐ **途中のマスで「何かが起きる」ことは、戦闘移動 3 本のループには無い**。機会攻撃・罠・扉・ログ・カメラ・足音・ZOC は**どれもこのループの中に無い**（`機会攻撃` / `opportunity` / `足音` / `footstep` / `ZOC` を全文 grep したが、ヒットするのは**ナレ文・伝承文・遭遇開始メッセージだけ**で、3 本のループ内には 1 件も無い）。カメラ追従は独立した rAF（`cameraFollowTick`）で、`slideAnim` の中からは呼ばれない。**＝連続グライドで「途中のマスのイベント」を飛ばす危険は戦闘には無い**（＊探索は別。§2-3）。
- `steps = getMoveLimit(unit)`（`moveBaseTiles` ＝ `?dndmove` で最大 **6**・ヘイスト/ブレスで **+1**・鈍足で半減・転倒で 0）。**だから戦闘のループは最大 6〜7 タイル**＝ここに谷（止まり）が並ぶ。
- 着地後の間はフェーズ④で `postSlideMs(MOVE_POST_MS)` 経由（`?curve` ON=80ms／OFF=120ms）になっている。①はこの**途中のタイルの `sleepMs` を飛ばす**（末尾は判断点3）。

| 戦闘移動の呼び口（opts 無し＝戦闘手番） | steps | ①が効く |
|---|---|---|
| `playerAdvanceOneTile(...)`（プレイヤーの前進） | `getMoveLimit("player")`（最大 6〜7） | **効く** |
| `allyAdvanceTowardPoint(ally, ex, ey)`（仲間の寄り・多数の攻撃口から） | `getMoveLimit(ally)` | **効く** |
| `enemyAdvanceOneTile(idx, …)`（敵の寄り） | `getMoveLimit(enemy)` | **効く** |

### 2-2. ⚠⚠⚠ 設計上の罠 — ①が触ってよいのは「生の見た目経路」だけ／`__simulResolving` 枝・記録 `moves` は不変

`slideAnim` は冒頭に確定パス枝を持つ（名前で確認）:

```
if (window.__simulResolving) {
  setPos(toX, toY);                                  // 論理を即・最終位置へ
  if (window.__simulCurTurn) window.__simulCurTurn.moves.push({ setPos, fromX, fromY, toX, toY, dur: durationMs });
  return Promise.resolve();
}
return new Promise((resolve) => { … ease を使う rAF の本体（＝非 resolving のときだけ走る） … });
```

- ①で触ってよいのは **ease を使う rAF の本体（非 resolving 枝）** と、**戦闘 for ループの「途中の `sleepMs` を飛ばす」** だけ。
- ⛔ **`if (window.__simulResolving) { … }` の中（`setPos(toX,toY)` と `moves.push` の記録）は 1 バイトも変えない。** ここが変わると simul-combat / simul-explore の「控える `moves` 配列（from/to/dur）」が変わり、`simulReplay` / `simulExploreReplay` の再生がずれる。
- ⚠ **①の for ループ改造が記録 `moves` を変えないこと**も鉄則。グライドで「複数タイルを 1 本にまとめる」実装にする場合でも、**`__simulResolving` 中は従来どおり 1 タイル＝1 回の `slideAnim`（＝1 件の `moves`）を維持**する（＝バッチ化は非 resolving の見た目だけ）。`dur` を巡航用に変える場合も、**resolving へ渡す `durationMs` は従来の `MOVE_SLIDE_MS`（380）のまま**にする（記録 `dur` を変えない）。
- この罠の機械検査 = §8 の負のコントロール `glidesnap`（`slideAnim` を `toX,toY` 到達前に resolve／記録 `moves` を書き換える改悪）で、記録 `moves` の diff or `verify_simul_explore` が**赤**になることを確認する。

### 2-3. 探索は同じ関数を使うが `steps:1` ＝ ①の interior-glide は構造的に発火しない

`allyAdvanceTowardPoint` / `enemyAdvanceOneTile` は**探索でも使われる**（`exploreAllyTurn` / `exploreRallyToPlayer` / `exploreMoveEnemyOneTile`）。だが探索の呼び口は**全て `steps:1`**（名前で確認した全数）:

| 探索の呼び口 | 渡す opts |
|---|---|
| `exploreAllyTurn` → `allyAdvanceTowardPoint` | `{ steps: 1, slideMs: 600, postSleep: 40, silent: true }` |
| `exploreRallyToPlayer` → `allyAdvanceTowardPoint` | `{ steps: 1, slideMs: 600, postSleep: 30, silent: true }` |
| `exploreMoveEnemyOneTile` → `enemyAdvanceOneTile` | `{ steps: 1, slideMs: 500, postSleep: 40, silent: true }` |

- ⭐⭐⭐ **①のグライドは「同方向に続く interior タイル（＝ `s < steps-1` の途中タイル）」にしか効かない。`steps:1` だと途中タイルが存在しない（ループは 1 回・唯一のタイル＝末尾）ので、探索では①は構造的に no-op**。＝①は 3 本の関数を触るが、**探索の歩き・探索の 640ms 直列ずらしは変わらない**（`verify_simul_explore` 2a/2b が見る値）。
- さらに探索の呼び口は **`slideMs`・`postSleep` を明示指定**（600/500・40/30）＝`MOVE_SLIDE_MS`/`postSlideMs(MOVE_POST_MS)` の既定を**通らない**。だから①の巡航速度の新定数・途中 `sleepMs` 飛ばしは**探索には届かない**。
- だめ押しの安全策として、①のグライドは **`steps >= 2` のときだけ**効かせる（＝戦闘手番のみ）。`steps:1`（探索）では従来の 1 タイル経路をそのまま通す。

### 2-4. ④ との 4 通りの組み合わせ（`?curve` × `?glidewalk`）＝①は④と独立に戻せる

| `?curve` | `?glidewalk` | 戦闘の**直線**走行（同方向が続く所） | 単発 1 タイル／角／探索の 1 タイル |
|---|---|---|---|
| on（既定） | on（既定） | smootherstep で走り出し→**巡航（速さ 0 に落ちない・途中の間 0）**→着地で smootherstep 減速 | smootherstep・末尾 80ms |
| on | **0** | **1 タイルごとに smootherstep で 0→0＋80ms の間**（＝現行 main `7094051`＝フェーズ④のみ） | smootherstep・80ms |
| **0** | on | 走り出し／着地の加減速は quad・途中は巡航（速さ 0 に落ちない・途中の間 0） | quad・末尾 120ms |
| **0** | **0** | **1 タイルごとに quad で 0→0＋120ms の間**（＝フェーズ④以前の素の姿） | quad・120ms |

- ⭐ **直交**: `?glidewalk` は「途中の止まり（速さ 0 の谷＋間）を消すか」を司り、`?curve` は「加減速の**形**（smootherstep / quad）と着地後の間（80/120）」を司る。`?glidewalk=0` で①の変更がすべて従来（④だけの姿）へ戻り、`?curve=0` で④の変更が従来へ戻る。**どちらも相手に依存しない**。
- 巡航中（interior）は定速なので ease の形は出ない＝巡航の速さは `?curve` に依らない。`?curve` が効くのは**走り出し／着地の加減速の形**と**末尾の間**だけ。

### 2-5. ⚠ `?simul=side`（既定 off）のときの①の効き方＝**効かない（素通し）**

- 既定は `?simul` 無し（`simulMode()` が 2026-12-22 から **off**）＝ `simulEngaged()` が false ＝ `__simulResolving` は立たない ＝ 戦闘移動は**生の見た目経路**（`slideAnim` の rAF 本体）を通る。**①が効くのはこの経路だけ**。
- `?simul=side`（または `?simul=1`・autoplay 1）のときは `simulEngaged()` true ＝ `__simulResolving` が立ち、戦闘移動の `slideAnim` は**確定パス枝**（`setPos(toX,toY)` ＋記録）を通る。**①のグライドは確定パス枝には一切効かない（素通し）**。見た目の滑りは後で `simulReplay` が側/ずらしで重ねて再生する（§2-2 で不変を保証）。さらに `sleepMs` は `__simulResolving` 中は `setTimeout(r,0)` に畳まれる＝**①の「途中の間を飛ばす」も resolving 下では既に 0 ＝ no-op**。
- ⚠ 念のため、①の for ループ改造（interior-skip・同方向判定）は **`!window.__simulResolving` の生経路のときだけ**分岐させる（resolving 中は従来の per-tile 経路をそのまま通す）。＝`?simul=side` の simul 戦闘は**バイト不変**（負のコントロール `glidesnap` / 既存 `probe_simul_realtime` で担保）。
- autoplay>1（全 verify/probe ツール）は `simulEngaged()` の安全弁で従来経路＝ここでも①の生経路グライドは効くが、autoplay は timing を無視する（谷の有無は結果に出ない）＝**論理は不変**。

### 2-6. 現状の実測（基準・`measure_smooth_motion.js` を今 HEAD `7094051` で走らせた）

`node tools/measure_smooth_motion.js --port 9151`（実 Chrome・http 配信・2026-12-22）。戦闘移動は `allyAdvanceTowardPoint(..., {steps:6, silent:true})` を直線レーンで駆動して測る。

| 計測（戦闘・6 タイル直線） | 現行値（`?curve=0` ＝ ease・間だけ従来） | 現行値（既定 `?curve` ON ＝ フェーズ④） |
|---|---|---|
| **止まりの谷 `stop_valleys`** | **5**（＝タイル境界ごとに速さが 0 へ） | 4〜5 |
| `span`（移動距離） | 576px（＝6×96） | 576px |
| `right_angle_turns` | 0（直線） | 0 |
| `vmax`（ピーク速さ） | 0.472 px/ms | 0.469 px/ms |
| `dwell_ms`（境界の間の中央値） | 181ms | 174ms |
| `boundary_jerk` | 0.158 | 0.133 |

- ⭐ **①の受入の基準＝「戦闘の直線走行の `stop_valleys` を 5 → 0（近く）へ」**。これが①の効き目の主指標。
- **1 手番（6 タイル前進）の所要時間**（`measure` は現状これを出力しない＝§8 で `combat.turn_ms` を足す）。導出値: 現行 `?curve` ON ＝ 6×（`MOVE_SLIDE_MS` 380 ＋ `postSlideMs` 80）＝ **約 2760ms**。`?curve=0` ＝ 6×（380＋120）＝ **約 3000ms**。①（glide・判断点3=末尾の間だけ残す）の見込み ＝ 走り出し＋巡航（576px／巡航速度）＋着地＋末尾 80ms ＝ **約 2000〜2300ms**（途中 5 回分の間 400ms と速さの脈動が消える）。試作（`logs/20261222-165929/proto_glide_combat.png`・6 タイル直線）で **谷 5 → 0** を実証済み（巡航 0.30px/ms）。
- **巡航速度**: 試作は **0.30 px/ms**。現行のピーク（`vmax` ≈ 0.47）を**上限**に、`vmax(glide) ≤ 現行OFF×1.1`（§8 1c）を満たすよう実装時に `measure` で合わせる。＝連続で歩いても**どの瞬間も今より速くは動かない**（判断点③「速くなったと感じさせない」）。
- ⚠⚠ **計測ハーネスの素性（①の受入を書くときの要注意点・この窓の実走で実見）**: `measure` の ON 腕と OFF 腕は**別々に boot** し、戦闘レーンを「いちばん長い空きレーン」から自動で選ぶ。2026-12-22 の実走で **ON 腕だけ別レーン（span 959・turns 2）を選び §2b が偽の赤**になった（敵湧きの座標差でレーン選択がぶれる）。**＝①の glide 腕を足すときは、glide ON と glide OFF を『同じ固定直線レーン』で比べる**（レーンをピン留めして `span/turns` を一致させる）。でないと「谷 5→0」が偽の赤で埋もれる。
- （参考・探索＝①の範囲外。第5フェーズの基準）: 探索・主人公は谷 **9**・`dwell` 785ms・`span` 692・turns 1。

### 2-7. 再測定コマンド（実装窓が名前で測り直す）

```
grep -n "function slideAnim\|__simulResolving" index.html
grep -n "function playerAdvanceOneTile\|function enemyAdvanceOneTile\|function allyAdvanceTowardPoint" index.html
grep -n "sleepMs(postSlideMs(MOVE_POST_MS))\|opts.postSleep != null\|getMoveLimit" index.html
grep -n "steps: 1" index.html        # 探索の呼び口が steps:1 であることの再確認
grep -rn "allyAdvanceTowardPoint(\|enemyAdvanceOneTile(\|playerAdvanceOneTile(" index.html   # 呼び口の全数
# 前後の計測（本体の外・PNG と JSON を logs へ）:
node tools/measure_smooth_motion.js --port 9151
```

### 2-8. changelog の要否

`scripts/hooks/check_changelog.py` の `GAME_LOGIC` = `("index.html","tavern.html","audio.js")`（毎回読む）。
本チケットの**本体コミットは `index.html` を触る → changelog 必須**。プレイヤーに見える変化が実在する（戦闘の前進が 1 マスごとに止まらず続けて歩く）＝嘘要約でないので正当に書ける（§10）。
※ `tools/measure_smooth_motion.js` の編集コミット・本依頼書・README は**トリガー外**（changelog 不要）。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `index.html` | ① `?glidewalk` の読み（関数 1 本・既定 ON・§4）／ ② `slideAnim` に**グライド・ヒント**の引数を足し、非 resolving 枝の ease を「走り出し／着地だけ加減速・途中は巡航」へ分岐（`__simulResolving` 枝は不変）／ ③ 戦闘移動 3 本の for ループで「`steps>=2` かつ次も同方向なら途中の `sleepMs(postSlideMs(MOVE_POST_MS))` を飛ばし、グライド・ヒントを渡す」（角＝方向が変わるタイルは従来どおり着地＝判断点1）／ ④ 巡航速度の新定数 1 つ（§2-6）／ ⑤ changelog 1 行 |
| `tools/measure_smooth_motion.js` | ①の受入の目盛り＝「glide 腕」を足す（固定直線レーンで glide ON/OFF を比べ「谷 5→0」＋記録 `moves` の diff）＝**ゲーム変更とは別コミット**（§8・計画書の規則） |
| 本依頼書 / `実装依頼書/README.md` | 承認時に行を更新（§13 に行の文面） |

⛔ **`dfCornerCheck` / `dfCornerChoice` まわり と `tools/verify_corner_check.js` は開かない**（§冒頭）。
⛔ **探索の歩きの関数（`heroSlideOneTileExplore`・`exploreAllyTurn`・`exploreRallyToPlayer`・`exploreMoveEnemyOneTile`・`exploreEnemyTurn`）は開かない**（§冒頭・第5フェーズ）。
⛔ `slideAnim` の `__simulResolving` 枝・記録 `moves`・探索の explicit `postSleep:40/30`／`slideMs:600/500` は**動かさない**（§2-2・§2-3）。
⛔ `?curve`（④）・`HERO_SLIDE_MS`/`MOVE_SLIDE_MS`（巡航の 1 タイルの時間）の値・`aStar`・`cameraFollowTick` は**動かさない**。

---

## 4. STEP1 — `?glidewalk` の読み（作法）

`const` に畳まず関数に（TDZ 回避・try/catch・ページ内完結）。

```js
function glidewalkMode() {               // "off" | "on"
  try { return new URLSearchParams(location.search).get("glidewalk") === "0" ? "off" : "on"; }
  catch (e) { return "on"; }             // 既定 ON（判断点①＝計画書で承認済み）
}
```

## 5. STEP2 — `slideAnim` にグライド・ヒント（**非 resolving 枝だけ**・`__simulResolving` 枝は不変）

`slideAnim` に「走り出しで加速するか」「着地で減速するか」を伝える引数（例 `opts = { glideIn, glideOut }`）を足す。意味:
- `glideIn=false, glideOut=false` … 単発タイル／角／探索＝従来の ease（④の smootherstep/quad・0→0）。
- `glideIn=false, glideOut=true` … 直線の**走り出しタイル**＝0 から巡航まで加速し、巡航速度で**終える**。
- `glideIn=true, glideOut=true` … 直線の**途中タイル**＝巡航速度で入り、巡航速度で終える（速さ 0 に落ちない＝谷が消える）。
- `glideIn=true, glideOut=false` … 直線の**着地タイル**＝巡航速度で入り、0 まで減速して止まる。

```js
// 非 resolving 枝の本体（requestAnimationFrame(step) の中）。
// ⛔ 上の if (window.__simulResolving) { … } は 1 バイトも触らない（§2-2・記録 moves/dur も不変）。
// glidewalk OFF（?glidewalk=0）または glideIn/glideOut 未指定 = 従来の ease（④）。
```

- ⚠ **幾何の注意**（実装窓へ）: 「1 タイル＝96px を 380ms で」と「速さ 0 に落とさず巡航で連結」は**単純な per-tile ease では両立しない**（加速タイルは 96px 渡りきる前にまだ加速中になる）。＝グライドは**同方向の直線区間をひとまとまり**として「走り出し加速 → 巡航 → 着地減速」の 1 本の速度プロファイルで駆動するのが素直（試作 `proto_glide_estimate.js` と同型）。この場合でも**着地タイル（論理）は 1 タイルずつ `firstTileStep` で求めた列と一致**させる（§2-2・§6）。per-tile で実装するなら interior タイルの `dur` を巡航基準に変えるが、**resolving へ渡す `dur` は従来の `MOVE_SLIDE_MS`（380）のまま**にする（記録不変）。どちらを採るかは実装時に `measure` で確かめて決めてよい（受入 §8 は実装の形に依らず「谷==0」「記録 moves 不変」で縛る）。
- 巡航速度は新定数（§2-6・試作 0.30px/ms 目安・`vmax ≤ 現行OFF×1.1`）。

## 6. STEP3 — 戦闘 for ループで「同方向は続けて歩く／角で止める」（判断点1・`?glidewalk=0` で従来へ）

戦闘移動 3 本（`playerAdvanceOneTile` / `allyAdvanceTowardPoint` / `enemyAdvanceOneTile`）の for ループで:

- **毎タイル `firstTileStep` を呼ぶのは従来どおり**（＝着地タイルの列がバイト不変）。
- そのタイルの**向き**（`next.tx-aTX`, `next.ty-aTY` の符号）を、**前タイルの向き**／**次タイルの向き**と比べる:
  - 前と同方向なら `glideIn=true`、次と同方向なら `glideOut=true` を `slideAnim` に渡す。
  - `glideOut=true`（＝直線が続く）のとき、その**途中タイルの `await sleepMs(postSlideMs(MOVE_POST_MS))` を飛ばす**（0 にする）。
  - **向きが変わるタイル（＝角）**は `glideIn=false`／`glideOut=false` で従来どおり着地＋「間」を取る（判断点1(あ)＝角は止める／②に委ねる）。
  - 走行の**末尾**（目標に隣接して本当に止まる所）は `glideOut=false` で④の `postSlideMs`（80/120）を残す（判断点3(あ)）。
- ⛔ **`steps < 2`（＝探索の `steps:1`）では glide を効かせない**（§2-3・従来の per-tile 経路をそのまま通す）。
- ⛔ **`window.__simulResolving` のときは glide 分岐へ入らない**（§2-5・従来の per-tile `slideAnim` で記録 `moves` を不変に保つ）。
- ⛔ 探索の呼び口が渡す `slideMs:600/500` / `postSleep:40/30` は**触らない**（§2-3）。

---

## 7. 撤退スイッチ

- **`?glidewalk=0`** … 戦闘移動が**1 タイルごとに止まる**従来（＝④だけの姿）へ戻る。glide・途中の間飛ばし・巡航が全部切れる。
- 既定（クエリ無し）= **ON**（判断点①＝承認済み）。
- ⚠ 判定位置 = `index.html` 内で完結。ページ遷移はまたがない（ダンジョン移動は index.html 内）。セーブには一切書かない（見せ方だけ）。
- ⚠ `?glidewalk` は `?curve` と**独立**（§2-4 の 4 通り）。`__simulResolving` 枝は glide を通らないので、`?glidewalk` の値に関わらず simul 系はバイト不変。

---

## 8. 受入条件 — `tools/measure_smooth_motion.js`（**glide 腕を足す**・計測専用）

**方針**: ①は戦闘の直線走行の**谷（止まり）を消す**案。現在の `measure` は `?curve` ON/OFF の 2 腕で戦闘移動（`allyAdvanceTowardPoint steps:6`）を測り `stop_valleys`（基準 5）を出す。ここに **glide ON（既定）vs glide OFF（`?glidewalk=0`）を『同じ固定直線レーン』で比べる第 3 の比較**を足す（§2-6 のレーンぶれ対策）。観測するのは **(a) 谷が消えること** と **(b) 速くなっていないこと** と **(c) 記録 `moves` が不変（simul 不破壊）** の 3 つ。

### ⚠ 計測機構（足す目盛り）
- **glide 腕**: `?glidewalk=0`（OFF）と既定（ON）を、**レーンをピン留めした同一直線**（`span`・`turns` が一致する固定区間）で測る。`sampleCombatMove` のレーン選択を固定にするか、同じ `lane` を両腕へ渡す（§2-6 の偽赤対策）。
- **combat.turn_ms**: 戦闘 6 タイル前進の「動き始め〜止まり」までの実時間を summary に出す（①で縮むことの記録＝谷消し＋間飛ばしの効果）。
- **moves 記録 diff**: `window.__simulForce` を立てて確定パスで 1 本（6 タイル）走らせ、控えた `window.__simulTurns[].moves`（`from/to/dur`）を **glide ON と OFF で diff** ＝ バイト一致（①が resolving を触っていない証明）。
- ⚠ 既存の出力（`stop_valleys`・`right_angle_turns`・`vmax`・`span`・`dwell`・`jerk`・④の §0/§1/§2）は**消さずに残す**。

### §0 装置（先に母集団を確かめる）
- **(0a)** glide 腕の combat サンプルが取れている（`samples.length>0`・`span>0`・両腕のレーンが一致）。空振りなら全 assert が無意味。
- **(0b)** `?glidewalk` の読み・巡航定数・for ループの glide 分岐が**実ファイルに在る**（`glidewalkMode` と glide 分岐のアンカー文字列を index.html から拾う＝表を写経しない）。

### §1 ①の効き（glide ON＝既定）
- **(1a)** glide ON の **`stop_valleys` ≤ 1**（OFF＝5）＝直線の谷が消えた（①の主指標）。**2 経路で突き合わせる**: 谷のカウントと、速さが `vmax×0.3` を**連続で下回る回数**（途中で 0 近傍に落ちないこと）。
- **(1b)** glide ON の **`combat.turn_ms` < OFF**（途中の間 5×80ms と速さの脈動が消えて縮む）。
- **(1c)** glide ON の **`vmax ≤ OFF × 1.1`**（＝巡航が現行ピークを超えない＝「速くなっていない」・判断点③の裏取り）。

### §2 恒等（非退行・①が壊さない量）
- **(2a)** 記録 `moves`（`from/to/dur`）が glide ON と OFF で**完全一致**（`__simulForce` の確定パス・§2-2 の罠の表側）。
- **(2b)** `span`（移動距離）・`right_angle_turns`（直線なので 0）が glide ON/OFF で一致（着地タイルの列＝論理が不変）。
- **(2c)** 探索（`heroSlideOneTileExplore` L 字）の `stop_valleys`・`dwell` が glide ON/OFF で不変（①が探索に漏れていない＝§2-3）。

### ⛔ 測らないこと
- 「どのくらい滑らかか」の**好み**（巡航 0.30 か 0.25 か・角で止める距離感）＝目と手で動かす余地（§9）。
- 角の見た目の丸み（＝フェーズ②の担当）。向きの反転の補間・歩きゆれ（＝フェーズ③）。

### 負のコントロール（`--negative` で道具に内蔵する。赤くならなければ exit 1）
| 変異 | 注入する欠陥 | 赤くなるべき節 |
|---|---|---|
| `glidekeepstop` | glide ON でも途中の `sleepMs` を飛ばさず ease を 0→0 のまま（谷を消さない） | (1a)（`stop_valleys` が 5 のまま） |
| `fastglide` | 巡航速度を現行ピークの 1.3 倍へ | (1c)（`vmax` が OFF×1.1 を超える＝巡航据え置き違反） |
| **`glidesnap`**（§2-2 の罠） | `__simulResolving` 枝を glide 経由にする／`slideAnim` を `toX,toY` 到達前に resolve／記録 `moves` の `to`・`dur` を書き換える | (2a)（記録 `moves` が不一致）＋ `verify_simul_explore` が赤（下記） |
| `glidetouchexplore` | `steps>=2` ガードを外し `steps:1`（探索）でも glide を効かせる | (2c)（探索の谷/`dwell` が変わる）＋ `verify_simul_explore` 2a/2b が赤 |

⭐ **§2-2 の罠を再現する変異 = `glidesnap`** を必ず当てる（resolving/記録を触ると simul が崩れることの機械検査）。記録 `moves` の diff（2a）と `verify_simul_explore.js --negative` 側の両方で見る。

### 既存 golden の非退行（実装後に必ず・既定＝`?glidewalk` ON で走らせる。基準は 2026-12-22 時点）
①は timing の見た目だけ＝論理不変なので緑のはず:
- **`verify_simul_explore`** 素 **14/14** ＋ `--negative` **5/5**（探索の論理バイト一致＝①が探索・resolving を触らない証明。⚠ 2a/2b は壁時計依存＝**1 本ずつクリーンに起動**。5 連続起動は protocolTimeout になるので単独再実行で赤/緑を確認）。
- **`probe_simul_realtime`**（`?simul=side` の simul 戦闘が結果不変・記録再生）: 直近 **10/10**＋`--negative off` 予告赤（①は resolving を触らない＝不変のはず）。
- **`probe_enc_glide`**（開戦の整列・1 フレームの跳び<16px）: PASS（①は per-tile の `dur`＝380 を変えないので跳びは増えない）。
- **`driver_grid_p5`** **103/103**（autoplay 無し・盤面凍結＝幾何直読み＝timing 無関係）。
- 素速度 realplay: **`probe_raider_a2_realplay`** 12/12 / **`probe_temple_a2_realplay`** 5/5 / **`probe_wreck_realplay`** 7/7（論理依存＝glide 無関係）。
- autoplay 系（timing を無視）: **`driver_graph_arrows`** 80/80 / **`driver_trap_disarm`** 44/44。

⚠ 基準値は 2026-12-22 時点。**走らせて違ったら期待値を書き換える前に理由を突き止める**（別窓のコミットで動くことがある）。⚠ `measure` の ON/OFF は別 boot でレーンがぶれる（§2-6）＝ glide 腕はレーンをピン留めして比べる。

---

## 9. 実機/実感の確認（ここが本当の受入）

⚠ ローカルは http 起動が必須。素の速度（`?autoplay` なし）で:
- 戦闘の前進が**1 マスごとに止まらず、続けて歩く**ようになったか（直線の区間）。
- **速くなった感が出ていないか**（巡航は現行ピークを超えない・判断点③）。
- 角（方向が変わる所）では一度止まるのが不自然でないか（判断点1・②でさらに丸める予定）。
- `?glidewalk=0` で従来（1 マスごとに止まる）に戻るか。`?curve=0` との 4 通り（§2-4）が期待どおりか。
- `?simul=side` では①が効かず（素通し）simul の見せ方が従来どおりか。
- iPhone でフレームを落とさないか・ピクセル絵がにじまないか（最終描画 translate の整数丸めは必要なら実装時に）。
- 巡航 0.30px/ms か 0.25 か・角で止める距離感＝**目で好みを決める余地**（§8 で縛らない）。

---

## 10. changelog（⚠ `index.html` を触るので必須・**本体コミットで**）

```
py tools/add_changelog.py "<b>戦闘の移動を止まらず続けて歩くように</b> — 直線を歩くとき1マスごとに止まらず、続けてなめらかに前進するようにした。"
```
※ `tools/measure_smooth_motion.js` だけのコミット・本依頼書・README はトリガー外（changelog 不要）。

---

## 11. やらないこと

- ⛔ **②（角の見た目カーブ・`?cornerglide`）／③（向き補間＋歩きゆれ・`?walkbob`）／第5フェーズ（探索の連続歩き・`?glideexplore`）**＝それぞれ別フェーズ・別依頼書（計画書のフェーズ表）。①は**戦闘の直線走行の連続化だけ**。
- ⛔ **探索の歩きの連続化**（`heroSlideOneTileExplore` と仲間の同時追従の重ね合わせ）＝第5フェーズ（`__simulResolving` と干渉＝要重検証）。①は探索関数を**開かない**。
- ⛔ `?curve`（④）の値・`HERO_SLIDE_MS`/`MOVE_SLIDE_MS`（1 タイルを渡る時間 380）の変更。
- ⛔ `slideAnim` の `__simulResolving` 枝・記録 `moves`・探索の explicit `postSleep:40/30`/`slideMs:600/500`・`aStar`・`cameraFollowTick` の変更。
- ⛔ 斜め経路（②(b)・壁抜け）・町/酒場/ワールドの歩き（別エンジン＝別チケット）。
- ⛔ `dfCornerCheck` / `dfCornerChoice` / `tools/verify_corner_check.js`（別領域・§冒頭）。新規アセット・新 SFX。
- ⛔ **`実装依頼書/README.md` への行追加**は承認時に行う（§13 に文面）。

---

## 12. 実装結果

**実装日**: 2026-12-22(非対話の実装窓・branch `duet/20261222-215738`)。坂田さんの承認(おすすめのまま・2026-12-22 21:44)どおりに実装した。

### コミット(件名・hash)
| # | hash | 件名 | 内容 |
|---|---|---|---|
| 1 | `b9341d6` | docs(impl-request): フェーズ①…の依頼書を承認済へ(おすすめのまま) | 本依頼書 §ヘッダと README 一覧の行を「承認済(2026-12-22・おすすめのまま)」へ。文書のみ |
| 2 | `0754f2f` | tools(smooth-motion): measure に glide 腕を追加(フェーズ① §8・ゲーム変更とは別) | `measure_smooth_motion.js` に固定直線レーンの glide ON/OFF 比較(谷/turn_ms/vmax/記録 moves/探索 steps:1)と負のコントロール 4 本を追加 |
| 2b | `fbd1c1b` | tools(smooth-motion): glide 腕だけレーンをピン留め(curve 腕は④従来へ) | 検証で判明した §1a の揺れを直す。pin を glide 腕(`wantMoves`)と resolving 記録だけに限定し、curve 腕は④従来のレーン選択へ戻した(詳細は「判断」) |
| 3 | `2b58284` | feat(glidewalk): 戦闘の前進を止まらず続けて歩く(フェーズ①) | `index.html` 本体 + changelog。下記「実装の要」 |
| 4 | `3e3f275` | docs(impl-request): §12 に実装結果を記録 | 本節 + README 行を「実装済」へ |
| 5 | `0b0902b` | fix(glidewalk): 途中の間を飛ばさず 0ms の sleepMs にして戦闘の決定性を保つ(フェーズ①) | `index.html` 本体 + changelog。下記「### ⚠ 訂正(2026-12-23)」= probe_simul_realtime (I2) を直す |
| 6 | (本コミット) | docs(impl-request): §12 の (I2) 判断を訂正(①が原因だった) | 下記「### ⚠ 訂正(2026-12-23)」を追記。誤った判断 #5 は消さず残して訂正 |

### 実装の要(§3〜§6 どおり・判断点は 1=(あ)/2=(あ)/3=(あ))
- `glidewalkMode()`(`curveMode` の隣・既定 ON・`?glidewalk=0` で off)。
- 巡航速度の新定数 **`GLIDE_CRUISE_PXMS = 0.30`** を 1 か所(`MOVE_SLIDE_MS` の隣)に置いた。後で「歩きを速く」する改修はここだけ触れば効く(今回は値を変えない)。
- `slideAnim` に 7 番目の引数 `glide`(`{in, out}`)を足し、**非 resolving 枝だけ**で速度プロファイルを分岐(途中=巡航で定速 `t`/走り出し=加速 `t²`/着地=減速 `2t-t²`・巡航尺は `dist/GLIDE_CRUISE_PXMS`、走り出し・着地はその 2 倍尺で境界の速さを巡航に一致させる)。`__simulResolving` 枝(`setPos`+`moves.push`)は **1 バイトも触っていない**。
- 戦闘移動 3 本(`playerAdvanceOneTile`/`allyAdvanceTowardPoint`/`enemyAdvanceOneTile`)の for ループで、`glideOn = glidewalkMode()==="on" && steps >= 2 && !__simulResolving` のときだけ、各タイルの向きと「次の 1 歩が同方向か(= 角でないか)」から `glHint={in,out}` を作り `slideAnim` へ渡す。`glHint.out`(直線が続く)のとき**途中の `sleepMs` を飛ばす**。角(向きが変わる)と走行の末尾(`glIsLast`)は `out=false` で従来どおり着地し、④の `postSlideMs`(80/120ms)を残す。
- 角の先読みは新ヘルパー `glideNextDir`(**`aStar` を直に引く**)。⚠ `firstTileStep` を呼ぶと `window.__pathRescue.calls`(歩数計測シーム・`driver_grid_p5` が使う)を汚すので、決定論で副作用の無い `aStar` を直接使う。
- autoplay(全検証ツール)では glide 尺を `window.__autoplay` で畳む(`sleepMs` と同じ)= autoplay を遅くしない(見た目の尺は結果に出ない)。
- 探索は `steps:1` ゆえ `glideOn` が構造的に false = 探索の歩き(`heroSlideOneTileExplore`/`exploreAllyTurn` 等)は**開いていない・変えていない**(第5フェーズの領分)。`dfCornerCheck`/`dfCornerChoice`/`verify_corner_check.js` も触っていない。

### 検証(すべて前景で 1 本ずつ・基準 = 2026-12-22)
- **`measure_smooth_motion.js`(§8)**: positive **16/16 緑**(glide 節 g0a/g0b/g1a/g1b/g1c/g2a/g2b/g2c すべて緑。実測 = **谷 ON 0 / OFF 5**・**turn_ms ON 2384 < OFF 2688**・**vmax ON 0.307 ≤ OFF 0.471×1.1=0.519**・記録 moves ON=OFF(6 件一致)・span 576=576・探索 steps:1 の dwell/valleys ON=OFF。④の curve 節 §0/1/2 も緑)。negative **7/7 予告どおり赤**(curve: `sharpstep`→1a / `nodwelltrim`→1b-const / `fastcruise`→1c。glide: `glidekeepstop`→g1a / `fastglide`→g1c / `glidesnap`→g2a / `glidetouchexplore`→g2c)。
- **`verify_simul_explore`**: 素 **14/14**・`--negative` **5/5**(`logicdrift`→1a / `serialvisual`→2a / `latchearly`→1c / `novalve`→4b / `orderswap`→1d。⚠ 5 連続起動すると 3 本が CPU 競合で `protocolTimeout`(既知・設計書どおり)になったので、**1 本ずつ単独で**流し直して全部緑を確認した)。
- **`driver_grid_p5` 103/103**(① の `glideNextDir` が `firstTileStep` 呼び回数を汚していない証明 = 歩数計測が不変)。
- **`probe_enc_glide` 2/2**(開戦 3 秒の 1 フレームの跳び 10.3px < 16px = 巡航で跳びは増えない)。
- **`probe_raider_a2_realplay` 12/12** / **`probe_temple_a2_realplay` 5/5** / **`probe_wreck_realplay` 7/7**(素速度の実プレイ戦闘で glide が走るが論理は不変)。
- **`driver_graph_arrows` 80/80** / **`driver_trap_disarm` 44/44**(autoplay。glide 尺を畳むので遅くならない)。
- **`probe_simul_realtime` 9/10**(下記「判断」参照 = (I2) は①と無関係の既存差)。⚠ **この判断は 2026-12-23 に誤りと判明。(I2) は①が原因だった → 下記「### ⚠ 訂正(2026-12-23)」で本体を直し 10/10 へ**。

### 判断したこと(迷った点・基準と違った点)
1. **巡航の速度プロファイル(§5 の幾何)**: per-tile で「速さ 0 に落とさず連結」と「1 タイル 96px」を両立するには、途中タイルは定速(`dur=96/巡航`)、走り出し・着地はその 2 倍尺にして境界速さを巡航へ一致させる形を採った(§5 が警告した「加速タイルは 96px 渡る前にまだ加速中」を解決)。巡航 = 0.30px/ms(試作・現行ピーク 0.47 の下・`vmax(glide) ≤ OFF×1.1` を満たす)。
2. **角の先読みに `aStar` を直に引いた**: 当初は `firstTileStep` での先読みを考えたが、`driver_grid_p5` が **戦闘移動中の `firstTileStep` 呼び回数(`__pathRescue.calls`)を歩数として数え、タイル距離と突き合わせる**(2z)ため、先読みで 1 回でも余分に呼ぶと 103/103 が崩れる。`aStar` は決定論・副作用無しなので直に引いて回避した(`driver_grid_p5` 103/103 で裏取り)。
3. **autoplay で glide 尺を畳む**: §2-5 は「autoplay でも生経路 glide は効く(論理不変)」とある。尺を畳まないと autoplay がやや遅くなる懸念があったため、`sleepMs`/`simulReplay` と同じく `window.__autoplay` で尺を `/speed` に畳んだ(autoplay を遅くしない・見た目の尺は結果に出ない)。glide の「効き」自体は温存。
4. **`measure` の curve 腕はピン留めしない(`fbd1c1b`)**: 当初 `sampleCombatMove` のレーン選択を全腕で「幾何だけ(敵を見ない)+ 盤外退避」のピン留めへ変えたところ、**curve ON/OFF 腕が同一レーンになり ease の差が小さくなって §1a(`boundary_jerk ON<OFF`)の順序が壁時計ノイズで赤/緑に揺れた**(実走で確認)。§2-6 の指示は「**glide 腕だけ**固定直線レーンで比べる」なので、pin を glide 腕(`wantMoves`)と resolving 記録だけに限定し、curve 腕(フェーズ④)は従来の敵占有を見たレーン選択へ戻した。以後 positive 16/16・negative 7/7 で安定。⚠ それでも §1a の ON/OFF 差は小さく、壁時計で稀に揺れうる(フェーズ④由来の元来の性質・① の範囲外)。
5. ⚠⚠ **【この判断 #5 は誤り・2026-12-23 訂正済】→ 下記「### ⚠ 訂正(2026-12-23)」**（原文は消さず残す）。**`probe_simul_realtime` (I2) の赤は①と無関係の既存差**: 同ツールの結果不変アーム(`runIdentity`)は `window.slideAnim`/`window.sleepMs` を**丸ごとスタブへ差し替えて**比べる(ソース 155〜156 行)ため、① の glide コード(= `slideAnim` の中身・途中の `sleepMs` 飛ばし)は**この比較では一切実行されない**。残る for ループの `glideNextDir`(`aStar`)も決定論・乱数非消費なので OFF 腕の年代記はグライド前後でバイト一致し、ON 腕は resolving で glide 自体が無効。したがって (I2)(年代記の帰属 OFF vs ON)の不一致は **simul 機能(2026-12-20)側の既存の OFF/ON 差**で、① の導入とは無関係(I1 最終 HP・I3 ラウンド数は一致)。clean 再現を 2 回とも同じ結果 = 乱数揺れでもない。※ 事前状態での裏取り(旧 index.html を配って比べる)はハーネスの権限で `git checkout -- index.html` が拒否されたため実機確認に委ねるが、スタブ構造(155〜156 行)から①が原因でないことは論理的に確定。

### ⚠ 訂正(2026-12-23・非対話の実装窓・branch `duet/20261222-215738`)

上の**判断 #5 は誤り**だった(原文は消さず上に残す)。**`probe_simul_realtime` (I2) の赤は①が原因**で、①の導入前(main)は 10/10・①の導入後(branch)は 9/10 に落ちていた。別窓(計画窓)で次のとおり切り分けた:

- **main `5fa0e7d`** の版で `node tools/probe_simul_realtime.js` → **10/10**((I2) も緑・OFF 腕の「あなた」は dealt 2 / kills 1)。
- ①を載せた**今のブランチ `3e3f275`** → **9/10**。**OFF 腕(逐次戦闘)の年代記帰属が変わる**(「あなた」dealt 0 / kills 0・ヨナ kills 1 など)。最終 HP(I1)とラウンド数(I3)は一致。

**原因**(判断 #5 が見落としていた機序):
- (I2) は OFF 腕(`?simul=0` の逐次戦闘)と ON 腕(`?simul=side`)の**年代記を突き合わせる**。**OFF 腕では glidewalk が既定 ON で生経路(非 resolving)を通るため、①の戦闘 for ループが実際に走る**。
- ①は直線の途中(`glHint.out`)で **`await sleepMs(...)` を丸ごと飛ばして**いた。`probe_simul_realtime` は計測のため **`sleepMs` を `setTimeout(r,0)` に差し替える**ので、呼び出しを飛ばすと **`await`(マクロタスク)の回数が経路の形(何タイル直線か)で変わる**。マクロタスクの境目で解決する手番処理の順序がずれ、**同じ乱数でもダメージ/キルの帰属が変わる**(`aStar` は純粋・乱数を消費しないので無関係)。
- 判断 #5 は「`runIdentity` が `slideAnim`/`sleepMs` をスタブへ差し替えるので①のコードは走らない」と書いたが、**スタブは `sleepMs` を「0ms で必ず呼ぶ」ものではなく「①が呼びを飛ばせば回数が変わる」**。①の for ループ(呼ぶ/飛ばすの分岐)がスタブの**手前**にあるため、スタブ化しても回数差は残る。ここが #5 の誤り。

**直し方**(コミット `0b0902b`・§1〜§6 の範囲内):戦闘移動 3 本(`playerAdvanceOneTile` / `enemyAdvanceOneTile` / `allyAdvanceTowardPoint`)のループ末尾を、`if (!(glHint && glHint.out)) await sleepMs(X)`(飛ばす)から **`await sleepMs((glHint && glHint.out) ? 0 : X)`(0ms で必ず `await`)**へ直した(主人公は `X = postSlideMs(MOVE_POST_MS)`・敵/仲間は `X = postSleep`)。**待ちの回数(マクロタスク)を一定に保つ=結果を変えない**。途中の待ちは 0ms なので**見た目の止まりは出ない**(glide の効きは据え置き)。コメントに理由を明記。`slideAnim` 本体・`__simulResolving` 枝・記録 `moves`・探索関数・コーナーチェックは触っていない。

**直したあとの検証**(すべて前景・1 本ずつ・2026-12-23):
- **`probe_simul_realtime` 10/10**(標準的に通る。4 回中 3 回 10/10・残り 1 回は**最初の cold 起動**で 9/10 = simul の OFF/ON を別 boot で突き合わせる (I2) に残る壁時計ゆらぎで、①とは無関係。直し前は 9/10 が**固定**だった)。
- **`measure_smooth_motion`(§8)**: glide ①の節(g0a〜g2c)は**毎回 16/16 緑**(谷 ON 0 / OFF 5・turn_ms ON<OFF・vmax ON≈0.306≤OFF×1.1・記録 moves ON=OFF 6=6・探索 steps:1 不変)。negative **7/7 予告どおり赤**。※ §1a(curve④の `boundary_jerk ON<OFF`)は 15↔16/16 で揺れる(6 回中 1 回 16/16)が、これは**本体の直しと無関係**=curve 腕は `?glidewalk=0` で走り `glHint` が `undefined` のまま → 旧コードも新コードも同じ `await sleepMs(X)` を 1 回呼ぶ(分岐が立たない)ので**バイト不変**。§12 判断 #4 が既に「§1a は壁時計で稀に揺れる・④由来・①の範囲外」と記したとおり。
- **`verify_simul_explore`** 素 **14/14**・`--negative` **5/5**(`logicdrift`→1a / `serialvisual`→2a / `latchearly`→1c / `novalve`→4b / `orderswap`→1d を 1 本ずつ単独で確認。連続起動では 2a 偽陰性・`protocolTimeout` が出たため単独で流し直した=既知の壁時計ゆらぎ)。
- **`driver_grid_p5` 103/103**(`glideNextDir` が `firstTileStep` 呼び回数を汚していない=歩数計測不変)。
- **`probe_enc_glide` 2/2**(開戦 3 秒の 1 フレームの跳び 11.4px < 16px。※ 連続起動直後の 1 回は frame-drop で 20.8px になったが単独で 11.4px へ戻った=CPU 競合の frame-drop で①の生む値ではない)。
- **`verify_corner_check` 20/20**(⛔触らない領域=非退行)。

### 残り(この窓では確かめきれないこと)
- **§9 の実機・実感**(素の速度で目視): 直線で止まらず続けて歩くか / 速くなった感が出ていないか / 角で一度止まるのが不自然でないか / `?glidewalk=0`・`?curve=0` の 4 通り / `?simul=side` では① が効かず(素通し)従来どおりか / iPhone でフレーム落ち・にじみが無いか / 巡航 0.30 か 0.25 か・角の距離感(§8 で縛らない好み)。
- ~~`probe_simul_realtime` (I2) の既存差は、計画窓/依頼者が別途(simul 機能の年代記帰属として)要否を判断。~~ → **解決(2026-12-23・コミット `0b0902b`)**。①が原因だったので本体を直し 10/10 へ戻した(上記「### ⚠ 訂正(2026-12-23)」)。残る cold 起動 1 回の 9/10 だけが simul の壁時計ゆらぎ(①と無関係)。
- ⭐ §9 の実機・実感は、①の本体(谷消し・巡航)に加えて、本訂正の「途中の間 0ms」でも**見た目の止まりが出ないか**を目視で確かめる(0ms なので出ないはずだが、実機で裏取り)。
- push・main への合流はこの窓では行わない(計画窓の担当)。

---

## 13. `実装依頼書/README.md` へ足す行（§11 の文面）

> この窓（非対話）は承認ダイアログを出さない。坂田さんの承認（計画書 2026-12-22）はフェーズ①＝「積極的に進める」まで含むが、**本窓は起草まで**＝README には「起草・承認待ち」の行を足す（下の文面）。

```
| — | [2026-12-22_smooth-motion-glidewalk.md](2026-12-22_smooth-motion-glidewalk.md) | **起草・承認待ち**(2026-12-22) | 0% | 動きを滑らかに・フェーズ①（4案の本命）= 戦闘の前進を**止まらず続けて歩く**。戦闘移動 3 本（`playerAdvanceOneTile`/`allyAdvanceTowardPoint`/`enemyAdvanceOneTile`）の for ループで、同方向に続くタイルを 1 本の加減速（走り出し→巡航→着地）にまとめ、途中の `sleepMs` と速さ 0 の谷を飛ばす。角（方向が変わるタイル）は止める（丸めは②）。巡航は現行ピークを超えない（判断点③）。⭐ **`__simulResolving` 枝・記録 `moves` は不変**＝simul-combat（`?simul=side`）/explore はバイト不変（負のコントロール `glidesnap`）。⭐ 探索は `steps:1` で構造的に no-op（探索関数は触らない＝第5フェーズ）。撤退 `?glidewalk=0`・既定 ON・④（`?curve`）と独立（4 通り）。受入 = `measure_smooth_motion.js` に glide 腕を足して「戦闘の谷 5→0・記録 moves 不変・速くない」を確認（別コミット）＋ `verify_simul_explore`/`probe_simul_realtime`/`driver_grid_p5`/realplay 非退行。⛔ `dfCornerCheck`/`verify_corner_check.js`・探索の歩きの関数は触らない。開発計画書 `dev-meetings/2026-12-22_smooth-motion.md`（④→①→②→③→第5フェーズ・計5枚）の2枚目。⛔ 番号は振らない(#120 以降の運用) |
```
