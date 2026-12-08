import { describe, expect, it } from "vitest";
import {
  R_TORUS,
  R_TUBE,
  SEATS,
  centerOfEffect,
  circularMean,
  colRoot,
  fifths,
  norm,
  orbitPath,
  seatAngles,
  surfacePoint,
  toDegrees,
} from "../src/lib/torus";

const deg = (d: number) => (d * Math.PI) / 180;

/** 24 scores with the given weights at the given indices, zero elsewhere. */
const peaks = (spec: Record<number, number>) => {
  const a = new Array(24).fill(0);
  for (const [i, v] of Object.entries(spec)) a[Number(i)] = v;
  return a;
};

describe("circle of fifths", () => {
  it("places C G D A E B F# C# G# D# A# F at columns 0..11", () => {
    const order = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
    order.forEach((semitone, col) => {
      expect(fifths(semitone)).toBe(col);
      expect(colRoot(col)).toBe(semitone);
    });
  });
});

describe("seat plan", () => {
  it("has 24 seats with unique indices", () => {
    expect(SEATS).toHaveLength(24);
    expect(new Set(SEATS.map((s) => s.idx)).size).toBe(24);
  });
  it("puts a minor key on the meridian of its relative major", () => {
    const col = (name: string) => SEATS.find((s) => s.name === name)!.col;
    expect(col("A minor")).toBe(col("C major"));
    expect(col("E minor")).toBe(col("G major"));
    expect(col("D minor")).toBe(col("F major"));
  });
  it("puts major keys on the upper side of the tube and minor keys on the lower side", () => {
    for (const s of SEATS) expect(Math.sign(seatAngles(s).ph)).toBe(s.minor ? -1 : 1);
  });
});

describe("circularMean", () => {
  it("averages C major and F major to -15 degrees, not 165", () => {
    const c = seatAngles(SEATS.find((s) => s.name === "C major")!).th;
    const f = seatAngles(SEATS.find((s) => s.name === "F major")!).th;
    expect(toDegrees(c)).toBeCloseTo(0);
    expect(toDegrees(f)).toBeCloseTo(330); // one step back on the circle of fifths
    // The plain arithmetic mean of 0 and 330 degrees is 165, the far side of the circle.
    expect(toDegrees((c + f) / 2)).toBeCloseTo(165);
    const { mean, R } = circularMean([c, f]);
    expect(toDegrees(mean)).toBeCloseTo(-15, 9);
    expect(R).toBeCloseTo(Math.cos(deg(15)), 12);
  });

  it("gives the same answer for angles written as -30 and 330 degrees", () => {
    const a = circularMean([0, deg(-30)]);
    const b = circularMean([0, deg(330)]);
    expect(a.mean).toBeCloseTo(b.mean, 12);
  });

  it("handles the wrap at 0 / 360", () => {
    expect(toDegrees(circularMean([deg(350), deg(10)]).mean)).toBeCloseTo(0, 9);
    expect(toDegrees(circularMean([deg(170), deg(-170)]).mean)).toBeCloseTo(180, 9);
  });

  it("respects weights", () => {
    const { mean } = circularMean([0, deg(90)], [3, 1]);
    expect(toDegrees(mean)).toBeCloseTo((Math.atan2(1, 3) * 180) / Math.PI, 9);
  });

  it("has resultant length near 0 for evenly spread angles", () => {
    const angles = Array.from({ length: 12 }, (_, i) => (i / 12) * 2 * Math.PI);
    expect(circularMean(angles).R).toBeCloseTo(0, 12);
  });

  it("returns zeros for zero total weight", () => {
    expect(circularMean([1, 2], [0, 0])).toEqual({ mean: 0, R: 0 });
  });
});

describe("centerOfEffect", () => {
  it("sits on the seat when all the evidence is on one key", () => {
    const d = centerOfEffect(peaks({ 2: 0.8 })); // D major
    expect(toDegrees(d.th)).toBeCloseTo(60, 9);
    expect(d.ph).toBeCloseTo(seatAngles(SEATS[2]).ph, 12);
    expect(d.R).toBeCloseTo(1, 12);
  });

  it("lands between two keys one fifth apart (C major and F major gives -15 degrees)", () => {
    const p = centerOfEffect(peaks({ 0: 0.7, 5: 0.7 }));
    expect(toDegrees(p.th)).toBeCloseTo(-15, 9);
    expect(p.R).toBeCloseTo(Math.cos(deg(15)), 12);
  });

  it("keeps a major key and its relative minor on one meridian, midway across the tube", () => {
    const p = centerOfEffect(peaks({ 0: 0.6, 21: 0.6 })); // C major + A minor
    expect(toDegrees(p.th)).toBeCloseTo(0, 9);
    expect(p.ph).toBeCloseTo(0, 12);
    expect(p.R).toBeCloseTo(1, 12);
  });

  it("has concentration near 0 when every key scores the same", () => {
    expect(centerOfEffect(new Array(24).fill(0.5)).R).toBeCloseTo(0, 12);
  });

  it("is a scale-free function of the scores", () => {
    const a = centerOfEffect(peaks({ 0: 0.7, 7: 0.3 }));
    const b = centerOfEffect(peaks({ 0: 7, 7: 3 }));
    expect(a.th).toBeCloseTo(b.th, 12);
    expect(a.R).toBeCloseTo(b.R, 12);
  });

  it("ignores negative scores", () => {
    const a = centerOfEffect(peaks({ 0: 0.7, 5: -0.5 }));
    const b = centerOfEffect(peaks({ 0: 0.7 }));
    expect(a.th).toBeCloseTo(b.th, 12);
  });
});

describe("orbitPath", () => {
  it("moves from C major to D major when the key changes", () => {
    const path = orbitPath([peaks({ 0: 0.9 }), peaks({ 0: 0.9 }), peaks({ 2: 0.9 }), peaks({ 2: 0.9 })]);
    expect(toDegrees(path[0].th)).toBeCloseTo(0, 9);
    expect(toDegrees(path[3].th)).toBeCloseTo(60, 9);
  });
});

describe("norm", () => {
  it("scales by the maximum and clips negatives", () => {
    expect(norm([0.5, 1, -0.2])).toEqual([0.5, 1, 0]);
  });
  it("falls back to min-max when every score is non-positive", () => {
    expect(norm([-0.5, -0.1, -0.3])).toEqual([0, 1, 0.5]);
  });
});

describe("surfacePoint", () => {
  it("lies on the torus: distance to the core circle equals the tube radius", () => {
    for (const [th, ph] of [[0, 1.05], [2, -1.05], [4.1, 0.3], [-3, 2.2]]) {
      const [x, y, z] = surfacePoint(th, ph);
      const d = Math.hypot(Math.hypot(x, z) - R_TORUS, y);
      expect(d).toBeCloseTo(R_TUBE, 12);
    }
  });
});
