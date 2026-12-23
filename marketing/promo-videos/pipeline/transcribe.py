"""Transcribe audio with faster-whisper (local model only), to check the voice-over says what the
script says. Usage: python transcribe.py [--model base.en] <audio> [<audio> ...]
Prints one line per file: "<file>\t<transcript>". With --segments, prints timed segments instead.
"""
import sys

from faster_whisper import WhisperModel


def main() -> None:
    args = sys.argv[1:]
    model_name = "base.en"
    segments_mode = False
    if "--model" in args:
        i = args.index("--model")
        model_name = args[i + 1]
        del args[i : i + 2]
    if "--segments" in args:
        segments_mode = True
        args.remove("--segments")
    model = WhisperModel(model_name, device="cpu", compute_type="int8", local_files_only=True)
    for path in args:
        segments, _ = model.transcribe(path, language="en", beam_size=5, vad_filter=False)
        if segments_mode:
            for s in segments:
                print(f"{s.start:8.2f} {s.end:8.2f}  {s.text.strip()}")
        else:
            print(f"{path}\t{' '.join(s.text.strip() for s in segments)}")


if __name__ == "__main__":
    main()
