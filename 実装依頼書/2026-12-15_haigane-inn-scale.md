# 眠れる猪亭(灰鐘の修道院 第1話の宿)の縮尺を銀の鹿亭と完全に同じにする

- 日付: 2026-12-15
- 対象: `tavern.html`(宿 `#haiganeInnViewport` を `js/map-walk.js` で歩く画面)
- 依頼者の言葉: 「キャラの大きさも店の大きさも、銀の鹿亭と完全に同じにしてください。今はキャラに
  フォーカスしすぎて周りが見えないので、そこを直したいです。」

---

## 0. 結論(先に)

既定で、宿の人の倍率を **1**(銀の鹿亭と同じ 96px 描画)にし、宿の地図の倍率(zoom)を
銀の鹿亭と**一致**させた。撤退スイッチ `?innfit=0` で 12/14 の姿(人 2 倍・insets 無しの広い倍率)へ
1 バイトも変えず戻る。コミット = `d220a98`(本番)/ `33ea6ec`(検証)/ 本書(docs)。

---

## 1. 原因(計画窓の測定 + 実装窓の確認)

`tavern.html?haigane=1&handout=0` → `__haiganeTV.openInn()` を puppeteer で測ったところ、直し前は:

| 画面 | 銀の鹿亭 zoom / 主人公 | 宿 zoom / 主人公 |
|---|---|---|
| 390×844(isMobile・hasTouch) | 0.801042 / 76.9px | **0.879167 / 169px** |
| 1280×800(desktop) | 0.720833 / 69.2px | **0.833333 / 160px** |

差の原因は 2 つ:

1. **人が 2 倍**: 宿は `HAIGANE_INN_SPRITE_SCALE=2`(12/14 項目5 で家具に負けないよう拡大したもの)。
   主人公/村人の描画セル SP = 96×2 = 192px。
2. **insets(帯)を引いていない**: 宿の `MAP_WALK.create` に `insets` を渡しておらず、
   map-walk の既定 `{top:0,bottom:0}` を使っていた。銀の鹿亭は `#title` の下端(+8)と、
   compact では `#questBoard` ぶんの帯を可視域から引く。宿はそれを引かない分だけ
   `avail` が大きく、`zoom = avail/MAP_H` が大きく出ていた。

絵は 2 枚とも 15×10・1 マス 96px(1440×960)で家具の縮尺もほぼ同じ = **絵の描き直しは不要**。

---

## 2. 方針・やったこと(`tavern.html` のみ)

### ① 人の倍率を既定 1 へ(撤退 `?innfit=0` で 12/14 の 2 倍)

```
var HAIGANE_INN_FIT_OFF = (?innfit === "0");
var HAIGANE_INN_FIT     = !HAIGANE_INN_FIT_OFF && !HAIGANE_INN_MAP_OFF;   // 既定 true
var HAIGANE_INN_SPRITE_SCALE = HAIGANE_INN_FIT ? 1
                             : ((!HAIGANE_INN_MAP_OFF && !HAIGANE_INN_BIG_OFF) ? 2 : 1);
```

- 既定(fit)= 1 倍。`?innfit=0` のときだけ **12/14 の式そのまま**(v2=2 / `?innbig=0` で 1 / v1 は 1)。
- `?innbig=0`(人 1 倍)・`?innmap=0`(旧 v1・TILE 64)の意味は不変。fit 既定が 1 倍なので
  `?innbig=0` の結果も同じ 1 倍。`?innmap=0` は fit の対象外(従来どおり 1 倍・insets 無し)。

### ② 地図の倍率を銀の鹿亭と一致(insets を渡す)

宿の `MAP_WALK.create` に `insets: haiganeInnInsets` を渡す。`haiganeInnInsets` は fit のとき
**銀の鹿亭(`initTavernMap` の `insets()`)と同じ DOM** を読む:

- 上辺 = `#title` の `getBoundingClientRect().bottom` + 8
- 下辺 = compact のとき `#questBoard` ぶん(`vh - questBoard.top + 6`、上限 `vh*0.35`)。
  高さ `vh` は `#tavernViewport.clientHeight`(= 銀の鹿亭が読むのと同じ要素)。
- compact の判定は `body.compact`(= 銀の鹿亭の `layout()` が毎回トグルする印)。

読む対象が銀の鹿亭と**同一**なので、帯も zoom も常に一致する。画面の回転・リサイズでも
両者が同じ DOM / `body.compact` を読むので一致が保たれる(カメラ規則は map-walk のまま)。

