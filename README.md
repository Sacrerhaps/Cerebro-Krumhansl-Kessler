# Cerebro Krumhansl-Kessler

[![ci](https://github.com/Sacrerhaps/Cerebro-Krumhansl-Kessler/actions/workflows/ci.yml/badge.svg)](https://github.com/Sacrerhaps/Cerebro-Krumhansl-Kessler/actions/workflows/ci.yml)

A small viewer for key evidence. It takes a sequence of chroma vectors, scores each one against 24 key profiles, and shows the result on a torus: a 3D surface lit by the 24 scores, an unrolled 2D map of the same surface, a plot of the raw scores, and a point that moves over the surface as the music plays.

![Key evidence torus with the moving point, the unrolled map and the score plot](docs/images/torus.png)

## Why it exists

A key estimate is usually one label. The scores behind it hold more: how close the runner-up is, whether the evidence sits on one key or is spread over several, and how it moves when the music modulates. This viewer keeps all 24 numbers visible. It comes from Cerebro, a project built on the rule that an instrument should show what it measured and show when the measurement is weak.

## Run it

```
npm install
npm run dev
```

Open the address that Vite prints. The demo loads by itself: a synthetic 78 second piece that goes from C major to D major at 38.4 seconds. Press Play. The orbit moves from the C major region toward D major as the key changes.

```
npm test          # 41 tests
npm run typecheck
npm run build
```

### Your own data

Use "Chroma JSON" in the page, or replace `public/demo/chroma.json`. The format:

```json
{ "beats": [0.0, 0.5, 1.0], "chroma": [[0.1, 0, 0.8, 0, 0, 0.4, 0, 0.9, 0, 0, 0, 0], [], []] }
```

`beats[i]` is the start time of the interval that `chroma[i]` describes. Each vector has 12 values, index 0 is the pitch class C. The scale does not matter, since correlation ignores scale and offset. Any time grid works.

`scripts/audio_to_chroma.py` makes such a file from an audio file at a fixed time step. It needs `librosa`. For a beat-synchronous grid, use the analysis scripts of Cerebro Main Machine, whose `chroma_sync.json` has the same shape.

"Audio (optional)" loads a file to play in step with the orbit. Without audio, Play runs a timer.

### Demo data

`public/demo/chroma.json` and `public/demo/demo.m4a` come from a synthetic track: piano-like chord stabs at 100 BPM, bars 1 to 16 in C major (C Am F G), bars 17 to 32 in D major (D Bm G A). The generator lives in Cerebro Main Machine (`scripts/make_demo_track.py`). The chroma file is its beat-synchronous chroma, 127 frames. No recording is involved.

## How it works

Key scores. A chroma vector is rotated so each of the 12 pitch classes comes first in turn. Each rotation is correlated (Pearson) with a major profile and a minor profile. That gives 24 numbers: major C to B, then minor c to b. The profiles are the probe-tone ratings of Krumhansl and Kessler (1982). A second set, Sha'ath's variant, is included because the Python scripts of Cerebro Main Machine use it. Switching the profile in the page shows the difference.

Torus. The 24 keys sit on a torus. The long way around is the circle of fifths: C, G, D, A, and so on, 12 steps. The short way around switches between major and minor. A minor key shares a meridian with its relative major, so A minor sits next to C major. This layout follows the arrangement Krumhansl and Kessler found when they scaled the distances between key profiles. The coordinates are fixed in `src/lib/torus.ts`; the program does not recompute them.

Center of effect. One frame of 24 scores becomes one point on the surface. The scores are scaled by their maximum, negatives set to zero, and used as weights on the 24 key positions. The point is the weighted center, in the spirit of the center of effect in Chew's spiral array.

The surface wraps, so the center is an average of directions. With theta for position around the circle of fifths:

```
theta_mean = atan2( sum w_k sin(theta_k), sum w_k cos(theta_k) )
R          = sqrt( (sum w_k sin)^2 + (sum w_k cos)^2 ) / sum w_k
```

The same is done for phi, the major and minor direction. The periodic case is the reason for this. C major sits at 0 degrees and F major one step back on the circle of fifths, at -30 degrees. The same point can be written as 330 degrees. The plain average of 0 and -30 is -15, but the plain average of 0 and 330 is 165, on the opposite side of the circle. The circular mean gives -15 for both spellings. This is one of the tests.

R is the mean resultant length, between 0 and 1. It is 1 when all the evidence sits on one meridian and near 0 when it is spread evenly around the circle of fifths. The viewer draws a high R as a small sharp point and a low R as a larger, fainter one with a wide halo.

The surface color is a sum of Gaussian bumps centered on the 24 seats, weighted by the scores. A display gamma of 1.45 is applied to the final brightness. It changes how the heat looks and nothing else.

"Window" averages the last few chroma frames before scoring. "Surface" chooses whether the 3D surface and the other figures show the current frame or the mean of the whole piece. The orbit always moves with the current frame.

## Tests

`vitest` runs these:

- key scores: each of the 12 major and 12 minor profiles, rotated, is recognized as its own key; scale and offset do not change the scores; silence and a flat vector give zeros
- parity with Python: the scores for 44 chroma vectors match a reference computed in Python (`scripts/make_parity_fixture.py`) to 1e-9, for both profile sets
- circular mean: the C major and F major case, the wrap at 0 and 360 degrees, weights, and zero weight
- center of effect: a single key gives its own seat with R of 1, two keys a fifth apart give -15 degrees, a major key and its relative minor share a meridian, equal scores give R of 0
- orbit: a key change from C major to D major moves theta by 60 degrees
- demo data: the first half reads C major, the second half D major

## Limits

- Only as good as the chroma. Chroma from a full mix carries drums, vocals and overtones into the scores. The demo chroma comes from the harmonic part of a synthetic signal.
- A profile correlation measures how well pitch-class energy fits a typical major or minor key. It does not detect modal music, chromatic passages or atonal music, and it can give high scores in the wrong key for chords that belong to several keys.
- R describes concentration along the circle of fifths only. Whether the evidence is major or minor is carried by phi, which has no concentration measure here.
- Only the demo data has been tried. No accuracy figure for real recordings is claimed.
- The torus layout is a fixed arrangement, not a fit to your data.

## References

- Krumhansl, C. L. and Kessler, E. J. (1982). Tracing the dynamic changes in perceived tonal organization in a spatial representation of musical keys. Psychological Review, 89(4), 334-368.
- Chew, E. (2000). Towards a mathematical model of tonality. PhD thesis, Massachusetts Institute of Technology. The spiral array and the center of effect.

## License

MIT. See `LICENSE`.
