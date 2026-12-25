#!/usr/bin/env python3
"""Check the rendered narration by transcribing it and comparing with the script.

Irodori-TTS sometimes reads a word the way it is not meant to be read, and a
subtitle hides that. A human ear is the only judge of delivery, so this script
does the part a machine can do: it transcribes every mp3 with whisper.cpp and
diffs the result against the script, keeping kanji (a wrong *reading* still shows
up as a different word). Lines that drift are fixed in tts/lines.json — usually
by giving the model hiragana — and re-rendered by the `tts` workflow.

The full transcript goes into the report as well, so a person can scan it.

usage: python3 tts/verify.py <whisper-cli> <model.bin>
"""

from __future__ import annotations

import difflib
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINES = ROOT / "tts" / "lines.json"
VOICE = ROOT / "voice"
DOC = ROOT / "docs" / "voice-verification.md"

WHISPER = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("whisper-cli")
MODEL = sys.argv[2] if len(sys.argv) > 2 else "/tmp/whisper/ggml-small.bin"

TAG = re.compile(r"\[[^\]]*\]|</?[a-z][a-z-]*>")
KEEP = re.compile(r"[ぁ-んァ-ヶー一-龥0-9]")
OK = 0.80


def norm(text: str) -> str:
    text = TAG.sub("", text)                       # [calm] / [pause] / <whisper>
    text = unicodedata.normalize("NFKC", text)
    text = "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in text)
    return "".join(c for c in text if KEEP.match(c))


def transcribe(path: Path) -> str:
    out = subprocess.run(
        [str(WHISPER), "-m", str(MODEL), "-f", str(path), "-l", "ja", "-nt", "--no-prints"],
        capture_output=True, text=True)
    return out.stdout.strip()


def seconds(path: Path) -> float:
    """Length of the take. ffprobe when the machine has it, else the bitrate says it."""
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                              "-of", "default=nw=1:nk=1", str(path)],
                             capture_output=True, text=True)
        return round(float(out.stdout.strip()), 2)
    except (OSError, ValueError):
        return round(path.stat().st_size * 8 / 96_000, 1)   # the tts workflow writes 96 kbps


def hint(expected: str, heard: str) -> str:
    parts = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, expected, heard).get_opcodes():
        if tag == "equal":
            continue
        parts.append(f"{expected[max(0, i1 - 8):i1]}［{expected[i1:i2] or '∅'}→{heard[j1:j2] or '∅'}］")
    return " ".join(parts[:3])


def main() -> int:
    spec = json.loads(LINES.read_text(encoding="utf-8"))
    rows, worst = [], 1.0
    for line in spec["lines"]:
        lid = line["id"]
        mp3 = VOICE / f"{lid}.mp3"
        if not mp3.exists():
            rows.append({"id": lid, "sec": 0, "score": 0.0, "flag": "missing",
                         "heard": "", "hint": ""})
            continue
        heard_raw = transcribe(mp3)
        want, got = norm(line["text"]), norm(heard_raw)
        score = difflib.SequenceMatcher(None, want, got).ratio() if want else 0.0
        worst = min(worst, score)
        rows.append({"id": lid, "sec": seconds(mp3), "score": round(score, 3),
                     "flag": "ok" if score >= OK else "check",
                     "heard": heard_raw, "hint": hint(want, got)})
        print(f"{lid:8s} {score:.2f} {'ok' if score >= OK else 'CHECK'}  {heard_raw}")

    flagged = [r for r in rows if r["flag"] != "ok"]
    out = [
        "# 音声の検証（自動）",
        "",
        "`voice/*.mp3` を whisper.cpp（ggml-small, 日本語）で文字起こしし、`tts/lines.json` の",
        "台本と一字ずつ突き合わせた結果。**耳で聴いた確認ではない**ので、抑揚・間・声質の良し悪しは",
        "未確認。ここで見つけられるのは「読み違い」と「言い落とし」だけ。",
        "",
        f"- 一致の下限: {OK}",
        f"- 最も低い一致率: {worst:.2f}",
        f"- 要確認の行: {len(flagged)} / {len(rows)}",
        "",
        "| 行 | 長さ | 一致率 | 判定 | 聞こえた語 |",
        "|---|---:|---:|---|---|",
    ]
    for r in rows:
        out.append(f"| `{r['id']}` | {r['sec']}s | {r['score']:.2f} | {r['flag']} | {r['heard'] or '—'} |")
    if flagged:
        out += ["", "## 食い違いの位置", ""]
        for r in flagged:
            out.append(f"- `{r['id']}` — {r['hint'] or '（差分なし）'}")
        out += ["", "## 直し方", "",
                "食い違いのある語を `tts/lines.json` でひらがなに書き直す（字幕は漢字のまま）。",
                "`tts/**` を push すると GitHub Actions が変わった行だけを合成し直す。"]
    else:
        out += ["", "すべての行が、台本どおりに読まれている。"]
    DOC.write_text("\n".join(out) + "\n", encoding="utf-8")
    (VOICE / "transcript.json").write_text(
        json.dumps({r["id"]: {"seconds": r["sec"], "similarity": r["score"],
                              "flag": r["flag"], "heard": r["heard"]}
                    for r in rows}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nwrote {DOC.relative_to(ROOT)} — worst {worst:.2f}, flagged {len(flagged)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
