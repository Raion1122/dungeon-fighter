#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
make_sea_wreck_maps.py — 近海の難破船 (sea-wreck) 専用の卓上バトルマップ 2 枚を
手続き的 (PIL + numpy) に描き起こす。

⚠⚠⚠ もう使っていない (2026-12-04 に codex1 の描き下ろしへ置き換え)。
   「船に見えない・海が見えない・港の倉庫の使い回しに見える」という指摘を受け、
   2026-12-04 に codex1 の dnd-map-maker へ描き下ろしを発注して作り直した
   (会議 dev-meetings/2026-12-04_sea-wreck-map-rebuild.md / 依頼文
   codex1/requests/2026-12-04_sea-wreck-maps.md)。現在 assets/room_sea-wreck_n0_map.jpg /
   _n1_map.jpg は、codex の sea-wreck-deck-v1.png / sea-wreck-cave-v1.png を
   tools/make_grid_map.py (GRIDS の sea-wreck-deck / sea-wreck-cave) で焼いたもの。
   ⛔ このスクリプトを走らせると、その焼き上がりを手続き生成の絵で**上書きしてしまう**ので走らせないこと。
   記録として残す (手続き生成の作り方の参考)。

⭐ なぜ手続き生成か:
  これまで sea-wreck は themeId=lost-cargo を流用し、絵も「港の倉庫 (n0big) /
  地下水道の祠 (n1big)」をそのまま借りていた。依頼者から「港の倉庫の使い回しに
  見える・もっと『幽霊船』に見せたい・砂浜(道中)→船内 という流れが欲しい」という
  要望が出たため、専用の 2 枚へ差し替える。60 分・非対話のブリッジ作業では
  ChatGPT/Codex の描き下ろし (起草→承認が要る) を回せないので、
  make_sahuagin_sprites.py と同じ方針で PIL により手続き的に焼く。

出力 (1536x1024 = 24列 x 16行 @ 64px/タイル・既存の room_*_map.jpg と同寸):
  assets/room_sea-wreck_n0_map.jpg … 砂浜に乗り上げた難破船の甲板 (道中・boarding)
                                      西端=濡れた砂浜/波打ち際 → 東へ進むと浸水した甲板
  assets/room_sea-wreck_n1_map.jpg … 海蝕洞に食い込んだ船尾・祭壇 (ボス)
                                      暗い岩窟 + 船の肋材 + 緑に光る船底水 + 祭壇

⚠ 障害物 (歩けないタイル) は index.html ROOM_PAINTINGS_DEF["sea-wreck"] の blocked
   マスクと**同一**にしてある (= lost-cargo のマスクを流用)。'#' タイルの上にだけ
   船の手すり・残骸・岩・祭壇を描き、'.' タイルは甲板板/砂/水にして、
   「絵に描いてある物の上は歩けない」という既存契約を保つ。敵スロットは全部 '.'。
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TILE = 64
COLS, ROWS = 24, 16
W, H = COLS * TILE, ROWS * TILE   # 1536 x 1024

# ── 歩行マスク (index.html と同一・lost-cargo 流用) ──────────────────────────
MASK_N0 = [
    "........................",  # 0  外周
    ".######################.",  # 1  北の舷側 (ポートの手すり・乗り上げた船体の縁)
    ".###.##..#######.....##.",  # 2  壊れた木箱・樽・折れた帆桁 (手すり沿い)
    "........................",  # 3
    "........................",  # 4
    "........................",  # 5
    ".#....................#.",  # 6  マストの根 (col1) / 東の砕けた梁 (col22)
    "........................",  # 7  ★入場の行 (col0 = 砂浜から甲板へ / col23 = 船倉への破孔)
    "......................#.",  # 8  東の破孔の縁 (col22)
    ".#......................",  # 9  マストの根 (col1)
    "........................",  # 10
    "........................",  # 11
    ".####...#...##...######.",  # 12  南の残骸 (樽・縄・割れた船板)
    ".#############...######.",  # 13  南舷の残骸
    ".#############...######.",  # 14  南舷の残骸
    "........................",  # 15  外周
]
MASK_N1 = [
    "........................",  # 0  外周
    ".######################.",  # 1  北の岩窟 + 船の肋材 + 光る船底水
    ".######################.",  # 2
    ".######################.",  # 3
    "....................###.",  # 4  東の祭壇の段 (col20-22)
    "....................###.",  # 5
    ".....................##.",  # 6  ★祭壇 (col21-22)
    ".....................##.",  # 7  ★入場の行 (col0 = 甲板からの梯子 / 祭壇 col21-22)
    ".....................##.",  # 8  祭壇
    "....................###.",  # 9
    "....................###.",  # 10
    ".....................##.",  # 11
    ".######################.",  # 12  南の岩窟 + 肋材 + 光る船底水
    ".######################.",  # 13
    ".######################.",  # 14
    "........................",  # 15  外周
]


