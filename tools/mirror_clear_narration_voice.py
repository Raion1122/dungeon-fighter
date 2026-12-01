#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""mirror_clear_narration_voice.py — クリア締めナレ (clearNarration) の台本ミラー

index.html の SCENARIOS[sid].clearNarration を読み、VOICEVOX パイプラインの台本
voicevox-pipeline/data/script.json へ `nar_clear_<sid>` の行として写す (Phase3 音声の下準備)。

- 本文は index.html を**唯一の正**として写経を禁止する (ドリフト防止)。
- 冪等: 既存の "nar_clear_" 行をいったん全部外してから、現在の clearNarration で入れ直す。
- category = "event" / speaker = "dungeon_master" (84=しっとり。boss_defeat / quest_complete と同じ)。
- 生成だけでは音声は鳴らない: 別途 VOICEVOX ENGINE + ffmpeg で
    py voicevox-pipeline/scripts/generate.py --category event
  を実行して mp3 + manifest.json を書き出すと、?penvoice=0 (朗読モード) で鳴る。

usage:
  py tools/mirror_clear_narration_voice.py           # script.json を更新
  py tools/mirror_clear_narration_voice.py --check    # 差分が無いか検査 (CI 用・書き込まない)
"""
from __future__ import annotations
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
SCRIPT = ROOT / "voicevox-pipeline" / "data" / "script.json"

SPEAKER = "dungeon_master"
CATEGORY = "event"


def extract_clear_narrations(index_text: str):
    """SCENARIOS ブロックから (sid, clearNarration) を出現順に拾う。"""
    start = index_text.find("const SCENARIOS = {")
    if start < 0:
        raise SystemExit("[mirror] index.html に const SCENARIOS が見つからない")
    lines = index_text[start:].splitlines()
    out = []           # [(sid, text), ...]
    cur_sid = None
    key_re = re.compile(r'^      "([^"]+)":\s*\{')               # SCENARIOS の 6 スペース字下げキー
    narr_re = re.compile(r'^\s*clearNarration:\s*"(.*)",\s*$')   # 1 行 1 本の clearNarration
    for ln in lines:
        m = key_re.match(ln)
        if m:
            cur_sid = m.group(1)
            continue
        mn = narr_re.match(ln)
        if mn and cur_sid:
            out.append((cur_sid, mn.group(1)))
    return out


def build_lines(pairs):
    """compact な 1 行 JSON (既存 script.json の体裁) を作る。"""
    rows = []
    for sid, text in pairs:
        obj = {"id": f"nar_clear_{sid}", "category": CATEGORY, "speaker": SPEAKER, "text": text}
        # ensure_ascii=False で日本語そのまま・既存行と同じ key 順
        rows.append("    " + json.dumps(obj, ensure_ascii=False))
    return rows


def splice(script_text: str, new_rows):
    """既存の nar_clear_ 行を外し、nar_quest_defeat の後へ入れ直す。"""
    lines = script_text.splitlines()
    # 1) 既存 nar_clear_ 行を除去 (冪等)。※ script.json は厳密 JSON = コメント不可なので見出しは入れない。
    kept = [ln for ln in lines if '"nar_clear_' not in ln]
    # 2) 挿入位置 = nar_quest_defeat を含む行の直後
    anchor_idx = None
    for i, ln in enumerate(kept):
        if '"nar_quest_defeat"' in ln:
            anchor_idx = i
            break
    if anchor_idx is None:
        raise SystemExit("[mirror] script.json に nar_quest_defeat の行が見つからない")
    # nar_quest_defeat 行はカンマ終端になっているはず (後続に ending 群がある)。末尾カンマを担保。
    if not kept[anchor_idx].rstrip().endswith(","):
        kept[anchor_idx] = kept[anchor_idx].rstrip() + ","
    # 新しい行も互いにカンマ終端 (後続に ending 群が続くので最終行にもカンマが要る)。
    # ※ 厳密 JSON = コメント不可なので見出し行は入れず、空行だけで区切る。
    block = [""] + [r + "," for r in new_rows]
    out = kept[:anchor_idx + 1] + block + kept[anchor_idx + 1:]
    # 連続する空行を 1 行へ畳む (冪等性: 行を抜き差ししても空行が溜まらないようにする)。
    collapsed = []
    for ln in out:
        if ln.strip() == "" and collapsed and collapsed[-1].strip() == "":
            continue
        collapsed.append(ln)
    return "\n".join(collapsed) + "\n"


def main():
    check = "--check" in sys.argv[1:]
    index_text = INDEX.read_text(encoding="utf-8")
    pairs = extract_clear_narrations(index_text)
    if not pairs:
        raise SystemExit("[mirror] clearNarration が 1 本も取れなかった")
    new_rows = build_lines(pairs)
    cur = SCRIPT.read_text(encoding="utf-8")
    updated = splice(cur, new_rows)
    # JSON として妥当か・nar_clear が本数そろっているか検算
    data = json.loads(updated)
    ids = [l["id"] for l in data["lines"] if l["id"].startswith("nar_clear_")]
    if len(ids) != len(pairs):
        raise SystemExit(f"[mirror] 本数不一致: extract {len(pairs)} != script {len(ids)}")
    if check:
        same = (updated == cur)
        print(f"[mirror] --check: {'一致 (差分なし)' if same else '差分あり (要更新)'} / nar_clear {len(ids)} 本")
        sys.exit(0 if same else 1)
    # ⚠ LF を保つ (原本は LF。Windows の既定変換で CRLF にすると全行churn になる → feedback_crlf_python_patch)
    SCRIPT.write_text(updated, encoding="utf-8", newline="\n")
    print(f"[mirror] script.json を更新: nar_clear {len(ids)} 本")
    for sid, _ in pairs:
        print(f"         nar_clear_{sid}")


if __name__ == "__main__":
    main()
