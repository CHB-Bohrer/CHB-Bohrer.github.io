"""Listen to every recorded clip with a speech recognizer and compare with its caption (a check for clips nobody has heard).

    python check_clips_asr.py <tour folder> <beats.json> --model <folder with a sherpa-onnx Whisper model>

Model, once: sherpa-onnx-whisper-base.en from https://github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models ; pip install sherpa-onnx soundfile.
Prints the word error rate overall and every clip above --flag. A recognizer mishears names and jargon, so a flagged clip
is one to listen to, not proof of a fault; a clip that is cut short, silent or garbled shows as a very high rate.
"""
import argparse
import glob
import json
import pathlib
import re
import subprocess

import numpy as np
import sherpa_onnx
import soundfile as sf

ap = argparse.ArgumentParser()
ap.add_argument("tour"); ap.add_argument("beats"); ap.add_argument("--model", required=True)
ap.add_argument("--flag", type=float, default=0.25); ap.add_argument("--threads", type=int, default=2)
ap.add_argument("--out", default=None, help="write the per-clip table here (json)")
a = ap.parse_args()
m = pathlib.Path(a.model)
enc = sorted(glob.glob(str(m / "*encoder.int8.onnx")) or glob.glob(str(m / "*encoder.onnx")))[0]
dec = sorted(glob.glob(str(m / "*decoder.int8.onnx")) or glob.glob(str(m / "*decoder.onnx")))[0]
rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=enc, decoder=dec, tokens=glob.glob(str(m / "*tokens.txt"))[0],
                                                 num_threads=a.threads, language="en", task="transcribe")
NUM = {"0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten"}


def words(t):
    t = t.lower().replace("-", " ").replace("'", "")
    t = re.sub(r"[^a-z0-9 ]+", " ", t)
    return [NUM.get(w, w) for w in t.split()]


def wer(ref, hyp):
    d = np.arange(len(hyp) + 1)
    for i, r in enumerate(ref, 1):
        prev, d[0] = d[0], i
        for j, h in enumerate(hyp, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (r != h))
    return d[-1] / max(len(ref), 1)


def decode(x, sr):
    out = []
    step = 28 * sr                                   # Whisper hears 30 s at a time
    for i in range(0, len(x), step):
        s = rec.create_stream(); s.accept_waveform(sr, x[i:i + step]); rec.decode_stream(s); out.append(s.result.text)
    return " ".join(out)


beats = json.loads(pathlib.Path(a.beats).read_text(encoding="utf-8"))
rows, err, tot = [], 0.0, 0
for b in beats:
    f = pathlib.Path(a.tour) / "audio" / (b["key"].replace(":", "_") + ".mp3")
    wav = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(wav, np.float32)
    hyp = decode(x, 16000)
    r, h = words(b["text"]), words(hyp)
    w = wer(r, h)
    err += w * len(r); tot += len(r)
    rows.append({"key": b["key"], "wer": round(float(w), 3), "seconds": round(len(x) / 16000, 2), "words": len(r), "text": b["text"], "heard": hyp.strip()})
flag = [r for r in rows if r["wer"] > a.flag]
print(f"{len(rows)} clips, {tot} words, overall word error rate {100 * err / tot:.1f}%, {len(flag)} clips above {100 * a.flag:.0f}%")
for r in sorted(flag, key=lambda r: -r["wer"]):
    print(f"  {r['key']}  {100 * r['wer']:.0f}%\n     caption: {r['text']}\n     heard:   {r['heard']}")
if a.out:
    pathlib.Path(a.out).write_text(json.dumps(rows, indent=1), encoding="utf-8")
