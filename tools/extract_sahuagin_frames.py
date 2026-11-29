#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""extract_sahuagin_frames.py — codex1 のサハギン素材 (6 コマ並びの source シート) を
透過・1 コマ分割した per-frame PNG へ切り出す (受け取り側の後処理)。

⭐ なぜ受け取り側で切るのか:
  サハギン / サハギンの長は codex1 (`dnd-monster-sprites`) に **シルエットから新規に**
  描き起こしてもらった (依頼文 codex1/requests/2026-11-29_sahuagin.md)。生成は完了し
  -source.png (2172x724・6 コマ横並び・背景 #ff00ff) が納品されたが、スキル既定の
  chroma-key 抜き → コマ分割 (safe_sprite_extract) が走り切る前に前回ランが途切れた。
  生成 (創作) は完了しているので二重発注はせず、残りの機械的な後処理 = この切り出しを
  受け取り側で行い、既存の tools/pack_codex1_sprites.py に渡せる per-frame PNG にする。

処理:
  1) マゼンタ (#ff00ff) のクロマキー抜き。背景度 = min(R,B) - G (マゼンタ超過)。
     青緑の主題は G が高いので掛からない。縁は despill (R,B を超過分だけ下げる)。
  2) 6 コマへ分割。walk は図の間に素直な隙間があるが、attack は銛を前へ突き出すコマが
     隣のコマへ橋を架ける (隙間が消える)。そこで各 1/6 セル境界の近傍で **最も不透明画素の
     少ない列** で切る (隙間があればその中央・銛で橋が架かっていれば細い柄の位置で切れる)。
  3) 各 strip から小さな連結成分 (隣コマの削ぎ残り) を落とし、bbox で切り抜く。

出力 (codex1 側・ここが pack の walk_dir/attack_dir):
  <codex1>/assets/sahuagin/sahuagin-walk-right-6/frames/frame-01..06.png
  <codex1>/assets/sahuagin/sahuagin-attack-right-6/frames/frame-01..06.png
  <codex1>/assets/sahuagin-chief/sahuagin-chief-walk-right-6/frames/frame-01..06.png
  <codex1>/assets/sahuagin-chief/sahuagin-chief-attack-right-6/frames/frame-01..06.png

使い方:
  py tools/extract_sahuagin_frames.py
  # その後: py tools/pack_codex1_sprites.py --all --only sahuagin sahuaginChieftain
"""
import os
from collections import deque

import numpy as np
from PIL import Image

CODEX1 = r"C:\Users\PC_User\Desktop\codex1\assets"
ALPHA_THR = 40

# (出力キー, motion, source シートのサブパス)
JOBS = [
    ("sahuagin", "walk",   r"sahuagin\sahuagin-walk-right-6\sahuagin-walk-right-6-source.png"),
    ("sahuagin", "attack", r"sahuagin\sahuagin-attack-right-6\sahuagin-attack-right-6-source.png"),
    ("sahuagin-chief", "walk",   r"sahuagin-chief\sahuagin-chief-walk-right-6\sahuagin-chief-walk-right-6-source.png"),
    ("sahuagin-chief", "attack", r"sahuagin-chief\sahuagin-chief-attack-right-6\sahuagin-chief-attack-right-6-source.png"),
]
# motion -> 出力先サブフォルダ名 (ledger の walk_dir/attack_dir と一致させる)
OUT_SUBDIR = {
    ("sahuagin", "walk"):   r"sahuagin\sahuagin-walk-right-6\frames",
    ("sahuagin", "attack"): r"sahuagin\sahuagin-attack-right-6\frames",
    ("sahuagin-chief", "walk"):   r"sahuagin-chief\sahuagin-chief-walk-right-6\frames",
    ("sahuagin-chief", "attack"): r"sahuagin-chief\sahuagin-chief-attack-right-6\frames",
}


def chroma_key(arr):
    """RGB float -> RGBA uint8。マゼンタ背景を抜き、縁を despill する。"""
    R = arr[:, :, 0].astype(np.float32)
    G = arr[:, :, 1].astype(np.float32)
    B = arr[:, :, 2].astype(np.float32)
    mg = np.minimum(R, B) - G                 # マゼンタ超過 (純マゼンタ=255 / 青緑=負)
    factor = np.clip((90.0 - mg) / 60.0, 0, 1)  # 1 残す .. 0 透過 (30-90 で滑らかな縁)
    alpha = (factor * 255.0).astype(np.uint8)
    spill = np.clip(mg, 0, None)              # 縁のマゼンタみを R,B から引く
    R2 = np.clip(R - spill, 0, 255).astype(np.uint8)
    B2 = np.clip(B - spill, 0, 255).astype(np.uint8)
    return np.dstack([R2, arr[:, :, 1].astype(np.uint8), B2, alpha])


def components(mask):
    h, w = mask.shape
    seen = np.zeros_like(mask, bool)
    out = []
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]:
            continue
        q = deque([(y0, x0)]); seen[y0, x0] = True; pts = []
        while q:
            y, x = q.popleft(); pts.append((y, x))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True; q.append((ny, nx))
        out.append(pts)
    return out


def clean_strip(rgba):
    """strip RGBA -> 隣コマの削ぎ残り (小さい連結成分) を落とし、bbox で切り抜く。"""
    mask = rgba[:, :, 3] > ALPHA_THR
    cs = components(mask)
    if not cs:
        return None
    cs.sort(key=len, reverse=True)
    biggest = len(cs[0])
    keep = np.zeros_like(mask)
    for c in cs:
        if len(c) >= max(300, biggest * 0.04):   # 体 + 銛は残す / 細い削ぎ残りは落とす
            for y, x in c:
                keep[y, x] = True
    out = rgba.copy(); out[~keep, 3] = 0
    ys, xs = np.nonzero(keep)
    return out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def split_cols(rgba):
    """6 コマへ分割する列境界を返す。各 1/6 セル境界 ±80px で最小不透明列を探して切る。"""
    H, W = rgba.shape[:2]
    cell = W // 6
    cov = (rgba[:, :, 3] > ALPHA_THR).sum(axis=0)
    cuts = [0]
    for i in range(1, 6):
        b = cell * i
        lo = max(0, b - 80); hi = min(W, b + 80)
        cuts.append(lo + int(np.argmin(cov[lo:hi])))
    cuts.append(W)
    return cuts


def main():
    for key, motion, sub in JOBS:
        src = os.path.join(CODEX1, sub)
        if not os.path.exists(src):
            print("MISSING:", src); continue
        rgba = chroma_key(np.asarray(Image.open(src).convert("RGB")))
        cuts = split_cols(rgba)
        outdir = os.path.join(CODEX1, OUT_SUBDIR[(key, motion)])
        os.makedirs(outdir, exist_ok=True)
        sizes = []
        for i in range(6):
            fr = clean_strip(rgba[:, cuts[i]:cuts[i + 1]])
            Image.fromarray(fr, "RGBA").save(os.path.join(outdir, f"frame-{i + 1:02d}.png"))
            sizes.append((fr.shape[1], fr.shape[0]))
        print(f"{key:16} {motion:6} -> {outdir}")
        print(f"    cuts={cuts} sizes={sizes}")
    print("done")


if __name__ == "__main__":
    main()
