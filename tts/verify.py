#!/usr/bin/env python3
"""Check the rendered narration by transcribing it and comparing with the script.

Irodori-TTS sometimes reads a word the way it is not meant to be read. A human
ear is the only judge of delivery, so this script does the part a machine can do:
it transcribes every mp3 with whisper.cpp, folds the result and the script to
kana, and reports the lines whose reading drifted. Lines that drift are then
fixed in tts/lines.json (usually by giving the model hiragana) and re-rendered.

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

KANA = re.compile(r"[ぁ-ん]")
# Tags are instructions to the model, not words it should say.
TAG = re.compile(r"\[[^\]]*\]|</?[a-z][a-z-]*>")
OK = 0.82


def reading(text: str) -> str:
    text = TAG.sub("", text)
    text = unicodedata.normalize("NFKC", text)
    text = "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in text)
    return "".join(c for c in text if KANA.match(c))


def transcribe(path: Path) -> str:
    out = subprocess.run(
        [str(WHISPER), "-m", str(MODEL), "-f", str(path), "-l", "ja", "-nt", "--no-prints"],
        capture_output=True, text=True)
    return out.stdout.strip()


def diff_hint(expected: str, heard: str) -> str:
    parts = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, expected, heard).get_opcodes():
        if tag == "equal":
            continue
        before = expected[max(0, i1 - 6):i1]
        should, got = expected[i1:i2], heard[j1:j2]
        parts.append(f"…{before}[{should}]→[{got or '∅'}]")
    return " ".join(parts[:4])


def main() -> int:
    spec = json.loads(LINES.read_text(encoding="utf-8"))
    manifest = json.loads((VOICE / "manifest.json").read_text(encoding="utf-8"))
    rows, worst = [], 1.0
    for line in spec["lines"]:
        lid = line["id"]
        mp3 = VOICE / f"{lid}.mp3"
        if not mp3.exists():
            rows.append((lid, 0, 0.0, "missing", ""))
            continue
        heard = transcribe(mp3)
        want, got = reading(line["text"]), reading(heard)
        score = difflib.SequenceMatcher(None, want, got).ratio() if want else 0.0
        worst = min(worst, score)
        rows.append((lid, len(want), score, "ok" if score >= OK else "check",
                     diff_hint(want, got)))
        print(f"{lid:8s} {score:.2f} {'ok' if score >= OK else 'CHECK'}  {got}")

    flagged = [r for r in rows if r[3] != "ok"]
    out = [
        "# 音声の検証（自動）",
        "",
        "`voice/*.mp3` を whisper.cpp（ggml-small）で文字起こしし、`tts/lines.json` の台本と",
        "読み（かな）で照合した結果。**耳で聴いた確認ではない**ので、抑揚や間の良し悪しは未確認。",
        "読みの食い違いだけを、ここで機械的に見つける。",
        "",
        f"- 一致の下限: {OK}",
        f"- 最も低い一致率: {worst:.2f}",
        f"- 要確認の行: {len(flagged)} / {len(rows)}",
        "",
        "| 行 | 台本のかな数 | 一致率 | 判定 | 食い違い |",
        "|---|---:|---:|---|---|",
    ]
    for lid, n, score, flag, hint in rows:
        out.append(f"| `{lid}` | {n} | {score:.2f} | {flag} | {hint or '—'} |")
    if flagged:
        out += ["", "## 直し方", "",
                "食い違いのある語を、`tts/lines.json` でひらがなにして書き直す（字幕は漢字のまま）。",
                "`tts/**` を push すると GitHub Actions が変わった行だけを合成し直す。"]
    else:
        out += ["", "すべての行が、台本どおりに読まれている。"]
    DOC.write_text("\n".join(out) + "\n", encoding="utf-8")
    (VOICE / "transcript.json").write_text(
        json.dumps({r[0]: {"similarity": round(r[2], 3), "flag": r[3]} for r in rows},
                   ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nwrote {DOC.relative_to(ROOT)} — worst {worst:.2f}, flagged {len(flagged)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
