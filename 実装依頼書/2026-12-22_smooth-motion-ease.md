# フェーズ④：1タイルの ease をやわらげ、「間」を詰める（動きを滑らかに・4案の土台）

- **起草**: 2026-12-22（計画窓） / **ステータス**: **承認済**（2026-12-22・おすすめのまま）
- **出どころ**: 開発計画書 `dev-meetings/2026-12-22_smooth-motion.md`（4案・承認済 2026-12-22／順番 ④→①→②→③ → 第5フェーズ）の**フェーズ1＝④**。1フェーズ＝依頼書1枚（計5枚）の**1枚目**。
- **触るファイル**（予定・承認後に実装窓が名前で確定）:
  - `index.html`（`slideAnim` の ease 式1行・定数 `HERO_POST_SLIDE_MS` / `MOVE_POST_MS`・`?curve` の読み1関数・changelog 1行）
  - `tools/measure_smooth_motion.js`（受入の目盛りを足す＝**ゲーム変更とは別コミット**・§8）
  - 本依頼書 / `実装依頼書/README.md`（承認時に行を更新）
- ⛔ **触らないファイル**: `index.html` の **`dfCornerCheck` / `dfCornerChoice` まわり**（技能判定パネル／罠の選択の器のコーナー配置 CSS・JS）と **`tools/verify_corner_check.js`**。読むのは可。本チケットの作業範囲には**入れない**。
  - ⚠ `index.html` は全ページ共有ファイル。`git add .` 禁止・**ファイル単位 add**・`git diff --cached index.html` を読んでから commit。コーナーチェックの hunk が混ざっていないことを必ず確認する。
- ⭐ **行番号は書かない**（別窓のコミットでずれる）。実装窓は着手前に **名前で** 測り直す（§2-5 のコマンド）。
- ⚠ これは**4案の土台**（ほぼ無リスク・探索にも即効く）。①〜③の前に入れて、①の設計中もゲームが滑らかに進む状態をつくる。`slideAnim` の ease を替え、タイル境界の「間（dwell）」を少し詰めるだけ。**`__simulResolving` 分岐（確定パス）は素通しで不変**＝simul 系はバイト不変。

---

## 承認の前に決めてほしいこと（番号付き・各点だけ読めば分かる）

> ⭐ すべて「おすすめ」を仮置きしてある。このまま承認なら、おすすめのとおり実装する。

1. **ease 曲線をどれにするか。**
   いまは easeInOutQuad（`t<0.5?2t²:1-(-2t+2)²/2`・ピーク速さ **×2.0**・両端で速度は0だが**加速度は段差**＝境界の jerk が大きい＝「とげとげ」の正体）。
   - **(あ) smootherstep（5次・おすすめ）** = `t³(t(6t−15)+10)`。**両端で速度も加速度も0**＝境界の jerk 最小。ピーク速さ **×1.875**（quad より少し低い＝「速くなった」感は出ない）。「入り弱め・着地ぬるっと」そのもの。
   - (い) easeInOutSine = `−(cos(πt)−1)/2`。ピーク速さ **×1.571**（最も低い）が、両端の**加速度は0でない**（jerk は quad と同型に残る）。いちばん穏やかだがキレは一番鈍る。
   - (う) quad 据え置き（ease は変えず「間」だけ詰める）。最小手だが「とげとげ」は残る。
   おすすめ = **(あ) smootherstep**（jerk 最小＝計画書④の受入「境界の jerk 低下」に直結・ピークが quad より低いので速くならない）。
   - ⛔ easeInOutCubic は**不採用**（ピーク速さ ×3.0＝中盤がキビキビ＝むしろ「速く・鋭く」なる＝「やわらげる」の逆）。
2. **タイル境界の「間」をどこまで詰めるか（`HERO_POST_SLIDE_MS` / `MOVE_POST_MS`）。**
   いまは両方 **120ms**。
   - (あ) **両方 120 → 80ms（おすすめ）**。約 1/3 詰める。谷の“幅”が縮んで流れが続く。
   - (い) 両方 120 → 90ms（控えめ）。
   - (う) 両方 120 → 70ms（強め）。
   おすすめ = **(あ) 80ms**。※ `HERO_POST_SLIDE_MS` と `MOVE_POST_MS` は**揃える**（探索と戦闘で間の長さを合わせる）。
