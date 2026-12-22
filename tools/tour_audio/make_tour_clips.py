"""Record an interactive tour's narration as natural-voice clips, with Kokoro (free, runs on the CPU, no text leaves the machine).

    node  tools/tour_audio/export_beats.mjs <tour folder> beats.json
    python tools/tour_audio/make_tour_clips.py <tour folder> beats.json [--voice af_heart] [--speed 1.0] [--model <folder>]

Writes <tour folder>/audio/<scene>_<n>.mp3 and audio/manifest.js (window.CLIPS = {"scene:n": {f, h}}). The player (engine.js)
uses a clip only while h matches the sentence on the page, so an edited sentence falls back to the browser voice until this
is run again. Only new or changed sentences are synthesized; a different voice or speed re-records everything.

Setup, once: pip install kokoro-onnx soundfile numpy ; ffmpeg on PATH ; the two model files from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 in the --model folder:
kokoro-v1.0.onnx (sha256 7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5) and
voices-v1.0.bin (sha256 bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d).
PRON respells names the model would misread; it changes only what is spoken, never the caption.
"""
import argparse
import json
import pathlib
import re
import subprocess

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ap = argparse.ArgumentParser()
ap.add_argument("tour")
ap.add_argument("beats")
ap.add_argument("--voice", default="af_heart")
ap.add_argument("--speed", type=float, default=1.0)
ap.add_argument("--model", default=str(pathlib.Path.home() / "kokoro_tmp" / "model"))
ap.add_argument("--ceiling", type=float, default=0.89, help="limiter ceiling for the few sentences whose peaks would clip (0.89 = -1 dB)")
a = ap.parse_args()

OUT = pathlib.Path(a.tour) / "audio"
WAV = OUT / "_wav"                       # working copies (uncompressed); removed at the end
WAV.mkdir(parents=True, exist_ok=True)
beats = json.loads(pathlib.Path(a.beats).read_text(encoding="utf-8"))
TAG = f"kokoro:{a.voice}:{a.speed}"

PRON = {                                  # spoken form of words the model would misread (whole words only)
    "Viterbi": "Vitterbee", "Cellpose": "Cell pose", "Trackastra": "Track astra", "Vutara": "Voo tara",
    "Mirny": "Meernee", "Levo": "Leevo", "Bruker": "Brooker", "CHOTA": "Chotta", "OpenMM": "Open M M", "YAML": "Yammel",
    "LNK": "L N K", "TRA": "T R A", "DET": "D E T", "VXL": "V X L", "MS2": "M S two", "polychrom": "poly chrome",
}
pron = re.compile(r"\b(" + "|".join(map(re.escape, PRON)) + r")\b")


def spoken(text: str) -> str:
    return pron.sub(lambda m: PRON[m.group(0)], text)


def stem(key: str) -> str:
    return key.replace(":", "_")


vf, mf, sf_state = OUT / "voice.txt", OUT / "manifest.js", WAV / "state.json"
state = json.loads(sf_state.read_text()) if sf_state.exists() else {}
if state.get("tag") != TAG:
    state = {"tag": TAG, "h": {}}
k = None
done = 0
for i, b in enumerate(beats):
    w = WAV / (stem(b["key"]) + ".wav")
    if state["h"].get(b["key"]) == b["h"] and w.exists():
        continue
    if k is None:
        k = Kokoro(str(pathlib.Path(a.model) / "kokoro-v1.0.onnx"), str(pathlib.Path(a.model) / "voices-v1.0.bin"))
    samples, sr = k.create(spoken(b["text"]), voice=a.voice, speed=a.speed, lang="en-us")
    samples = np.concatenate([samples, np.zeros(int(0.12 * sr), dtype=samples.dtype)])          # a breath of silence at the end
    sf.write(w, samples, sr, subtype="FLOAT")
    state["h"][b["key"]] = b["h"]
    done += 1
    if done % 10 == 0:
        sf_state.write_text(json.dumps(state))
        print(f"{i + 1}/{len(beats)}", flush=True)
sf_state.write_text(json.dumps(state))

# The model gives every sentence about the same loudness, so the level is left as it is. A few sentences have peaks above
# full scale; a limiter catches those instead of letting them clip (it does nothing below the ceiling).
total_s, over, odd = 0.0, 0, []
for b in beats:
    x, sr = sf.read(WAV / (stem(b["key"]) + ".wav"))
    dur = len(x) / sr - 0.12
    total_s += dur
    over += int(np.abs(x).max() > a.ceiling)
    wps = len(b["text"].split()) / max(dur, 1e-6)
    if float(np.sqrt((x ** 2).mean())) < 0.01:
        raise SystemExit(f"clip {b['key']} is (nearly) silent: stop, do not publish")
    if wps < 1.6 or wps > 4.2:
        odd.append((b["key"], round(wps, 2)))
for b in beats:
    f = OUT / (stem(b["key"]) + ".mp3")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(WAV / (stem(b["key"]) + ".wav")),
                    "-af", f"alimiter=limit={a.ceiling}:attack=3:release=50:level=disabled",
                    "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", str(f)], check=True)
clips = {b["key"]: {"f": "audio/" + stem(b["key"]) + ".mp3", "h": b["h"]} for b in beats}
mf.write_text("window.CLIPS = " + json.dumps(clips) + ";\n", encoding="utf-8")
vf.write_text(TAG + "\n", encoding="utf-8")
used = {stem(b["key"]) + ".mp3" for b in beats}
for f in OUT.glob("*.mp3"):               # clips of sentences that no longer exist
    if f.name not in used:
        f.unlink()
mb = sum(f.stat().st_size for f in OUT.glob("*.mp3")) / 1e6
print(f"voice {TAG}: {done} recorded, {len(beats)} clips, {total_s / 60:.1f} min of speech, {mb:.1f} MB, {over} sentences limited")
if odd:
    print("check by ear (unusual words per second):", odd)
print("working WAVs are in", WAV, "(delete the folder when the clips are published; it is gitignored)")
