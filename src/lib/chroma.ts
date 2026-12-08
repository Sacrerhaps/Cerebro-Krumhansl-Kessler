// The input format: a sequence of 12-bin chroma vectors with a time for each.
//
//   { "beats": [t0, t1, ...], "chroma": [[c0 .. c11], [c0 .. c11], ...] }
//
// `beats[i]` is the start time in seconds of the interval that `chroma[i]` describes.
// Any regular or irregular time grid works. Index 0 of a vector is the pitch class C.

export interface ChromaSequence {
  beats: number[];
  chroma: number[][];
}

export function isChromaSequence(d: unknown): d is ChromaSequence {
  const c = d as ChromaSequence;
  return (
    !!c &&
    Array.isArray(c.beats) &&
    Array.isArray(c.chroma) &&
    c.beats.length > 0 &&
    c.beats.length === c.chroma.length &&
    c.beats.every((b) => typeof b === "number" && isFinite(b)) &&
    c.chroma.every((v) => Array.isArray(v) && v.length === 12 && v.every((x) => typeof x === "number" && isFinite(x)))
  );
}

/** Parse and validate. Throws an Error with a readable message. */
export function parseChromaSequence(text: string): ChromaSequence {
  let d: unknown;
  try {
    d = JSON.parse(text);
  } catch {
    throw new Error("The file is not valid JSON.");
  }
  if (!isChromaSequence(d)) {
    throw new Error('Expected {"beats": number[], "chroma": number[][12]} with one 12-bin vector per time.');
  }
  return { beats: d.beats, chroma: d.chroma };
}

/** Index of the interval that contains t, or -1 before the first time. */
export function indexAt(times: readonly number[], t: number): number {
  if (!times.length || t < times[0]) return -1;
  let lo = 0;
  let hi = times.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Mean of chroma[i - window + 1 .. i]. window = 1 returns the vector itself. */
export function smoothChroma(chroma: readonly number[][], window: number): number[][] {
  const w = Math.max(1, Math.floor(window));
  if (w === 1) return chroma.map((v) => [...v]);
  return chroma.map((_, i) => {
    const start = Math.max(0, i - w + 1);
    const out = new Array(12).fill(0);
    for (let j = start; j <= i; j++) for (let k = 0; k < 12; k++) out[k] += chroma[j][k];
    const n = i - start + 1;
    return out.map((v) => v / n);
  });
}
