#!/usr/bin/env python3
"""Turn an audio file into a chroma sequence JSON that the demo can load.

Writes {"beats": [...], "chroma": [[12 values], ...]} with one vector per fixed time
step (default 0.5 s). Each vector is the mean chroma_cqt over its step, scaled so its
largest bin is 1.

This is a convenience for trying your own audio. It does not track beats. For a
beat-synchronous grid, see the analysis scripts of Cerebro Main Machine.

Needs librosa (pip install librosa).

Usage: python3 scripts/audio_to_chroma.py input.wav output.json [--step 0.5]
"""
import argparse
import json

import librosa
import numpy as np

SR = 22050
HOP = 512


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--step", type=float, default=0.5, help="seconds per vector")
    a = ap.parse_args()

    y, _ = librosa.load(a.input, sr=SR, mono=True)
    y = librosa.effects.harmonic(y, margin=3.0)
    ch = librosa.feature.chroma_cqt(y=y, sr=SR, hop_length=HOP, tuning=librosa.estimate_tuning(y=y, sr=SR))
    per = max(1, int(round(a.step * SR / HOP)))
    times, rows = [], []
    for start in range(0, ch.shape[1], per):
        v = ch[:, start:start + per].mean(axis=1)
        m = v.max()
        rows.append([round(float(x / m) if m > 0 else 0.0, 4) for x in v])
        times.append(round(start * HOP / SR, 3))
    with open(a.output, "w", encoding="utf-8") as f:
        json.dump({"beats": times, "chroma": rows}, f, separators=(",", ":"))
    print(f"wrote {a.output}: {len(rows)} vectors")


if __name__ == "__main__":
    main()
