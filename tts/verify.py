#!/usr/bin/env python3
"""Check the rendered narration by transcribing it and comparing with the script.

Irodori-TTS sometimes reads a word the way it is not meant to be read, and a
subtitle hides that. A human ear is the only judge of delivery, so this script
does the part a machine can do: it transcribes every mp3 with whisper.cpp and
compares it with the script *as sound* — both sides are folded to readings with
pykakasi, so 「量って」 and 「はかって」 agree while a real misreading (「るす」 read
as 「むすめ」) does not. The surface diff is reported too, for the eye.

Lines that drift are fixed in tts/lines.json — usually by giving the model
hiragana — and re-rendered by the `tts` workflow.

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
SURFACE = re.compile(r"[ぁ-んァ-ヶー一-龥0-9]")
KANA = re.compile(r"[ぁ-んー]")
OK = 0.85

try:                                    # readings, when the CI installed pykakasi
    from pykakasi import kakasi

    _kakasi = kakasi()
except Exception:                       # pragma: no cover - only without pykakasi
    _kakasi = None


def strip_tags(text: str) -> str:
    text = TAG.sub("", text)
    return unicodedata.normalize("NFKC", text)


def fold(text: str) -> str:
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in text)


def surface(text: str) -> str:
    return "".join(c for c in fold(strip_tags(text)) if SURFACE.match(c))


def reading(text: str) -> str:
    clean = fold(strip_tags(text))
    if _kakasi is not None:
        clean = "".join(item["hira"] for item in _kakasi.convert(clean))
    return "".join(c for c in clean if KANA.match(c))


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


def ratio(a: str, b: str) -> float:
    return difflib.SequenceMatcher(None, a, b).ratio() if a or b else 1.0


def hint(expected: str, heard: str) -> str:
    parts = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, expected, heard).get_opcodes():
        if op == "equal":
            continue
        parts.append(f"{expected[max(0, i1 - 10):i1]}［{expected[i1:i2] or '∅'}→{heard[j1:j2] or '∅'}］")
    return " ".join(parts[:3])


def main() -> int:
    spec = json.loads(LINES.read_text(encoding="utf-8"))
    rows, worst = [], 1.0
    for line in spec["lines"]:
        lid = line["id"]
        mp3 = VOICE / f"{lid}.mp3"
        if not mp3.exists():
            rows.append({"id": lid, "sec": 0, "sound": 0.0, "text": 0.0,
                         "flag": "missing", "heard": "", "hint": ""})
            continue
        heard_raw = transcribe(mp3)
        want_r, got_r = reading(line["text"]), reading(heard_raw)
        want_s, got_s = surface(line["text"]), surface(heard_raw)
        sound = ratio(want_r, got_r)
        worst = min(worst, sound)
        rows.append({"id": lid, "sec": seconds(mp3), "sound": round(sound, 3),
                     "text": round(ratio(want_s, got_s), 3),
                     "flag": "ok" if sound >= OK else "check",
                     "heard": heard_raw, "hint": hint(want_r, got_r)})
        print(f"{lid:8s} sound {sound:.2f}  text {ratio(want_s, got_s):.2f}  "
              f"{'ok' if sound >= OK else 'CHECK'}  {heard_raw}")

    flagged = [r for r in rows if r["flag"] != "ok"]
    out = [
        "# 音声の検証（自動）",
        "",
        "`voice/*.mp3` を whisper.cpp（ggml-small, 日本語）で文字起こしし、`tts/lines.json` の台本と",
        "**音として**突き合わせた結果。両側を pykakasi で読みに開いてから比べるので、「量って」と",
        "「はかって」のような漢字の書き分けは一致し、本当の読み違いだけが残る。",
        "",
        "**耳で聴いた確認ではない。**抑揚・間・声質の良し悪しは未確認で、ここで分かるのは",
        "「読み違い」と「言い落とし」だけ。",
        "",
        f"- 一致の下限（読み）: {OK}",
        f"- 最も低い一致率: {worst:.2f}",
        f"- 要確認の行: {len(flagged)} / {len(rows)}",
        f"- 読み辞書: {'pykakasi' if _kakasi else 'なし（表記のまま比較）'}",
        "",
        "| 行 | 長さ | 読みの一致 | 表記の一致 | 判定 | 聞こえた語 |",
        "|---|---:|---:|---:|---|---|",
    ]
    for r in rows:
        out.append(f"| `{r['id']}` | {r['sec']}s | {r['sound']:.2f} | {r['text']:.2f} | "
                   f"{r['flag']} | {r['heard'] or '—'} |")
    if flagged:
        out += ["", "## 読みの食い違い", ""]
        for r in flagged:
            out.append(f"- `{r['id']}` — {r['hint'] or '（差分なし）'}")
        out += ["", "※ pykakasi は文脈を読まないので、「量って」を「りょうって」のような辞書読みで",
                "外すことがある。`check` は「耳で確かめる候補」であって、誤読の断定ではない。",
                "", "## 直し方", "",
                "食い違いのある語を `tts/lines.json` でひらがなに書き直す（字幕は漢字のまま）。",
                "`tts/**` を push すると GitHub Actions が変わった行だけを合成し直す。"]
    else:
        out += ["", "すべての行が、台本どおりに読まれている。"]
    DOC.write_text("\n".join(out) + "\n", encoding="utf-8")
    (VOICE / "transcript.json").write_text(
        json.dumps({r["id"]: {"seconds": r["sec"], "sound": r["sound"], "text": r["text"],
                              "flag": r["flag"], "heard": r["heard"]}
                    for r in rows}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nwrote {DOC.relative_to(ROOT)} — worst {worst:.2f}, flagged {len(flagged)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