3. **巡航そのものの速さ（`HERO_SLIDE_MS` / `MOVE_SLIDE_MS` = 現在 380ms）を詰めるか。**
   おすすめ = **据え置き（380 のまま・変えない）**。④は「ease の形」と「着地後の間」だけで、**1タイルを渡る時間（巡航速度）は変えない**（判断点③「速くなったと感じさせない」を守る）。詰めると移動が速く見えて弓・呪文の間合い感（P5/P6）が狂うため。

⛔ 下は**聞かずに決めた**（既定が明らか）:
- `slideAnim` の **`window.__simulResolving` 分岐は1行も変えない**（確定パス＝ここは ease を通らず `setPos(toX,toY)` で即確定するだけ。§2-2）。
- 撤退スイッチ名は計画書の判断点④どおり **`?curve`** 据え置き・既定 ON。
- 探索の仲間追従の間（explore 側の explicit `postSleep:40/30`）は**触らない**（④の `MOVE_POST_MS` 変更の射程外・§2-1）。

---

## 1. 目的

ダンジョンの移動（戦闘の前進・探索の歩き）は、1タイルごとに `slideAnim` が **easeInOutQuad** で加減速する＝**各タイルの頭と尻で速さが0**になり、さらに着地後に `*_POST_MS=120ms` の「間」が入る。直線を何マスも歩くと**タイルの数だけ速さが脈動（カクカク）**し、これが実測（計画書・第1段②）で出た「止まりの谷」の“とげとげ”の下地になっている。

④は**根本対策ではなく土台**。ease を**より滑らかな曲線**（両端の jerk を消す）へ替え、タイル境界の「間」を少し詰める。**関数・定数の差し替えだけ**で「とげとげしさ」を減らし、①（連続グライド）の設計中もゲームが滑らかに進む状態をつくる。

**ユーザー決定（2026-12-22）**:
- 計画書④を**既定 ON**（判断点①）・**巡航速度は現行に合わせる**（判断点③）・**スイッチ名は `?curve` 据え置き**（判断点④）・**1フェーズ＝依頼書1枚**（判断点⑤）で実装する。順番は ④→①→②→③ の1枚目。
- ⭐ 不採用: easeInOutCubic（速く・鋭くなる＝「やわらげる」の逆・§承認前1）／斜め経路（別案②(b)・壁抜け）。

---

## 2. 着手前の実測（この窓が本番コードと実ファイルで確かめた事実・基準 HEAD `f333d57`）

### 2-1. ease と「間」の定数・呼び口（全数・`index.html` を名前で grep）

| 記号（名前） | 現在値 / 中身 | 読まれる所（名前） | ④の対象 |
|---|---|---|---|
| `slideAnim` の ease 式 | `const eased = t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t+2,2)/2;`（easeInOutQuad・**非 resolving 枝のみ**） | 全移動の1本道（戦闘・探索とも） | **替える**（判断点1） |
| `HERO_SLIDE_MS` | `380`（タイル間スライド・探索の主人公） | `heroSlideOneTileExplore` | **据え置き**（判断点3） |
| `HERO_POST_SLIDE_MS` | `120`（着地後の間） | `heroSlideOneTileExplore` の尻 `await sleepMs(HERO_POST_SLIDE_MS)`（**1か所**） | **詰める**（判断点2） |
| `MOVE_SLIDE_MS` | `380`（タイル間スライド・戦闘移動） | `allyAdvanceTowardPoint` ほか | **据え置き**（判断点3） |
| `MOVE_POST_MS` | `120`（着地後の間） | 直読み `await sleepMs(MOVE_POST_MS)`（**1か所**）＋ `const postSleep = (opts.postSleep != null) ? opts.postSleep : MOVE_POST_MS;`（**2か所**＝戦闘移動の既定） | **詰める**（判断点2） |