def blocked(mask, c, r):
    if r < 0 or r >= ROWS or c < 0 or c >= COLS:
        return True
    return mask[r][c] == "#"


# ── ノイズ (value noise を upscale で滑らかに) ────────────────────────────────
def smooth_noise(h, w, scale, seed, octaves=3):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        s = max(2, int(scale / (2 ** o)))
        gh, gw = h // s + 2, w // s + 2
        g = rng.random((gh, gw)).astype(np.float32)
        img = Image.fromarray((g * 255).astype(np.uint8)).resize((gw * s, gh * s), Image.BICUBIC)
        acc += amp * (np.asarray(img, np.float32)[:h, :w] / 255.0)
        tot += amp
        amp *= 0.5
    acc /= tot
    acc -= acc.min()
    if acc.max() > 1e-6:
        acc /= acc.max()
    return acc


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def tint(n2d, lo, hi):
    """n2d(0..1) で lo..hi 色へ補間した HxWx3 を返す。"""
    h, w = n2d.shape
    out = np.empty((h, w, 3), np.float32)
    for i in range(3):
        out[..., i] = lo[i] + (hi[i] - lo[i]) * n2d
    return out


def vignette(img, strength=0.55, tint_rgb=(8, 14, 20)):
    w, h = img.size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = w / 2.0, h / 2.0
    d = np.sqrt(((xx - cx) / cx) ** 2 + ((yy - cy) / cy) ** 2)
    m = np.clip((d - 0.55) / 0.85, 0, 1) ** 1.6 * strength
    arr = np.asarray(img, np.float32)
    for i in range(3):
        arr[..., i] = arr[..., i] * (1 - m) + tint_rgb[i] * m
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def grain(img, amt=7, seed=1):
    rng = np.random.default_rng(seed)
    arr = np.asarray(img, np.float32)
    arr += (rng.random(arr.shape) - 0.5) * amt * 2
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


