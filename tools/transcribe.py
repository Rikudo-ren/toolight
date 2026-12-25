#!/usr/bin/env python3
"""Transcribe the rendered lines with whisper.cpp and compare them with the script.

This is the "listen, then re-read" check the client asked for, done in a way a
machine can do on its own: the text the model was given is normalised to kana and
matched against the transcript. It cannot judge beauty, so the report says
"unconfirmed" for anything a human ear should decide.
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
WHISPER = Path(sys.argv[1] if len(sys.argv) > 1 else "whisper-cli")
MODEL = sys.argv[2] if len(sys.argv) > 2 else "/tmp/whisper/ggml-small.bin"

KANA = re.compile(r"[ぁ-んァ-ヶー]")


def normalise(text: str) -> str:
    """Strip tags and punctuation, fold katakana to hiragana, keep kana only."""
    text = re.sub(r"\[[^\]]*\]", "", text)          # [style] and [pause] tags
    text = re.sub(r"</?[a-z-]+>", "", text)          # scoped tags
    text = unicodedata.normalize("NFKC", text)
    text = "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in text)
    return "".join(c for c in text if KANA.match(c))


def transcribe(path: Path) -> str:
    r = subprocess.run(
        [str(WHISPER), "-m", str(MODEL), "-f", str(path), "-l", "ja", "-nt", "--no-prints"],
        capture_output=True, text=True)
    return r.stdout.strip()


def main() -> int:
    manifest = json.loads((ROOT / "audio" / "manifest.json").read_text(encoding="utf-8"))
    report = {"tool": "whisper.cpp (ggml-small)", "human_listened": False, "lines": {}}
    worst = 1.0
    for lid, line in manifest["lines"].items():
        heard = transcribe(ROOT / line["file"])
        a = normalise(line["text"])
        b = normalise(heard)
        ratio = difflib.SequenceMatcher(None, a, b).ratio()
        worst = min(worst, ratio)
        report["lines"][lid] = {
            "expected": a,
            "heard": b,
            "similarity": round(ratio, 3),
            "flag": "ok" if ratio >= 0.8 else "check",
        }
        print(f"{lid}: {ratio:.2f}  {b}")
    report["worst_similarity"] = round(worst, 3)
    report["note"] = ("automated comparison only; no human has listened to these takes, "
                      "so delivery and tone are unconfirmed")
    (ROOT / "audio" / "transcript-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