- ⭐ **探索の仲間追従**（`exploreAllyTurn` / `exploreRallyToPlayer` / 道中詠唱）は `allyAdvanceTowardPoint` を **explicit `postSleep:40`（救済は 30）** で呼ぶ＝`MOVE_POST_MS` の既定を**通らない**。だから④の `MOVE_POST_MS` 変更は**戦闘移動の間だけ**に効き、**探索の仲間の 640ms 直列ずらし（＝`verify_simul_explore` の 2a/2b が見る値）は不変**（§6・§8）。
- ⭐ `slideAnim` の **`__simulResolving` 分岐**（確定パス）は `setPos(toX,toY)` で即確定するだけで **ease を1行も通らない**。④の ease 差し替えは**この分岐に無関係**＝simul 系はバイト不変（§2-2）。

### 2-2. ⚠ 設計上の罠 — ease を替える場所は「生の見た目経路」だけ

`slideAnim` は冒頭に `if (window.__simulResolving) { setPos(toX,toY); …記録… return; }` の確定パス枝を持ち、ease を使う `requestAnimationFrame(step)` の本体は**その後ろ**（非 resolving のときだけ走る）。

- ④で替えてよいのは **`const eased = …` の1行だけ**（非 resolving 枝の本体）。
- ⛔ **`if (window.__simulResolving) { … }` の中は1バイトも変えない**。ここを触ると simul-combat / simul-explore の「控える `moves` 配列」が変わり、`simulReplay` / `simulExploreReplay` の再生がずれる（＝simul 系が崩れる）。
- この罠の機械検査 = §8 の負のコントロール `touchresolving`（resolving 枝の `setPos(toX,toY)` を ease 経由にすり替える改悪）で、`verify_simul_explore` が**赤**になることを確認する。

### 2-3. ピーク速さ（曲線の形）の実測と採用値

1タイル＝距離 D を時間 T で渡るとき、ease の**ピーク速さ**（= D/T の何倍か）で「中盤のキビキビ感」が決まる（T は不変なので平均速さは不変＝「速くなった」感はピークと両端の形で決まる）。

| ease | ピーク速さ（×平均） | 両端の加速度 | 体感 |
|---|---|---|---|
| easeInOutQuad（現在） | **×2.0** | **段差あり**（jerk 大） | 現状の“とげとげ” |
| smootherstep 5次（採用案・判断点1(あ)） | **×1.875** | **0**（jerk 最小） | 入り弱め・着地ぬるっと |
| easeInOutSine（判断点1(い)） | ×1.571 | 0でない | 最も穏やかだがキレ鈍 |
| easeInOutCubic（⛔不採用） | ×3.0 | 段差あり | 速く・鋭くなる＝逆 |

- 採用案 smootherstep は**ピークが quad より低い（1.875 < 2.0）**＝速くは見えない。かつ**両端の加速度0**＝境界の jerk が最小（計画書④の受入「jerk 低下」に直結）。

### 2-4. 定数の採用値（判断点のおすすめ）

| 記号 | 現在 | → 採用案（おすすめ） |
|---|---|---|
| `slideAnim` の ease | easeInOutQuad | **smootherstep 5次** `t*t*t*(t*(t*6-15)+10)` |
| `HERO_POST_SLIDE_MS` | 120 | **80** |
| `MOVE_POST_MS` | 120 | **80** |
| `HERO_SLIDE_MS` | 380 | **380（据え置き）** |
| `MOVE_SLIDE_MS` | 380 | **380（据え置き）** |

### 2-5. 再測定コマンド（実装窓が名前で測り直す）

```
grep -n "const eased = t < 0.5" index.html
grep -n "const HERO_SLIDE_MS\|const HERO_POST_SLIDE_MS\|const MOVE_SLIDE_MS\|const MOVE_POST_MS" index.html
grep -n "function slideAnim\|__simulResolving" index.html
grep -n "sleepMs(HERO_POST_SLIDE_MS)\|sleepMs(MOVE_POST_MS)\|opts.postSleep != null" index.html
# 前後の計測（本体の外・PNG と JSON を logs へ）:
node tools/measure_smooth_motion.js --port 9131
```

