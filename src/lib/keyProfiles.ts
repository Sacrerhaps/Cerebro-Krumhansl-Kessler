// Key scores from chroma: Pearson correlation with 24 rotated key profiles.
//
// Score order: index 0-11 are major keys C..B, index 12-23 are minor keys c..b.

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

export interface ProfileSet {
  name: string;
  major: readonly number[];
  minor: readonly number[];
}

/**
 * Krumhansl and Kessler (1982), "Tracing the dynamic changes in perceived tonal
 * organization in a spatial representation of musical keys", Psychological Review 89.
 * Probe-tone ratings, tonic first.
 */
export const KRUMHANSL: ProfileSet = {
  name: "Krumhansl-Kessler",
  major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
};

/**
 * Sha'ath's profiles, a variant of the Krumhansl-Kessler profiles. Cerebro Main Machine
 * uses these in its Python scripts, so they are included to compare results across both
 * projects.
 */
export const SHAATH: ProfileSet = {
  name: "Sha'ath",
  major: [6.6, 2.0, 3.5, 2.3, 4.6, 4.0, 2.5, 5.2, 2.4, 3.7, 2.3, 3.4],
  minor: [6.5, 2.7, 3.5, 5.4, 2.6, 3.5, 2.5, 5.2, 4.0, 2.7, 4.3, 3.2],
};

export const PROFILE_SETS = { krumhansl: KRUMHANSL, shaath: SHAATH } as const;
export type ProfileId = keyof typeof PROFILE_SETS;

/** Pearson correlation. Returns 0 when either input has no variance. */
export function pearson(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = a.length;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) {
    ma += a[i];
    mb += b[i];
  }
  ma /= n;
  mb /= n;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma;
    const db = b[i] - mb;
    sab += da * db;
    saa += da * da;
    sbb += db * db;
  }
  const d = Math.sqrt(saa * sbb);
  return d > 0 ? sab / d : 0;
}

/**
 * The 24 key scores for a 12-bin chroma vector (index 0 = C).
 * Key k is scored by rotating the chroma so that pitch class k comes first, then
 * correlating with the major and the minor profile.
 */
export function keyScores24(chroma: ArrayLike<number>, profiles: ProfileSet = KRUMHANSL): number[] {
  if (chroma.length !== 12) throw new Error(`chroma must have 12 bins, got ${chroma.length}`);
  const majors: number[] = [];
  const minors: number[] = [];
  const rot = new Array<number>(12);
  for (let r = 0; r < 12; r++) {
    for (let i = 0; i < 12; i++) rot[i] = chroma[(i + r) % 12];
    majors.push(pearson(rot, profiles.major));
    minors.push(pearson(rot, profiles.minor));
  }
  return [...majors, ...minors];
}

export function keyName(index: number): string {
  return `${NOTE_NAMES[index % 12]} ${index < 12 ? "major" : "minor"}`;
}

export function argmax(a: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < a.length; i++) if (a[i] > a[best]) best = i;
  return best;
}

/** Gap between the best and the second best score. */
export function topMargin(scores: ArrayLike<number>): number {
  let first = -Infinity;
  let second = -Infinity;
  for (let i = 0; i < scores.length; i++) {
    const s = scores[i];
    if (s > first) {
      second = first;
      first = s;
    } else if (s > second) second = s;
  }
  return first - second;
}
