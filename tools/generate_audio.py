#!/usr/bin/env python3
"""Render every narration line with Irodori-TTS (through irodori-cpu).

Pipeline, per the workflow the client asked for:

1. one 30s+ reference sample per character, made by *voice design*
   (`--voice none --voice-caption ...`) on the guided v5-Small model;
2. that sample is turned into a voice file (`irodori-cpu voice`);
3. every line is cloned from that voice file on v5-Small-MF, one call per line,
   with its style caption in `--instructions` and its tags inside the text;
4. lines marked with candidates > 1 are rendered with several seeds and the take
   closest to the expected length wins (longer wins ties, so dropped tails lose);
5. ffmpeg trims the edges, normalises loudness and encodes a small mono mp3.

Runs on a GitHub runner: the sandbox this project is authored in cannot reach
Hugging Face, a runner can.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "narration" / "script.json"
OUT = ROOT / "audio"
WORK = Path(os.environ.get("AUDIO_WORK", "/tmp/irodori-work"))

DESIGN_MODEL = "irodori-tts-v5"      # guided, 40 steps, accepts voice_caption
CLONE_MODEL = "irodori-tts-v5-mf"    # 4 steps, clones from a voice file
SAMPLE_SEED = 1101
LINE_SEEDS = [11, 29, 47, 71]


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    print("+", " ".join(str(c) for c in cmd), flush=True)
    return subprocess.run(cmd, check=True, **kw)


def say(model: str, text: str, out: Path, *, voice: str | None = None,
        voice_caption: str | None = None, instructions: str | None = None,
        seed: int | None = None, threads: int = 4, extra: list[str] | None = None) -> None:
    cmd = ["irodori-cpu", "say", model, "--text", text, "-o", str(out),
           "--threads", str(threads), "--precision", "int8,attention=bf16"]
    if voice:
        cmd += ["--voice", voice]
    if voice_caption:
        cmd += ["--voice-caption", voice_caption]
    if instructions:
        cmd += ["--instructions", instructions]
    if seed is not None:
        cmd += ["--seed", str(seed)]
    if extra:
        cmd += extra
    out.parent.mkdir(parents=True, exist_ok=True)
    run(cmd)


def duration(path: Path) -> float:
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=nw=1:nk=1", str(path)], capture_output=True, text=True)
    return float(r.stdout.strip())


def loudness(path: Path) -> float:
    r = run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "volumedetect",
             "-f", "null", "-"], capture_output=True, text=True)
    m = re.search(r"mean_volume:\s*(-?[\d.]+) dB", r.stderr)
    return float(m.group(1)) if m else -99.0


def encode(src: Path, dst: Path) -> None:
    """Trim edge silence, level the loudness, write a mono 24 kHz mp3."""
    af = (
        "silenceremove=start_periods=1:start_threshold=-52dB:start_silence=0.04,"
        "areverse,"
        "silenceremove=start_periods=1:start_threshold=-52dB:start_silence=0.10,"
        "areverse,"
        "loudnorm=I=-18:TP=-2:LRA=11,"
        "aresample=24000"
    )
    dst.parent.mkdir(parents=True, exist_ok=True)
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(src),
         "-af", af, "-ac", "1", "-ar", "24000", "-b:a", "64k", str(dst)])


def pick(cands: list[tuple[int, Path]], expect: float | None, cands_dir: Path) -> tuple[int, Path]:
    scored = []
    for seed, path in cands:
        d = duration(path)
        if expect:
            score = -abs(d - expect)
        else:
            score = d  # longer take wins: a dropped sentence tail is the usual defect
        vol = loudness(path)
        scored.append((score, vol, d, seed, path))
        print(f"    seed {seed}: {d:.2f}s mean {vol:.1f} dB")
    scored.sort(key=lambda t: (t[0], t[1]))
    best = scored[-1]
    print(f"    -> seed {best[3]} ({best[2]:.2f}s)")
    return best[3], best[4]


def main() -> int:
    spec = json.loads(SCRIPT.read_text(encoding="utf-8"))
    OUT.mkdir(exist_ok=True)
    shutil.rmtree(WORK / "raw", ignore_errors=True)
    (WORK / "raw").mkdir(parents=True, exist_ok=True)

    voices_dir = WORK / "voices"
    voices_dir.mkdir(parents=True, exist_ok=True)

    # 1. voice design -> 2. voice file
    for key, v in spec["voices"].items():
        sample_wav = voices_dir / f"{key}.sample.wav"
        if not sample_wav.exists() or os.environ.get("FORCE_SAMPLES") == "1":
            say(DESIGN_MODEL, v["sample_text"], sample_wav, voice="none",
                voice_caption=v["voice_caption"], instructions=v.get("instructions"),
                seed=SAMPLE_SEED, threads=4, extra=["--codec-decoder", "original"])
        print(f"  sample {key}: {duration(sample_wav):.1f}s")
        run(["irodori-cpu", "voice", str(sample_wav), str(voices_dir / f"{key}.voice.gguf"),
             "--model", CLONE_MODEL])
        encode(sample_wav, OUT / "voice-samples" / f"{key}.mp3")

    # 3. one call per line
    manifest = {"generated_by": "irodori-cpu %s / %s" % (DESIGN_MODEL, CLONE_MODEL),
                "listened_by_human": False,
                "lines": {}}
    for line in spec["lines"]:
        lid = line["id"]
        voice = line["voice"]
        voice_file = str(voices_dir / f"{voice}.voice.gguf")
        n = int(line.get("candidates", 1))
        expect = line.get("expect_seconds")
        cands: list[tuple[int, Path]] = []
        for i in range(n):
            seed = LINE_SEEDS[i % len(LINE_SEEDS)]
            raw = WORK / "raw" / f"{lid}.{seed}.wav"
            say(CLONE_MODEL, line["text"], raw, voice=voice_file,
                instructions=spec["voices"][voice].get("instructions"),
                seed=seed, threads=4, extra=["--codec-decoder", "original"])
            cands.append((seed, raw))
        seed, best = pick(cands, expect, WORK / "raw")
        dst = OUT / f"{lid}.mp3"
        encode(best, dst)
        dur = duration(dst)
        manifest["lines"][lid] = {
            "file": f"audio/{lid}.mp3",
            "voice": voice,
            "seed": seed,
            "seconds": round(dur, 3),
            "display": line.get("display", ""),
            "text": line["text"],
        }
        print(f"  {lid} [{voice}] {dur:.2f}s")

    total = sum(v["seconds"] for v in manifest["lines"].values())
    manifest["total_seconds"] = round(total, 2)
    (OUT / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"done: {len(manifest['lines'])} lines, {total:.1f}s of speech")
    return 0


if __name__ == "__main__":
    sys.exit(main())