### 2-6. changelog の要否

`scripts/hooks/check_changelog.py` の `GAME_LOGIC` = `("index.html","tavern.html","audio.js")`（毎回読む）。
本チケットの**本体コミットは `index.html` を触る → changelog 必須**。プレイヤーに見える変化が実在する（動きの“とげとげ”が減る）＝嘘要約でないので正当に書ける（§10）。
※ `tools/measure_smooth_motion.js` の編集コミット・本依頼書・README は**トリガー外**（changelog 不要）。

---

## 3. 変更範囲

| ファイル | 変更 |
|---|---|
| `index.html` | ① `?curve` の読み（関数1本・既定 ON・判断点4）／ ② `slideAnim` の `const eased = …` 1行を `curveMode()` で分岐（ON=smootherstep／OFF=今の easeInOutQuad）／ ③ `HERO_POST_SLIDE_MS`・`MOVE_POST_MS` を 120→80 かつ `?curve=0` では 120 に戻る形へ（定数を関数読みにするか、`sleepMs(curveMode()==="on" ? 80 : 120)` 等。**`__simulResolving` 枝は不変**）／ ④ changelog 1行 |
| `tools/measure_smooth_motion.js` | 受入の目盛りを足す（dwell 時間・境界 jerk）＝**ゲーム変更とは別コミット**（§8・計画書の規則） |
| 本依頼書 / `実装依頼書/README.md` | 承認時に行を更新（§13 に行の文面） |

⛔ **`dfCornerCheck` / `dfCornerChoice` まわり と `tools/verify_corner_check.js` は開かない**（§冒頭）。
⛔ `__simulResolving` 枝・`HERO_SLIDE_MS` / `MOVE_SLIDE_MS`（巡航速度）・探索の explicit `postSleep:40/30` は**動かさない**。

---

## 4. STEP1 — `?curve` の読み（作法）

`const` に畳まず関数に（TDZ 回避・try/catch・ページ内完結）。

```js
function curveMode() {                 // "off" | "on"
  try { return new URLSearchParams(location.search).get("curve") === "0" ? "off" : "on"; }
  catch (e) { return "on"; }           // 既定 ON（判断点1〜3のおすすめを ON 側に置く）
}
```

## 5. STEP2 — `slideAnim` の ease 差し替え（**非 resolving 枝の1行だけ**）

```js
// 非 resolving 枝の本体（requestAnimationFrame(step) の中）。
// ⛔ 上の if (window.__simulResolving) { … } は 1 バイトも触らない（§2-2）。
const eased = (curveMode() === "on")
  ? t * t * t * (t * (t * 6 - 15) + 10)                 // smootherstep 5次（両端 jerk 0・ピーク×1.875）
  : (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);  // 従来 easeInOutQuad（?curve=0）
```

## 6. STEP3 — 「間」を詰める（判断点2・`?curve=0` で従来へ）

`HERO_POST_SLIDE_MS` / `MOVE_POST_MS` を 120→80 にしつつ、`?curve=0` では 120 に戻せる形にする（例：読む所で `curveMode()==="on" ? 80 : 120`、または `postSlideMs(HERO_POST_SLIDE_MS)` のような小関数で `?curve=0` のとき元値を返す）。
- ⛔ 変えるのは **`sleepMs(HERO_POST_SLIDE_MS)`（探索の主人公の尻・1か所）** と **戦闘移動の `MOVE_POST_MS` 系（直読み1＋既定2か所）** だけ。
- ⛔ 探索の仲間追従の explicit `postSleep:40/30` には**触らない**（④の射程外・§2-1）。

---

## 7. 撤退スイッチ

