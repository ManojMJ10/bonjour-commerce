"""Build the French (France) course clips for the GitHub Pages deployment."""
import io
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from urllib.request import urlretrieve
import wave

from imageio_ffmpeg import get_ffmpeg_exe
from piper_tts import PiperVoice

VOICE = "fr_FR-siwis-medium.onnx"
MODEL_BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/49a0d23f04e055f1766e5ad15ea2d121a90fa17a/fr/fr_FR/siwis/medium/"
PREVIEW = "Bonjour ! Vous avez une minute ?"
FFMPEG = get_ffmpeg_exe()


def lines_for_audio(course):
    yield PREVIEW
    for day in course:
        for item in day["items"]:
            text = item["fr"]
            yield text
            for sentence in re.findall(r"[^.!?…]+(?:[.!?…]+|$)", text):
                if sentence.strip():
                    yield sentence.strip()


def make_clip(voice, text, destination):
    spoken = text.replace("NFC", "enne effe cé").replace("QR", "Q R")
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as track:
        voice.synthesize_wav(spoken, track)
    subprocess.run(
        [
            FFMPEG, "-v", "error", "-f", "wav", "-i", "pipe:0",
            "-c:a", "libmp3lame", "-b:a", "48k", str(destination),
        ],
        input=buffer.getvalue(),
        check=True,
    )


def main():
    course = json.loads(Path("course.js").read_text(encoding="utf-8").split("=", 1)[1].strip().removesuffix(";"))
    assert len(course) == 30
    assert len({item["id"] for day in course for item in day["items"]}) == sum(len(day["items"]) for day in course)

    output = Path("public")
    (output / "audio").mkdir(exist_ok=True)
    clips = {}
    with TemporaryDirectory() as temporary:
        model = Path(temporary) / VOICE
        for suffix in ("", ".json"):
            urlretrieve(f"{MODEL_BASE}{VOICE}{suffix}?download=true", str(model) + suffix)
        voice = PiperVoice.load(model)
        for index, text in enumerate(dict.fromkeys(lines_for_audio(course)), 1):
            path = f"audio/{index:03d}.mp3"
            make_clip(voice, text, output / path)
            clips[text] = path

    mapping = "window.COURSE_AUDIO = " + json.dumps(clips, ensure_ascii=False) + ";\n"
    (output / "audio-map.js").write_text(mapping, encoding="utf-8")
    print(f"Generated and encoded {len(clips)} pronunciation clips.")


if __name__ == "__main__":
    main()
