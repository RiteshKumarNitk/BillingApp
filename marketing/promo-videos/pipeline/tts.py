"""Offline voice-over with Kokoro (kokoro-onnx, Apache-2.0 model weights).

Usage: python tts.py <jobs.json>
jobs.json: {"model": "...kokoro-v1.0.onnx", "voices": "...voices-v1.0.bin",
            "jobs": [{"text": "...", "voice": "af_heart", "speed": 1.0, "out": "path.wav"}, ...]}
Writes 24 kHz mono 16-bit WAV files and skips jobs whose output already exists.
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro


def main() -> None:
    spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    todo = [j for j in spec["jobs"] if not Path(j["out"]).exists()]
    if not todo:
        print("tts: nothing to do")
        return
    kokoro = Kokoro(spec["model"], spec["voices"])
    for i, job in enumerate(todo, 1):
        samples, rate = kokoro.create(job["text"], voice=job.get("voice", "af_heart"), speed=float(job.get("speed", 1.0)), lang=job.get("lang", "en-us"))
        pcm = np.clip(np.asarray(samples, dtype=np.float32), -1.0, 1.0)
        out = Path(job["out"])
        out.parent.mkdir(parents=True, exist_ok=True)
        with wave.open(str(out), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes((pcm * 32767).astype("<i2").tobytes())
        print(f"tts {i}/{len(todo)}: {out.name} ({len(pcm) / rate:.2f}s)")


if __name__ == "__main__":
    main()