- **`?curve=0`** … ease を従来 easeInOutQuad へ・「間」を 120ms へ戻す（＝④の変更すべてが従来の姿へ）。
- 既定（クエリ無し）= **ON**（判断点1〜3のおすすめ）。
- ⚠ 判定位置 = `index.html` 内で完結。ページ遷移はまたがない（ダンジョン移動は index.html 内）。セーブには一切書かない（見せ方だけ）。
- ⚠ `__simulResolving` 枝は ease も「間」も通らないので、`?curve` の値に関わらず simul 系はバイト不変。

---

## 8. 受入条件 — `tools/measure_smooth_motion.js`（**目盛りを足す**・計測専用）

**方針**: ④は谷の**数**（`stop_valleys`）を減らす案ではない（止まりは①で消す）。④が変えるのは **(a) 境界の jerk（曲線の形）** と **(b) 着地後の dwell（間）** の2つ。現在の `measure_smooth_motion.js` はワールド座標から谷の数・直角回数・vmax を出すが、**jerk と dwell 時間は出していない**。そこで**受入の前工程として**（計画書の規則どおり**ゲーム変更とは別コミット**で）次を足す:

### ⚠ 計測機構（足す目盛り）
- **boundary_jerk** = 平滑速さ系列の**2階差分**の、谷の近傍での代表値（例 95 パーセンタイル）。smootherstep は quad より小さくなる。
- **dwell_ms** = 各谷で速さが movingThresh 未満だった**連続時間**の中央値（＝タイル境界で止まっている時間）。`*_POST_MS` を詰めると縮む。
- **const 直読み** = `index.html` を Node 側で読み、`HERO_POST_SLIDE_MS` / `MOVE_POST_MS` の**現値**と `const eased =` の式を拾って summary に出す（定数チェック）。
- ⚠ 既存の出力（`stop_valleys`・`right_angle_turns`・`vmax`・`span`）は**消さず**に残す（④では谷数・直角回数は**ほぼ不変**のはず＝それも記録として見る）。

### §0 装置（先に母集団を確かめる）
- **(0a)** 計測が探索・戦闘のサンプルを実際に取れている（`samples.length > 0`・`span > 0`）。空振りなら全 assert が無意味。
- **(0b)** `const eased =` と `*_POST_MS` を**実ファイルから拾えている**（表を写経しない）。

### §1 ④の効き（ON＝既定）
- **(1a)** ON と `?curve=0` を**2腕**で測り、ON の **boundary_jerk < OFF**（曲線がやわらかい）。
- **(1b)** ON の **dwell_ms < OFF**（間が縮んだ）。かつ const 直読みで `*_POST_MS` が 80（OFF 相当は 120）。
- **(1c)** ON の **vmax ≤ OFF × 1.05**（＝「速くなっていない」。smootherstep はピークが低いので超えないはず＝巡航据え置きの裏取り）。

### §2 恒等（非退行・④が壊さない量）
- **(2a)** `stop_valleys`（谷の数）が ON/OFF で**ほぼ同じ**（④は谷を消す案ではない＝数は不変・①で消す）。
- **(2b)** `span`（移動距離）・`right_angle_turns`（直角回数）が ON/OFF で一致（経路は不変）。

### ⛔ 測らないこと
- 「どのくらい滑らかか」の**好み**（smootherstep vs sine・80 vs 70/90）＝目と手で動かす余地（§承認前1・2）。
- 見た目の美しさ（素の速度の目視＝依頼者判断・§9）。

### 負のコントロール（`--negative` で道具に内蔵・赤くならなければ exit 1）
| 変異 | 注入する欠陥 | 赤くなるべき節 |
|---|---|---|
| `sharpstep` | ease を鋭いステップ（`eased = t < 1 ? 0 : 1` 相当）に | (1a)（boundary_jerk が悪化して OFF を超える） |
| `nodwelltrim` | `*_POST_MS` を 120 のまま（詰めない） | (1b)（dwell が縮まない・const が 120 のまま） |
| `fastcruise` | `HERO_SLIDE_MS`/`MOVE_SLIDE_MS` を詰めて巡航を速く | (1c)（vmax が OFF×1.05 を超える＝巡航据え置き違反） |
| `touchresolving` | `slideAnim` の `__simulResolving` 枝の `setPos(toX,toY)` を ease 経由へ（§2-2 の罠） | `verify_simul_explore` が赤（別ツール・下記） |

