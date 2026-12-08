import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { KRUMHANSL, SHAATH, argmax, keyName, keyScores24, pearson, topMargin } from "../src/lib/keyProfiles";

const rotate = (profile: readonly number[], root: number) => profile.map((_, i) => profile[(i - root + 12) % 12]);

describe("pearson", () => {
  it("is 1 for identical and -1 for opposite vectors", () => {
    expect(pearson([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
    expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1);
  });
  it("ignores offset and scale", () => {
    expect(pearson([1, 2, 3, 5], [10, 20, 30, 50])).toBeCloseTo(1);
    expect(pearson([1, 2, 3, 5], [101, 102, 103, 105])).toBeCloseTo(1);
  });
  it("returns 0 when a vector has no variance", () => {
    expect(pearson([1, 1, 1], [1, 2, 3])).toBe(0);
  });
});

describe("keyScores24", () => {
  it("returns 24 scores in [-1, 1]", () => {
    const s = keyScores24([1, 0, 0.5, 0, 0.7, 0.2, 0, 0.9, 0, 0.3, 0, 0.1]);
    expect(s).toHaveLength(24);
    for (const v of s) {
      expect(v).toBeGreaterThanOrEqual(-1);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it("recovers every major key from its own profile", () => {
    for (const set of [KRUMHANSL, SHAATH]) {
      for (let r = 0; r < 12; r++) {
        const s = keyScores24(rotate(set.major, r), set);
        expect(argmax(s)).toBe(r);
        expect(s[r]).toBeCloseTo(1);
      }
    }
  });

  it("recovers every minor key from its own profile", () => {
    for (const set of [KRUMHANSL, SHAATH]) {
      for (let r = 0; r < 12; r++) {
        const s = keyScores24(rotate(set.minor, r), set);
        expect(argmax(s)).toBe(12 + r);
      }
    }
  });

  it("names the keys in score order", () => {
    expect(keyName(0)).toBe("C major");
    expect(keyName(2)).toBe("D major");
    expect(keyName(12)).toBe("C minor");
    expect(keyName(21)).toBe("A minor");
  });

  it("reads a plain C major triad as C major with the default profiles", () => {
    const triad = [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0];
    expect(keyName(argmax(keyScores24(triad)))).toBe("C major");
  });

  it("is unchanged by scaling the chroma", () => {
    const c = [0.9, 0.1, 0.4, 0.2, 0.8, 0.3, 0.1, 0.7, 0.1, 0.4, 0.2, 0.3];
    const a = keyScores24(c);
    const b = keyScores24(c.map((x) => x * 7));
    a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 12));
  });

  it("gives zeros for silence and for a flat vector", () => {
    for (const v of [new Array(12).fill(0), new Array(12).fill(0.5)]) {
      expect(keyScores24(v).every((x) => x === 0)).toBe(true);
    }
  });

  it("rejects input that is not 12 bins", () => {
    expect(() => keyScores24([1, 2, 3])).toThrow();
  });

  it("matches a reference implementation in Python (tests/fixtures/parity.json)", () => {
    const fx = JSON.parse(readFileSync(join(__dirname, "fixtures/parity.json"), "utf-8")) as {
      cases: { chroma: number[]; krumhansl: number[]; shaath: number[] }[];
    };
    expect(fx.cases.length).toBeGreaterThan(10);
    for (const c of fx.cases) {
      const kk = keyScores24(c.chroma, KRUMHANSL);
      const sh = keyScores24(c.chroma, SHAATH);
      kk.forEach((v, i) => expect(Math.abs(v - c.krumhansl[i])).toBeLessThan(1e-9));
      sh.forEach((v, i) => expect(Math.abs(v - c.shaath[i])).toBeLessThan(1e-9));
    }
  });
});

describe("topMargin", () => {
  it("is the gap between the best two scores", () => {
    expect(topMargin([0.1, 0.9, 0.5])).toBeCloseTo(0.4);
    expect(topMargin([0.2, 0.2])).toBe(0);
  });
});
