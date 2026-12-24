#!/usr/bin/env python3
"""Synthesize all narration lines with irodori-cpu and encode them to mp3.

Pipeline:
  1. reference line  -> irodori-tts-v5-pdd4 + voice caption (voice design)
  2. voice file      -> irodori-cpu voice (the voice is now fixed)
  3. every line      -> irodori-tts-v5-mf + voice file (fast, same speaker)
  4. ffmpeg          -> voice/<id>.mp3 (24 kHz mono, 96 kbps)

Usage: python3 tts/synth.py [id1,id2,...]
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICE_DIR = ROOT / "voice"
BIN = Path.home() / ".local" / "bin" / "irodori-cpu"


def run(cmd, **kw):
    print("+", " ".join(str(c) for c in cmd), flush=True)
    subprocess.run([str(c) for c in cmd], check=True, **kw)


def main():
    spec = json.loads((ROOT / "tts" / "lines.json").read_text(encoding="utf-8"))
    v = spec["voice"]
    lines = spec["lines"]
    only = set(sys.argv[1].split(",")) if len(sys.argv) > 1 and sys.argv[1] else None
    if only:
        lines = [l for l in lines if l["id"] in only]

    VOICE_DIR.mkdir(exist_ok=True)
    work = ROOT / "tts" / ".work"
    work.mkdir(exist_ok=True)

    ref_id = v["reference_id"]
    ref_wav = work / "reference.wav"
    ref_voice = work / "room.voice.gguf"

    # 1. design the voice once, from the reference line
    ref_line = next(l for l in spec["lines"] if l["id"] == ref_id)
    if not ref_voice.exists():
        run([
            BIN, "say", v["model_reference"],
            "--voice", "none",
            "--voice-caption", v["voice_caption"],
            "--instructions", v["instructions"],
            "--seed", str(v["seed"]),
            "--text", ref_line["text"],
            "-o", ref_wav,
        ])
        # 2. fix the voice
        run([BIN, "voice", ref_wav, ref_voice])

    # 3+4. every line in that voice
    for line in lines:
        out_wav = work / f"{line['id']}.wav"
        out_mp3 = VOICE_DIR / f"{line['id']}.mp3"
        if out_mp3.exists() and not only:
            print(f"skip {line['id']} (exists)", flush=True)
            continue
        run([
            BIN, "say", v["model_line"],
            "--voice", ref_voice,
            "--seed", str(v["seed"]),
            "--text", line["text"],
            "-o", out_wav,
        ])
        run([
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", out_wav, "-ac", "1", "-b:a", "96k", out_mp3,
        ])

    # report sizes so the log doubles as a manifest
    manifest = [
        {"id": p.stem, "bytes": p.stat().st_size}
        for p in sorted(VOICE_DIR.glob("*.mp3"))
    ]
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