⭐ **§2-2 の罠を再現する変異 = `touchresolving`** を必ず当てる（resolving 枝を触ると simul が崩れることの機械検査。これは `measure_smooth_motion.js` ではなく `verify_simul_explore.js --negative` 側で見る）。

### 既存 golden の非退行（実装後に必ず・既定＝`?curve` ON で走らせる）
基準は着手前（`f333d57`）の色。④は timing の見た目だけ＝論理不変なので緑のはず:
- **`verify_simul_explore`** 素 **14/14** ＋ `--negative` **5/5**（⚠ 2a/2b は壁時計依存＝1本ずつクリーンに起動。④は explore の explicit `postSleep` を触らないので 640ms ずらしは不変）。
- **`driver_grid_p5`** **103/103**（autoplay 無し・盤面凍結＝幾何直読み＝timing 無関係）。
- 素速度 realplay: **`probe_raider_a2_realplay`** 12/12 / **`probe_temple_a2_realplay`** 5/5 / **`probe_wreck_realplay`** 7/7（論理依存＝ease 無関係）。
- autoplay 系（timing を無視）: **`driver_graph_arrows`** 80/80 / **`driver_trap_disarm`** 44/44。

⚠ 基準値は 2026-12-22 時点。**走らせて違ったら期待値を書き換える前に理由を突き止める**（別窓のコミットで動くことがある）。

---

## 9. 実機/実感の確認（ここが本当の受入）

⚠ ローカルは http 起動が必須。素の速度（`?autoplay` なし）で:
- 戦闘の前進・探索の歩きの“とげとげ”（タイル境界のカクつき）が和らいだか。
- **速くなった感が出ていないか**（巡航据え置きの体感確認・判断点3）。
- `?curve=0` で従来の動きに戻るか。
- iPhone でフレームを落とさないか・ピクセル絵がにじまないか（最終描画 translate の整数丸めは①以降で本格化。④では形の差し替えのみ）。
- smootherstep（おすすめ）か easeInOutSine か、80ms か 70/90ms か＝**目で好みを決める余地**（§承認前1・2）。

---

## 10. changelog（⚠ `index.html` を触るので必須・**本体コミットで**）

```
py tools/add_changelog.py "<b>キャラの動きをなめらかに</b> — 1マスごとの加速と着地をやわらげ、歩き・前進のカクつきを抑えた。"
```
※ `tools/measure_smooth_motion.js` だけのコミット・本依頼書・README はトリガー外（changelog 不要）。

---

## 11. やらないこと

- ⛔ **①（戦闘の連続グライド）／②（角の見た目カーブ）／③（向き補間＋歩きゆれ）／第5フェーズ（探索の連続歩き）**＝それぞれ別フェーズ・別依頼書（計画書のフェーズ表）。④は ease と「間」だけ。
- ⛔ 巡航速度（`HERO_SLIDE_MS` / `MOVE_SLIDE_MS` = 380）の変更（判断点3・据え置き）。
- ⛔ `slideAnim` の `__simulResolving` 枝・探索の explicit `postSleep:40/30`・`aStar`・`cameraFollowTick` の変更。
- ⛔ 斜め経路（②(b)・壁抜け）・町/酒場/ワールドの歩き（別エンジン＝別チケット）。
- ⛔ `dfCornerCheck` / `dfCornerChoice` / `tools/verify_corner_check.js`（別領域・§冒頭）。新規アセット・新 SFX。

---

## 12. 実装結果（2026-12-22・非対話の実装窓・branch `duet/20261222-191248`）

