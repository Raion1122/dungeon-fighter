# 戦闘中に仲間が前後に震える・1 コマで跳ぶ を直す

- **ステータス**: **完了** (2026-12-23・ブランチ duet/20261223-1845・基準 main `ac8097a`)
  - 道具 `tools/probe_combat_jitter.js` = `157807b` / 直し `index.html` slideAnim + changelog = `b33e29a`
- **元の要望**: 公開ページ (ac8097a) を heroAI を止めずに 1 コマずつ測ると、戦闘中に動いている仲間が
  前後に最大約 9px 震える (1 人で 11 回)・1 コマで約 150px 跳ぶことが 1 回あった。
  `?pace=0&glidewalk=0&curve=0` でも起きる。敵は測れていない。

## 原因 (2 つ。どちらも「1 人の位置を 2 つの書き方がぶつける」)

1. **滑りの 1 コマ目が負の時刻** — `slideAnim` の `step(now)` の `now` は rAF の「コマの始まり」の時刻。
   同じコマの中で後から呼ばれた滑り (前の滑りの終わり → `sleepMs(0)` → 次の滑り) では `now < startTime`
   になり `t` が負 → 巡航 (定速 `p=t`) と着地 (`p=2t-t²`) の 1 コマ目が**来た向きと逆へ**戻っていた
   (実測 2〜3px 戻って次のコマで 10px 前へ = 振れ幅 約 10px)。直線グライドの 1 マスごとのつなぎ目で出る。
   ease (smootherstep / quad) は負の t でもほぼ 0 なので、`?glidewalk=0` では見えない。
2. **探索の滑りが戦闘に食い込む** — 探索の 1 マス (主人公 `heroSlideOneTileExplore` / 仲間 `allyAdvanceTowardPoint` /
   敵 `enemyAdvanceOneTile` の steps:1) の途中で `runEncounter` が始まると、開戦の整列
   (`snapEnemyToTile` / `snapPlayerToTile` → `encGlideRun`) と、まだ回っている探索の滑りが
   **同じ人の x/y を毎コマ交互に書く** → 前後に震える / 整列の位置へ跳んでは戻る。
   `?pace=0&glidewalk=0&curve=0` でも起きるのはこちら (今日の速度の変更とは無関係)。
   実測: 敵 0 が探索の滑り (`enemyAdvanceOneTile` の setPos) と encGlide の 2 本に同じコマで書かれ、+9px → −3.6px。

## 直し (`index.html` slideAnim の中だけ・見た目だけ)

- `t = Math.min(Math.max(0, now - startTime) / durationMs, 1)` — 負の t を 0 で止める。
- `const startedOutsideEnc = !encounterActive;` — 戦闘の外で始まった滑りは、途中で戦闘が始まったら
  位置を書かない。rAF は回し続け、終わる時刻・resolve の時刻はそのまま (await の数・順番・sleepMs は不変)。
- 変えないもの: `__simulResolving` 枝・戦闘の中で始まった滑り・速さ・待ち・乱数・計算の順番。
- ⚠ 判断点: 開戦の瞬間に探索の滑りが残っていた人だけ、着く位置が「開戦の整列の位置」に決まる
  (今までは探索の滑りと整列のどちらが後に終わるかで決まっていた = 時間しだいの取り合い)。
  探索の滑りが残っていない開戦では何も変わらない。

## 数 (probe_combat_jitter・廃坑・seed 1234567・戦闘 30 秒以上)

| 版 | 腕 | 逆戻り (人ごと・最大の振れ幅) | 不正な跳び |
|---|---|---|---|
| ac8097a (直す前) | 既定 | 主人公 4 (10.8px)・敵0 1 (5.6px)・仲間 3 人 0 | 0 |
| ac8097a (直す前) | pace=0&glidewalk=0&curve=0 | 敵0 1 (3.6px) | 0 |
| 直した後 | 既定 | 全員 0 (seed 42 / 99 でも 0) | 0 |
| 直した後 | pace=0&glidewalk=0&curve=0 | 全員 0 | 0 |

- 150px の跳びはこの PC の流しでは出なかった。シャドウステップ (盗賊)・霧渡り (魔女) は姿を消してから
  移る正当な跳びで、道具は `hidden` として除く (seed 777 で 346px / 384px を確認)。
- 残り (直していない): 経路の押し通し (`firstTileStep` の push) で人のいるマスへ入ったあと、
  `resolveUnitOverlaps` が 1 コマ最大 6px ずつ押し出す折り返しが時々出る (seed 99 で仲間 1 回)。
  着くマスが変わる別の仕組みなので触らず、道具は `[参考] 重なりの押し出し` として別に数える。

## 検証 (直した後)

- probe_combat_jitter 3/3 (既定・pace=0&glidewalk=0&curve=0)。`--negative` (ac8097a) は両腕とも予告どおり赤。
- probe_simul_realtime 10/10 (同じ乱数で結果不変 I1〜I3 を含む) / measure_smooth_motion 25/25 /
  verify_simul_explore 14/14 (1 回目は protocolTimeout で測定不能 → 流し直しで緑) / verify_corner_check 20/20 /
  driver_grid_p5 103/103 / probe_raider_a2_realplay 12/12 / probe_temple_a2_realplay 5/5 /
  probe_wreck_realplay 7/7 / driver_graph_arrows 80/80 / driver_trap_disarm 44/44。
- probe_enc_glide: GL1 赤 (22.9px・enemy0)。ac8097a でも同じく赤 (24.3px・enemy0) = 前からの揺れ。E1 は緑。
