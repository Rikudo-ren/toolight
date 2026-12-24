#!/usr/bin/env python3
"""Synthesize narration lines with irodori-cpu and encode them to mp3.

Pipeline:
  1. reference line  -> irodori-tts-v5-pdd4 + voice caption (voice design)
  2. voice file      -> irodori-cpu voice (the voice is now fixed)
  3. every line      -> irodori-tts-v5-mf + voice file (fast, same speaker)
  4. ffmpeg          -> voice/<id>.mp3 (24 kHz mono, 96 kbps)

Usage:
  python3 tts/synth.py [--phase ref|lines|all] [id1,id2,...]
"""
import hashlib
import json
import subprocess
import sys
import traceback
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICE_DIR = ROOT / "voice"
WORK = ROOT / "tts" / ".work"
BIN = Path.home() / ".local" / "bin" / "irodori-cpu"


def run(cmd, **kw):
    print("+", " ".join(str(c) for c in cmd), flush=True)
    try:
        subprocess.run([str(c) for c in cmd], check=True, **kw)
    except FileNotFoundError:
        fail(f"not found: {cmd[0]}")
    except subprocess.CalledProcessError as e:
        fail(f"exit {e.returncode}: {' '.join(str(c) for c in cmd)}")


def fail(msg):
    print(f"::error::{msg}")
    sys.exit(1)


def digest(payload) -> str:
    blob = json.dumps(payload, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:16]


def main():
    argv = sys.argv[1:]
    phase = "all"
    if argv and argv[0].startswith("--phase"):
        phase = argv[0].split("=", 1)[1] if "=" in argv[0] else argv.pop(1)
        if argv and argv[0].startswith("--phase"):
            argv.pop(0)
    force = set(argv[0].split(",")) if argv and argv[0] else None

    spec = json.loads((ROOT / "tts" / "lines.json").read_text(encoding="utf-8"))
    v = spec["voice"]
    lines = spec["lines"]

    VOICE_DIR.mkdir(exist_ok=True)
    WORK.mkdir(exist_ok=True)
    manifest_path = VOICE_DIR / "manifest.json"
    manifest = {}
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    ref_id = v["reference_id"]
    ref_line = next(l for l in lines if l["id"] == ref_id)
    ref_key = digest({
        "text": ref_line["text"],
        "caption": v["voice_caption"],
        "instructions": v["instructions"],
        "seed": v["seed"],
        "model": v["model_reference"],
    })
    ref_voice = WORK / "room.voice.gguf"

    if phase in ("all", "ref"):
        need = (not ref_voice.exists()) or not (WORK / "reference.key").exists() \
            or (WORK / "reference.key").read_text() != ref_key
        if need:
            ref_wav = WORK / "reference.wav"
            run([
                BIN, "say", v["model_reference"],
                "--voice", "none",
                "--voice-caption", v["voice_caption"],
                "--instructions", v["instructions"],
                "--seed", str(v["seed"]),
                "--text", ref_line["text"],
                "-o", ref_wav,
            ])
            run([BIN, "voice", ref_wav, ref_voice])
            (WORK / "reference.key").write_text(ref_key)
        else:
            print("reference voice up to date")

    if phase in ("all", "lines"):
        if not ref_voice.exists():
            fail("reference voice missing (run --phase ref first)")
        for line in lines:
            key = digest({"text": line["text"], "voice": ref_key, "model": v["model_line"]})
            out_mp3 = VOICE_DIR / f"{line['id']}.mp3"
            if not force and line["id"] in manifest \
                    and manifest[line["id"]].get("key") == key and out_mp3.exists():
                print(f"skip {line['id']} (up to date)", flush=True)
                continue
            out_wav = WORK / f"{line['id']}.wav"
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
            manifest[line["id"]] = {"key": key, "bytes": out_mp3.stat().st_size}

    manifest = {k: val for k, val in manifest.items() if (VOICE_DIR / f"{k}.mp3").exists()}
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
                             encoding="utf-8")
    total = sum(val["bytes"] for val in manifest.values())
    print(json.dumps({"lines": len(manifest), "total_bytes": total}, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception:
        print("::error::" + traceback.format_exc()[-800:].replace("\n", " | "))
        sys.exit(1)
