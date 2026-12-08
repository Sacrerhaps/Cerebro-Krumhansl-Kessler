#!/usr/bin/env python3
"""Write tests/fixtures/parity.json: reference key scores computed in Python.

The reference is the 24-score routine from the Cerebro Main Machine analysis scripts
(`key_scores24`), written here with plain numpy so this repository does not depend on
that one. The TypeScript tests compare against these numbers to 1e-9.

Usage: python3 scripts/make_parity_fixture.py
"""
import json
import os

import numpy as np

KK_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
KK_MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
SH_MAJ = [6.6, 2.0, 3.5, 2.3, 4.6, 4.0, 2.5, 5.2, 2.4, 3.7, 2.3, 3.4]
SH_MIN = [6.5, 2.7, 3.5, 5.4, 2.6, 3.5, 2.5, 5.2, 4.0, 2.7, 4.3, 3.2]


def corr(a, b):
    a = np.asarray(a, float) - np.mean(a)
    b = np.asarray(b, float) - np.mean(b)
    d = np.sqrt((a * a).sum() * (b * b).sum())
    return float((a * b).sum() / d) if d else 0.0


def key_scores24(vec, maj, mn):
    majors, minors = [], []
    for r in range(12):
        rot = [vec[(i + r) % 12] for i in range(12)]
        majors.append(corr(rot, maj))
        minors.append(corr(rot, mn))
    return majors + minors


def main():
    rng = np.random.default_rng(7)
    chromas = [rng.random(12).round(4).tolist() for _ in range(40)]
    # a few structured cases: a C major triad, an A minor triad, silence, a flat vector
    for idx in ((0, 4, 7), (9, 0, 4)):
        v = [0.0] * 12
        for i in idx:
            v[i] = 1.0
        chromas.append(v)
    chromas.append([0.0] * 12)
    chromas.append([0.5] * 12)
    out = {
        "cases": [
            {
                "chroma": c,
                "krumhansl": key_scores24(c, KK_MAJ, KK_MIN),
                "shaath": key_scores24(c, SH_MAJ, SH_MIN),
            }
            for c in chromas
        ]
    }
    path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tests", "fixtures", "parity.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f)
    print(f"wrote {path} ({len(chromas)} cases)")


if __name__ == "__main__":
    main()
