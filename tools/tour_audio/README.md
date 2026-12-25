# Recorded narration for the interactive tours

The interactive tours (`tutorials/lear/`, `tutorials/sim-live-cell-analysis/`) speak each sentence from a recorded clip in
the tour's `audio/` folder. A clip is used only while it matches the sentence on the page (`audio/manifest.js` holds a hash
of each sentence). If the folder is missing, or a sentence was edited, the player falls back to the browser's built-in
voice, which sounds robotic. So after editing a tour's text, record again: only the changed sentences are redone.

The voice is Kokoro (free, runs on a CPU, no text leaves the machine), voice `af_heart` at normal speed, the same voice as
the tutorial movies. The voice a tour was recorded with is in its `audio/voice.txt`.

## Record a tour

```
node   tools/tour_audio/export_beats.mjs    tutorials/lear beats.json
python tools/tour_audio/make_tour_clips.py  tutorials/lear beats.json --model <folder with the two Kokoro files>
python tools/tour_audio/check_tour_audio.py tutorials/lear
```

- `export_beats.mjs` reads every sentence from the tour's scene files (no browser needed).
- `make_tour_clips.py` records new or changed sentences, writes the MP3s and `manifest.js`, and removes clips of sentences
  that no longer exist. `--voice am_michael` (or any other Kokoro voice) re-records the whole tour in that voice;
  `--speed 1.1` speaks faster without the artefacts of speeding up playback.
- `check_tour_audio.py` opens the tour in headless Chrome and fails unless every sentence has a matching clip that loads
  and the recorded voice is the default.
- `check_clips_asr.py` (optional) transcribes every clip with a speech recognizer and lists clips that do not match
  their caption: a check for clips nobody has listened to.

Setup, once: `pip install kokoro-onnx soundfile numpy playwright` (and `sherpa-onnx` for the optional check), ffmpeg and
Node on the PATH. Model files and their checksums are named at the top of `make_tour_clips.py` and `check_clips_asr.py`.

The `audio/_wav/` working folders are not committed. Delete them after publishing, or keep them to make a later change of
loudness or format quick.