### コミット（それぞれ別・依頼どおり4本）
| # | hash | 件名 |
|---|---|---|
| 1 | `03de4a7` | docs(impl-request): フェーズ④『ease をやわらげ間を詰める』を承認済へ(おすすめのまま) ＝本依頼書 §3 ステータス＋`README.md` 行を**承認済(2026-12-22・おすすめのまま)**へ |
| 2 | `34447c5` | tools(smooth-motion): measure に受入の目盛りを追加(§8・ゲーム変更とは別) |
| 3 | `cf392ad` | feat(smooth-motion): 1タイルの ease を smootherstep へ・着地後の間を80msへ(§4〜§6)＋ changelog |
| 4 | （本コミット） | docs(impl-request): §12 実装結果を記録 |

### 実装した中身（判断点のおすすめのまま）
- **判断点1 = (あ) smootherstep 5次**。`slideAnim` の**非 resolving 枝の `const eased` 1行だけ**を
  `(curveMode()==="on") ? t*t*t*(t*(t*6-15)+10) : 従来 easeInOutQuad` に。⛔ `__simulResolving` 枝は**バイト不変**（`git diff --cached index.html` で確認・差分は意図した5 hunk のみ、cornerCheck 混入なし）。
- **判断点2 = (あ) 120→80**。`postSlideMs(baseMs){ return curveMode()==="on" ? 80 : baseMs; }` を新設し、
  `sleepMs(HERO_POST_SLIDE_MS)`（探索主人公・1か所）/ `sleepMs(MOVE_POST_MS)`（直読み1か所）/ 戦闘移動の既定
  `const postSleep = … : MOVE_POST_MS`（`enemyAdvanceOneTile`・`allyAdvanceTowardPoint` の2か所）を `postSlideMs(…)` 経由へ。
  定数 `HERO_POST_SLIDE_MS` / `MOVE_POST_MS` の値（120）自体は不変＝`?curve=0` で元値に戻る。
  ⛔ 探索の仲間追従の explicit `postSleep:40/30` は**触っていない**（既定を通らないため不変）。
- **判断点3 = 据え置き**。`HERO_SLIDE_MS` / `MOVE_SLIDE_MS`（380）は不変。
- `curveMode()`（`?curve=0`→off / それ以外→on・try/catch・既定 ON）を新設。セーブには一切書かない。

### 受入（`measure_smooth_motion.js`・§8）— すべて緑
- **positive 2腕（ON vs OFF）= 8/8 緑**: boundary_jerk ON=0.020 < OFF=0.061 / const curveOnPostMs=80(<120) /
  dwell ON=173 < OFF=182 / vmax ON=0.463 ≤ OFF 0.465×1.05 / stop_valleys 5=5 / span 576=576・turns 0=0 /
  §0 装置（サンプル取得・const 実読み smootherstep=true）も緑。
- **負のコントロール 3 変異 = 3/3 予告どおり赤**: `nodwelltrim`→1b-const 赤（curveOnPost=120）/ `fastcruise`→1c 赤（vmax 1.19 > OFF×1.05）/
  `sharpstep`→1a 赤（jerk ON=0.134 > OFF=0.066）。

### golden 非退行（素速度 realplay / autoplay・いずれも基準どおり）
`verify_simul_explore` 素 **14/14** ＋ `--negative` **5/5**（logicdrift/serialvisual/latchearly/novalve/orderswap 全て予告どおり赤。
serialvisual・latchearly は 5 連続起動で protocolTimeout(exit3)になり**単独で再実行して赤を確認**＝壁時計由来の空振り）/
`driver_grid_p5` **103/103** / `probe_raider_a2_realplay` **12/12** / `probe_temple_a2_realplay` **5/5** /
`probe_wreck_realplay` **7/7** / `driver_graph_arrows` **80/80** / `driver_trap_disarm` **44/44**。
（OFF 腕の探索は仲間の 640ms 直列ずらしが維持＝`verify_simul_explore` 2b で gaps≈[656,672]ms を実測・探索の `postSleep` 不変の裏取り）