# ════════════════════════════════════════════════════════════════════════════
# n0 — 砂浜に乗り上げた難破船の甲板 (道中)
# ════════════════════════════════════════════════════════════════════════════
def make_n0():
    rng = np.random.default_rng(20261128)
    # 下地: 甲板板 (灰褐色・風化) を全面に。西端だけ後で砂へブレンド。
    plank_n = smooth_noise(H, W, 90, 11, 3)
    deck_lo = (58, 54, 48)     # 濡れた暗い板
    deck_hi = (118, 104, 86)   # 乾いた明るい板
    base = tint(plank_n, deck_lo, deck_hi)

    # 横板 (船の長手 = 東西方向に走る板) を行ごとに塗り分け + 木目 + 目地
    board_h = []
    y = 0
    while y < H:
        bh = int(rng.integers(40, 60))
        board_h.append((y, min(H, y + bh)))
        y += bh
    for (y0, y1) in board_h:
        tone = rng.uniform(-18, 18)
        base[y0:y1, :, :] = np.clip(base[y0:y1, :, :] + tone, 0, 255)
        # 目地 (板の境目) を暗く
        base[y0:y0 + 2, :, :] *= 0.55

    img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), "RGB")
    dr = ImageDraw.Draw(img, "RGBA")

    # 木目の筋 (横方向のかすれ)
    for _ in range(420):
        gy = int(rng.integers(0, H))
        gx = int(rng.integers(0, W))
        gl = int(rng.integers(40, 180))
        col = (30, 24, 18, int(rng.integers(26, 60)))
        dr.line([(gx, gy), (gx + gl, gy + int(rng.integers(-2, 3)))], fill=col, width=1)

    # ── 西端 (col 0-5.5): 濡れた砂浜/波打ち際へブレンド (= 道中の入口・乗り込み口) ──
    #   ★[2026-11-29] 公開ページ確認で「砂浜が最西端の細い帯(≒画像幅 5%)としてしか読めず、
    #     画面の主たる印象が甲板と水たまり」という指摘を受け、砂浜の面積を広げコントラストを上げた。
    #     波打ち際(海水の寄せ+泡) → 濡れた暗い砂 → 乾いた明るい砂 → 甲板 の 4 段で、
    #     「砂浜から甲板へ上がる流れ」が画面で読めるようにする。
    #   ⚠⚠ 盤面 (blocked マスク / 敵スロット / 入場 / 出口 / tileBounds) は一切不変 = 砂は '.' タイルの
    #     見た目を替えるだけ。敵の居る北西の板張り (col5-6) までは砂を強く伸ばさない (falloff で薄く)。
    #   ⚠ 旧実装の弱さの主因: sand_lo(120,108,86) が deck_hi(118,104,86) とほぼ同色で、かつ a**1.3 の
    #     急な減衰で最西端 ~1 タイルしか砂に見えなかった。→ 乾き砂を甲板よりはっきり明るくし、
    #     減衰を a**0.8 へ緩め、帯幅を 5.0→5.5 タイルへ広げる。
    #   ⚠ 後段の海霧 (冷たい灰) + ビネットが砂の暖色を灰へ寄せるので、砂は**甲板よりかなり明るく暖かい**
    #     色にし、西の col 0-3 は a=1 のベタ塗り (板の目地を完全に隠す) にして「砂地」とはっきり読ませる。
    SAND_W = int(5.5 * TILE)                              # 砂浜の帯の幅 (旧 5.0 → 5.5 タイル)
    SOLID_W = int(3.0 * TILE)                             # ベタ塗りの砂地 (西の 3 タイル)
    wet_lo, wet_hi = (120, 104, 80), (166, 148, 114)     # 波打ち際の濡れた砂 (暗め)
    dry_lo, dry_hi = (186, 168, 132), (224, 206, 166)    # 乾いた砂 (甲板よりはっきり明るく暖かい)
    sand_n = smooth_noise(H, SAND_W, 70, 23, 3)
    sand = np.empty((H, SAND_W, 3), np.float32)
    for cx in range(SAND_W):
        t = min(1.0, (cx / float(SAND_W)) * 1.6)         # 西=濡れ(0) → col ~2 で乾き(1)
        lo = lerp(wet_lo, dry_lo, t)
        hi = lerp(wet_hi, dry_hi, t)
        n = sand_n[:, cx]
        for i in range(3):
            sand[:, cx, i] = lo[i] + (hi[i] - lo[i]) * n
    arr = np.asarray(img, np.float32)
    for cx in range(SAND_W):
        if cx <= SOLID_W:
            a = 1.0                                       # 西の 3 タイルは完全な砂地 (目地を隠す)
        else:
            a = max(0.0, 1.0 - (cx - SOLID_W) / float(SAND_W - SOLID_W))  # col3→5.5 で甲板へ
        arr[:, cx, :] = arr[:, cx, :] * (1 - a) + sand[:, cx, :] * a
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
    dr = ImageDraw.Draw(img, "RGBA")
    # 乾き砂と甲板の境に、砂が甲板へ乗り上がる「渚の筋」(わずかに暗い湿り) を数本
    for _ in range(5):
        ly = int(rng.integers(3 * TILE, 13 * TILE))
        lx = SOLID_W + int(rng.integers(-20, 30))
        dr.line([(lx, ly), (lx + int(rng.integers(30, 80)), ly + int(rng.integers(-6, 7)))],
                fill=(120, 108, 86, 90), width=int(rng.integers(2, 5)))

    # 波打ち際: 最西端に海水の寄せ (半透明の潮を縦にぼかす) = 砂と水の境を画面で読ませる
    surf = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(surf)
    for _ in range(7):
        wx = int(rng.integers(0, int(1.6 * TILE)))
        ww = int(rng.integers(22, 62))
        sd.ellipse([wx - ww, -40, wx + ww, H + 40], fill=(70, 104, 112, 46))
    surf = surf.filter(ImageFilter.GaussianBlur(10))
    img = Image.alpha_composite(img.convert("RGBA"), surf).convert("RGB")
    dr = ImageDraw.Draw(img, "RGBA")
    # 泡の帯 (白い点描) を波打ち際に沿って広めに (旧 70px → 1.8 タイルへ)
    for _ in range(170):
        fx = int(rng.integers(0, int(1.8 * TILE)))
        fy = int(rng.integers(0, H))
        dr.ellipse([fx, fy, fx + int(rng.integers(10, 30)), fy + int(rng.integers(5, 12))],
                   fill=(230, 236, 234, int(rng.integers(55, 135))))
    # 潮だまり (小さな水たまり) を砂の上に (帯を広げたぶん東へ 1 タイル広く)
    for _ in range(6):
        px = int(rng.integers(20, 5 * TILE))
        py = int(rng.integers(TILE, H - TILE))
        pw, ph = int(rng.integers(40, 90)), int(rng.integers(24, 50))
        dr.ellipse([px, py, px + pw, py + ph], fill=(70, 104, 110, 120))
        dr.ellipse([px + 6, py + 4, px + pw - 6, py + ph - 4], fill=(96, 138, 142, 90))

    # ── 浸水した甲板の水たまり (開いたマスの中央部に散らす) ──
    for _ in range(26):
        c = int(rng.integers(5, 21))
        r = int(rng.integers(3, 12))
        if blocked(MASK_N0, c, r):
            continue
        x, y = c * TILE, r * TILE
        pw, ph = int(rng.integers(50, 130)), int(rng.integers(30, 70))
        dr.ellipse([x, y, x + pw, y + ph], fill=(44, 72, 78, 110))
        dr.ellipse([x + 8, y + 5, int(x + pw * 0.5), int(y + ph * 0.5)], fill=(150, 180, 178, 70))

    # ── 障害物を '#' タイルへ (手すり・残骸・マストの根) ──
    def dark_plank_block(x, y, w, h, base_col):
        dr.rectangle([x, y, x + w, y + h], fill=base_col + (255,))
        for k in range(y, y + h, 10):
            dr.line([(x, k), (x + w, k)], fill=(20, 16, 12, 120), width=1)
        dr.rectangle([x, y, x + w, y + h], outline=(18, 14, 10, 200), width=2)

    for r in range(ROWS):
        for c in range(COLS):
            if not blocked(MASK_N0, c, r):
                continue
            x, y = c * TILE, r * TILE
            if r <= 2:
                # 北舷の手すり/舷側 (濃い木)。上端ほど暗い船体
                col = lerp((40, 34, 28), (70, 60, 48), r / 2.0)
                dark_plank_block(x, y, TILE, TILE, col)
                # 手すりの支柱
                if r == 1 and c % 2 == 0:
                    dr.rectangle([x + TILE // 2 - 4, y - 10, x + TILE // 2 + 4, y + TILE], fill=(34, 28, 22, 255))
            elif r >= 12:
                # 南舷の残骸 (より荒れた暗色)
                col = lerp((36, 30, 26), (58, 48, 40), (14 - r) / 2.0 + 0.3)
                dark_plank_block(x, y, TILE, TILE, col)
            else:
                # 散発的な残骸 (マストの根・砕けた梁・木箱)
                col = (54, 44, 34)
                dark_plank_block(x + 4, y + 4, TILE - 8, TILE - 8, col)

    # マストの折れた根元 (col1 row6-9 付近) — 大きめの円柱
    mast_x = 1 * TILE + TILE // 2
    dr.ellipse([mast_x - 30, 6 * TILE - 10, mast_x + 30, 9 * TILE + 10], fill=(46, 38, 30, 255))
    dr.ellipse([mast_x - 22, 6 * TILE, mast_x + 22, 9 * TILE], fill=(78, 66, 52, 255))
    dr.ellipse([mast_x - 10, 7 * TILE, mast_x + 12, 8 * TILE], fill=(40, 32, 24, 255))

    # 東の破孔 (船倉への口・col22-23 row6-8) を暗く落とす = 「ここから船内へ」
    dr.polygon([(22 * TILE, 6 * TILE - 8), (W, 6 * TILE + 10),
                (W, 9 * TILE - 10), (22 * TILE, 8 * TILE + 16)],
               fill=(10, 12, 14, 235))
    dr.line([(22 * TILE, 6 * TILE - 8), (22 * TILE, 8 * TILE + 16)], fill=(28, 24, 20, 255), width=5)

    # 帆布の切れ端 / 縄 の飾り (平置き・開きマスの上にうっすら)
    for _ in range(7):
        c = int(rng.integers(6, 20)); r = int(rng.integers(3, 12))
        if blocked(MASK_N0, c, r):
            continue
        x, y = c * TILE + 10, r * TILE + 20
        dr.arc([x, y, x + 54, y + 40], 200, 360, fill=(90, 78, 60, 150), width=3)

    # 冷たい海霧 + ビネット
    mist = smooth_noise(H, W, 220, 77, 2)
    arr = np.asarray(img, np.float32)
    mcol = (150, 166, 170)
    for i in range(3):
        arr[..., i] = arr[..., i] * (1 - mist * 0.12) + mcol[i] * (mist * 0.12)
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    img = grain(img, 6, 3)
    img = vignette(img, 0.5, (14, 20, 26))
    return img


# ════════════════════════════════════════════════════════════════════════════
# n1 — 海蝕洞に食い込んだ船尾・祭壇 (ボス)
# ════════════════════════════════════════════════════════════════════════════
def make_n1():
    rng = np.random.default_rng(31415926)
    # 下地: 暗い岩窟。中央帯だけ後で腐った甲板板を乗せる。
    rock_n = smooth_noise(H, W, 80, 13, 4)
    rock = tint(rock_n, (26, 30, 34), (58, 64, 66))
    img = Image.fromarray(np.clip(rock, 0, 255).astype(np.uint8), "RGB")
    dr = ImageDraw.Draw(img, "RGBA")

    # 岩の割れ目 (暗い筋)
    for _ in range(140):
        gx = int(rng.integers(0, W)); gy = int(rng.integers(0, H))
        gl = int(rng.integers(30, 120)); ang = rng.uniform(-0.6, 0.6)
        dr.line([(gx, gy), (gx + gl, gy + int(gl * ang))], fill=(12, 14, 16, 120), width=int(rng.integers(1, 3)))

    # ── 中央帯 (rows 4-11) に腐った甲板板 (縦方向: 船尾の床板) ──
    plank_n = smooth_noise(8 * TILE, W, 70, 31, 3)
    planks = tint(plank_n, (46, 44, 38), (92, 82, 66))
    arr = np.asarray(img, np.float32)
    y0 = 4 * TILE
    for r in range(4, 12):
        for c in range(COLS):
            if blocked(MASK_N1, c, r):
                continue
            x, y = c * TILE, r * TILE
            arr[y:y + TILE, x:x + TILE, :] = planks[y - y0:y - y0 + TILE, x:x + TILE, :]
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
    dr = ImageDraw.Draw(img, "RGBA")
    # 板の縦目地
    for cx in range(TILE, 20 * TILE, int(TILE * 0.9)):
        dr.line([(cx, 4 * TILE), (cx, 12 * TILE)], fill=(18, 16, 12, 90), width=2)

    # ── 北/南の岩窟帯 (rows1-3, 12-14): 船の肋材 (暗い弧) + 光る船底水 ──
    def draw_rib(cx, top, bot, w):
        for col, wd in [((14, 16, 18, 255), w + 4), ((48, 42, 34, 255), w)]:
            dr.line([(cx, top), (cx - 10, (top + bot) // 2), (cx, bot)], fill=col, width=wd, joint="curve")
    for c in range(2, 22, 2):
        cx = c * TILE + TILE // 2
        draw_rib(cx, 1 * TILE - 6, 3 * TILE + 30, 7)         # 北の肋材
        draw_rib(cx, 12 * TILE - 30, 14 * TILE + 6, 7)       # 南の肋材
    # 光る船底水 (北 row3 下端 / 南 row12 上端) — 不気味な緑の瘴気
    for band_y in [3 * TILE + 8, 12 * TILE - 24]:
        for _ in range(60):
            wx = int(rng.integers(TILE, 21 * TILE)); wy = band_y + int(rng.integers(-14, 24))
            ww = int(rng.integers(30, 90)); wh = int(rng.integers(10, 26))
            dr.ellipse([wx, wy, wx + ww, wy + wh], fill=(40, 120, 86, 70))
            dr.ellipse([wx + 6, wy + 3, wx + ww - 6, wy + wh - 3], fill=(96, 190, 130, 55))

    # ── 中央に散らす水たまり・倒れたマスト・割れた樽 ──
    for _ in range(18):
        c = int(rng.integers(2, 19)); r = int(rng.integers(4, 12))
        if blocked(MASK_N1, c, r):
            continue
        x, y = c * TILE, r * TILE
        dr.ellipse([x, y, x + int(rng.integers(40, 110)), y + int(rng.integers(24, 56))], fill=(30, 74, 60, 95))
    # 倒れたマスト (斜め)
    dr.line([(4 * TILE, 5 * TILE), (14 * TILE, 10 * TILE)], fill=(26, 22, 16, 255), width=26)
    dr.line([(4 * TILE, 5 * TILE), (14 * TILE, 10 * TILE)], fill=(70, 60, 46, 255), width=18)
    # 割れた樽 2 つ
    for (bx, by) in [(6 * TILE, 8 * TILE), (11 * TILE, 6 * TILE)]:
        dr.ellipse([bx, by, bx + 54, by + 60], fill=(60, 48, 34, 255))
        dr.ellipse([bx + 8, by + 8, bx + 46, by + 52], fill=(34, 26, 18, 255))
        for k in range(by + 6, by + 56, 12):
            dr.line([(bx + 4, k), (bx + 50, k)], fill=(90, 74, 50, 200), width=2)

    # ── 西の入口: 甲板から降りる梯子 (col0-1 row6-8) = n0 との繋がり ──
    lx = 6
    dr.rectangle([lx, 6 * TILE, lx + 14, 9 * TILE], fill=(44, 36, 26, 255))
    dr.rectangle([lx + 40, 6 * TILE, lx + 54, 9 * TILE], fill=(44, 36, 26, 255))
    for k in range(6 * TILE + 8, 9 * TILE, 18):
        dr.line([(lx, k), (lx + 54, k)], fill=(70, 58, 42, 255), width=6)

    # ── 東の祭壇 (cols 20-22, rows 4-11): 不気味な緑の光 ──
    ax = 20 * TILE
    dr.rectangle([ax, 4 * TILE, W, 12 * TILE], fill=(40, 46, 48, 255))        # 祭壇の段 (石)
    dr.rectangle([ax + 6, 5 * TILE, W - 6, 11 * TILE], fill=(58, 64, 62, 255))
    dr.rectangle([21 * TILE, 6 * TILE, W - 10, 9 * TILE], fill=(30, 36, 36, 255))   # 祭壇の台
    dr.rectangle([21 * TILE + 6, 6 * TILE + 8, W - 16, 9 * TILE - 8], fill=(74, 92, 80, 255))
    # 緑の魔法光 (放射) — 祭壇中心
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gcx, gcy = int(21.7 * TILE), int(7.5 * TILE)
    for rad, a in [(320, 30), (230, 40), (150, 60), (80, 90)]:
        gd.ellipse([gcx - rad, gcy - rad, gcx + rad, gcy + rad], fill=(70, 210, 140, a))
    glow = glow.filter(ImageFilter.GaussianBlur(26))
    img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")
    dr = ImageDraw.Draw(img, "RGBA")
    # 蝋燭 (緑炎) を祭壇の段に
    for (cxp, cyp) in [(20 * TILE + 30, 5 * TILE), (20 * TILE + 30, 10 * TILE + 20),
                       (22 * TILE - 6, 4 * TILE + 30), (22 * TILE - 6, 11 * TILE - 10)]:
        dr.rectangle([cxp, cyp, cxp + 8, cyp + 26], fill=(210, 206, 180, 255))
        dr.ellipse([cxp - 4, cyp - 16, cxp + 12, cyp + 4], fill=(120, 255, 170, 220))

    # 緑に染まる海霧 + 強いビネット (屋内・陰鬱)
    mist = smooth_noise(H, W, 200, 91, 2)
    arr = np.asarray(img, np.float32)
    mcol = (46, 92, 74)
    for i in range(3):
        arr[..., i] = arr[..., i] * (1 - mist * 0.14) + mcol[i] * (mist * 0.14)
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    img = grain(img, 6, 5)
    img = vignette(img, 0.62, (6, 14, 12))
    return img


def main():
    out0 = os.path.join(ROOT, "assets", "room_sea-wreck_n0_map.jpg")
    out1 = os.path.join(ROOT, "assets", "room_sea-wreck_n1_map.jpg")
    make_n0().save(out0, "JPEG", quality=88)
    make_n1().save(out1, "JPEG", quality=88)
    print("wrote", out0)
    print("wrote", out1)


if __name__ == "__main__":
    main()