> ⚠ **なぜ式を「写した」か(写しを 2 つ作らない方が望ましい、の例外):**
> 銀の鹿亭の `insets()` は `initTavernMap` のクロージャの中にあり、共有するには seam
> (`__TAVERN_TV`)へ 1 行足す必要がある。しかしそれは **`initTavernMap` のバイトを変える**ため、
> 闇市の検証 `verify_plaza_map.js` の **(5a)**(`initTavernMap` を `5a588b5` とバイト一致で固定する
> ガード)が赤くなる(実測: seam に 1 行足すと +132 バイトで (5a) が落ちた)。依頼の
> 「⛔ 銀の鹿亭・闇市・js/tavern-map.js の見た目と挙動は変えない」を優先し、**`initTavernMap` は
> 1 バイトも触らず**、宿側に同じ式を置いて**同じ DOM を読む**形にした(結果は常に一致)。

---

## 3. 触っていないもの(依頼の ⛔)

- 銀の鹿亭(`initTavernMap` / `#tavernViewport`)・`js/tavern-map.js`・`js/map-walk.js` = 無変更。
- 闇市(ポドルプラザ・`#plazaViewport`・map-walk の他の利用)= 無変更(`insets:` は tavern.html に
  従来 0 件で、宿の 1 か所だけ新設 = 闇市の create は 1 ビットも変わらない)。
- 宿の歩ける表・村人の座標・札の位置・女将の位置 = 無変更(人が小さくなるだけ)。
  村人のタップの当たり・吹き出しは SP(=描画セル)に揃うので、小さくなった人に合う。

---

## 4. 検証(`tools/verify_haigane_ch1.js` ほか・前景)

| ドライバ | 結果 |
|---|---|
| `verify_haigane_ch1.js`(素) | **64/64 PASS** |
| `verify_haigane_ch1.js --mutate innnoinsets`(負制御) | ✓ 予告どおり (3-innbig-390)/(3-innbig-1280) が両方赤 |
| `verify_tavern_map.js`(銀の鹿亭 非退行) | **47/47 PASS** |
| `verify_quest_walk.js` | **25/25 PASS** |
| `verify_plaza_map.js`(闇市 map-walk 非退行) | 42/43 — **(5a) は緑に戻った**。残 1 = (5b) `js/npc-crowd.js` の**既存ドリフト**(本変更は npc-crowd.js を触っていない。git 差分にも無い) |

検証の言い直し:

- `(3-innbig)` →(既定 2 倍を確かめていた)→ `(3-innbig-390)` / `(3-innbig-1280)`:
  `measureScaleAt` で銀の鹿亭と宿を同じ画面サイズで並べ、**① 人の倍率 1 ② zoom 差 < 0.001
  ③ 主人公の描画差 ≤ 1px** を 390×844(compact)と 1280×800(desktop)で測る。閾値は緩めていない。
- `(5c-innfit0)`: `?innfit=0` で 12/14 の姿(spriteScale=2・主人公/村人 192px・v2)。
- 負制御 `innnoinsets`: 宿の create から `insets` を外すと広い倍率に戻り、両腕が赤。
- `(5b-innbig0)` は残置(人 1 倍 96px のまま緑)。

### 直し後の実測(= 銀の鹿亭と一致)

| 画面 | 銀の鹿亭 zoom / 主人公 | 宿 zoom / 主人公 |
|---|---|---|
| 390×844(compact) | 0.8010417 / 76.9px | 0.801042 / 76.9px |
| 1280×800(desktop) | 0.7208333 / 69.2px | 0.720833 / 69.2px |

---

## 5. 残り(実機確認)

- 実機(PC / iPhone)での目視。縦横の回転で一致が保たれるかの体感確認。
- `verify_plaza_map` の (5b) `js/npc-crowd.js` 既存ドリフトは本件と無関係(別途ベースライン更新で解消)。

---

## 1b. 仕上げ — `verify_plaza_map` (5b) の基準前倒し(`f92960b`)

(5b) の赤は宿の縮尺作業(`6247cd1`/`731f2c0`/`702fd2d`)が `js/npc-crowd.js` の
眠れる猪亭 (`HAIGANE_INN`) ブロックだけを v1→v2 へ正当に書き換えたドリフト。`NPC_REV=702fd2d`
を新設し npc-crowd.js の照合基準だけを last-touch へ前倒し(tavern.html(5a)/town.html は `5a588b5`・
BASE `c310d8c` は不動・check/閾値はそのまま)。**`verify_plaza_map` 43/43 PASS**(前 42/43)。