### 判断したこと（非対話なので妥当側を選んだ点）
1. **§8 sharpstep の変異内容を依頼書の `t<1?0:1` から替えた**。`t<1?0:1`（位置ステップ）は 1 フレーム 48px のワープ状になり
   `vmax` が p95=0→`||1` フォールバックへ落ち jerk が 0 になって**担当の 1a を鳴らせなかった**（実測）。線形 `t` もピークが低く
   jerk が quad を下回り不発。最終的に **smootherstep＋3周期のさざ波**（両端 0 で着地位置不変）にして jerk を quad の約2倍へ押し上げ、
   安定して 1a を赤にした（負のコントロールの判定は「担当の節が赤」＝巻き添えの 1c/2a 赤は許容）。この経緯は `measure_smooth_motion.js` のコメントに明記。
2. **touchresolving（§8 の罠の手検査）は「resolving 枝の setPos を ease 経由にしても verify_simul_explore は赤にならない」という結果**だった。
   静的な中点 setPos も、非同期の smootherstep アニメ setPos も試したが**どちらも 14/14 のまま**。`probe_simul_realtime`（戦闘）も 10/10 のまま。
   理由＝控える `moves` 配列（from/to/dur）は不変なので**再生が最終位置へ正しく着地**し、探索の論理は**事前スナップショット（電車順）**を読むため
   瞬間の confirm 座標は論理の着地に効かない。つまり罠が効くのは**記録する moves/confirm のターゲットを壊したとき**で、それは
   組み込み負のコントロール `logicdrift`（confirm のターゲットを壊す）が**1a で赤**になり既に担保している。いずれにせよ ④ は resolving 枝を
   **バイト不変**にしているので simul は影響なし（素 14/14・realtime 10/10 で確認）。手検査の一時変更は**元に戻し済み・コミットに入れていない**。
3. **dwell の縮みは実測 9ms（ON 173 / OFF 182）と小さい**。smootherstep は quad より両端がゆるく「間」の前後に低速の尾が伸びるため、
   120→80 の 40ms 差が尾で相殺される。判定の本体は **const 直読み（ON=80）**＝確実側で、dwell は補助。ON<OFF は満たしている。

### 残り（実機・依頼者判断＝§9）
- 素の速度での**体感**: 歩き・前進の“とげとげ”が和らいだか／速くなった感が出ていないか／`?curve=0` で従来へ戻るか／iPhone でのフレーム落ち・絵のにじみ。
- smootherstep か easeInOutSine か・80ms か 70/90ms か＝**目で好みを決める余地**（§承認前1・2）。計測は ON<OFF を裏取るだけで好みは判定しない。
- 参考スクショ（コミットしない）= 作業場所 `tmp/curve_on.png` / `tmp/curve_off.png`（素速度・探索フェーズ）。計測グラフ = `logs/20261222-150253/smooth_motion_overview.png`。

---

## 13. `実装依頼書/README.md` へ足す行（§11 の文面）

> この窓（非対話）は承認ダイアログを出さない。坂田さんの承認（2026-12-22）は計画書 `dev-meetings/2026-12-22_smooth-motion.md` の「承認の記録」に記録済みのため、**本窓で承認待ち行として README へ追加する**（下の文面）。

```
| — | [2026-12-22_smooth-motion-ease.md](2026-12-22_smooth-motion-ease.md) | **起草・承認待ち**(2026-12-22) | 0% | 動きを滑らかに・フェーズ④（4案の土台）= `slideAnim` の easeInOutQuad を **smootherstep 5次**（両端 jerk 0・ピーク×1.875＝速くならない）へ替え、`HERO_POST_SLIDE_MS`/`MOVE_POST_MS` を 120→80 に詰める。巡航（`*_SLIDE_MS`=380）は据え置き（判断点3）。⭐ **`__simulResolving` 枝は素通しで不変**＝simul-combat/explore はバイト不変（負のコントロール `touchresolving`）。撤退 `?curve=0`・既定 ON。受入 = `measure_smooth_motion.js` に dwell/jerk の目盛りを足して ON<OFF を確認（別コミット）＋ `verify_simul_explore`/`driver_grid_p5`/realplay 非退行。⛔ `dfCornerCheck`/`verify_corner_check.js` は触らない。⛔ 番号は振らない（#120 以降の運用） |
```
