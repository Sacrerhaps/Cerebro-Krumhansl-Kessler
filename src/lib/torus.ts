// Key torus geometry and the center of effect.
//
// The 24 keys sit on a torus. Going around the long way (theta) steps along the circle
// of fifths. Going around the tube (phi) switches between major and minor. A minor key
// shares a meridian with its relative major (A minor sits with C major). This is the
// arrangement Krumhansl and Kessler (1982) found by scaling the distances between their
// key profiles, in which the 24 keys fall on a torus.
//
// A frame of key scores becomes one point on the surface: the weighted center of the
// 24 key positions, in the spirit of the center of effect in Chew's spiral array.
// Because the surface is periodic, positions are averaged as directions (circular
// mean), not as numbers.

import { NOTE_NAMES } from "./keyProfiles";

/** Position on the circle of fifths: C=0, G=1, D=2, ... F=11. */
export const fifths = (semitone: number): number => (((semitone * 7) % 12) + 12) % 12;

/** Root (in semitones) of the key in meridian column c, the inverse of `fifths`. */
export const colRoot = (c: number): number => (c * 7) % 12;

export interface Seat {
  /** Index into the 24 key scores. */
  idx: number;
  name: string;
  /** Short label: "C" for C major, "c" for C minor. */
  short: string;
  minor: boolean;
  /** Meridian column 0..11 (position on the circle of fifths). */
  col: number;
}

function seatPlan(): Seat[] {
  const seats: Seat[] = [];
  for (let i = 0; i < 12; i++) {
    seats.push({ idx: i, name: `${NOTE_NAMES[i]} major`, short: NOTE_NAMES[i], minor: false, col: fifths(i) });
  }
  for (let i = 0; i < 12; i++) {
    seats.push({
      idx: 12 + i,
      name: `${NOTE_NAMES[i]} minor`,
      short: NOTE_NAMES[i].toLowerCase(),
      minor: true,
      col: (((fifths(i) - 3) % 12) + 12) % 12,
    });
  }
  return seats;
}

export const SEATS: readonly Seat[] = seatPlan();

export const R_TORUS = 2.1;
export const R_TUBE = 0.95;
const PHI = 1.05;

/** Angles of a key seat: theta along the circle of fifths, phi around the tube. */
export const seatAngles = (seat: Seat): { th: number; ph: number } => ({
  th: (seat.col / 12) * Math.PI * 2,
  ph: seat.minor ? -PHI : PHI,
});

/** Point on (or `lift` above) the torus surface for the angles (th, ph). Y is up. */
export function surfacePoint(th: number, ph: number, lift = 0): [number, number, number] {
  const rr = R_TUBE + lift;
  return [(R_TORUS + rr * Math.cos(ph)) * Math.cos(th), rr * Math.sin(ph), (R_TORUS + rr * Math.cos(ph)) * Math.sin(th)];
}

export const seatWorldPos = (seat: Seat, lift = 0) => {
  const { th, ph } = seatAngles(seat);
  return surfacePoint(th, ph, lift);
};

/**
 * Scale scores by their maximum, negatives to 0. Not min-max: min-max would stretch every
 * piece to the full 0..1 range and hide the difference between a clear key (one bright seat)
 * and an unclear one (many medium seats).
 */
export function norm(scores: readonly number[]): number[] {
  const mx = Math.max(...scores);
  if (mx <= 0) {
    const mn = Math.min(...scores);
    const d = mx - mn || 1;
    return scores.map((s) => (s - mn) / d);
  }
  return scores.map((s) => Math.max(0, s) / mx);
}

/**
 * Circular mean of angles (radians) with optional weights.
 * Returns the mean direction in (-pi, pi] and the mean resultant length R in [0, 1].
 * R is 1 when all angles agree and near 0 when they are spread around the circle.
 * With total weight 0 the result is { mean: 0, R: 0 }.
 */
export function circularMean(angles: readonly number[], weights?: readonly number[]): { mean: number; R: number } {
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let i = 0; i < angles.length; i++) {
    const w = weights ? weights[i] : 1;
    sx += w * Math.cos(angles[i]);
    sy += w * Math.sin(angles[i]);
    sw += w;
  }
  if (!(sw > 0)) return { mean: 0, R: 0 };
  return { mean: Math.atan2(sy, sx), R: Math.hypot(sx, sy) / sw };
}

export interface OrbitPoint {
  /** Direction along the circle of fifths, radians, (-pi, pi]. */
  th: number;
  /** Direction around the tube, major (+) to minor (-). */
  ph: number;
  /** Concentration in [0, 1] along theta: how much of the evidence sits on one meridian. */
  R: number;
}

/** One frame of 24 key scores -> a point on the torus and a concentration value. */
export function centerOfEffect(scores: readonly number[]): OrbitPoint {
  const w = norm(scores);
  const th = circularMean(SEATS.map((s) => seatAngles(s).th), SEATS.map((s) => w[s.idx]));
  const ph = circularMean(SEATS.map((s) => seatAngles(s).ph), SEATS.map((s) => w[s.idx]));
  return { th: th.mean, ph: ph.mean, R: th.R };
}

export const orbitPath = (keyScores: readonly (readonly number[])[]): OrbitPoint[] => keyScores.map(centerOfEffect);

export const orbitWorldPos = (p: Pick<OrbitPoint, "th" | "ph">, lift = 0.07) => surfacePoint(p.th, p.ph, lift);

/** Radians to degrees in (-180, 180]. */
export const toDegrees = (rad: number): number => (rad * 180) / Math.PI;
