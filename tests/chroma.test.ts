import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { indexAt, isChromaSequence, parseChromaSequence, smoothChroma } from "../src/lib/chroma";
import { argmax, keyName, keyScores24 } from "../src/lib/keyProfiles";
import { centerOfEffect, toDegrees } from "../src/lib/torus";

const v = (x: number) => new Array(12).fill(x);

describe("input format", () => {
  it("accepts a valid sequence", () => {
    expect(isChromaSequence({ beats: [0, 1], chroma: [v(0), v(1)] })).toBe(true);
  });
  it("rejects wrong shapes", () => {
    expect(isChromaSequence({ beats: [0], chroma: [[1, 2, 3]] })).toBe(false);
    expect(isChromaSequence({ beats: [0, 1], chroma: [v(0)] })).toBe(false);
    expect(isChromaSequence({ beats: [], chroma: [] })).toBe(false);
    expect(isChromaSequence({ beats: [0], chroma: [v(NaN)] })).toBe(false);
    expect(isChromaSequence(null)).toBe(false);
  });
  it("gives readable errors", () => {
    expect(() => parseChromaSequence("{")).toThrow(/valid JSON/);
    expect(() => parseChromaSequence("{}")).toThrow(/Expected/);
  });
});

describe("indexAt", () => {
  it("finds the interval that contains t", () => {
    expect(indexAt([1, 2, 3], 0.5)).toBe(-1);
    expect(indexAt([1, 2, 3], 2.5)).toBe(1);
    expect(indexAt([1, 2, 3], 99)).toBe(2);
  });
});

describe("smoothChroma", () => {
  it("is the identity for a window of 1", () => {
    const c = [v(1), v(3)];
    expect(smoothChroma(c, 1)).toEqual(c);
  });
  it("averages the last `window` vectors", () => {
    expect(smoothChroma([v(0), v(2), v(4)], 2).map((x) => x[0])).toEqual([0, 1, 3]);
  });
});

describe("demo data", () => {
  const demo = JSON.parse(readFileSync(join(__dirname, "../public/demo/chroma.json"), "utf-8"));

  it("is a valid chroma sequence", () => {
    expect(isChromaSequence(demo)).toBe(true);
  });

  it("starts in C major and ends in D major, and the orbit moves by 60 degrees on the circle of fifths", () => {
    const scores = (chroma: number[][]) => {
      const mean = new Array(12).fill(0);
      for (const c of chroma) c.forEach((x, k) => (mean[k] += x / chroma.length));
      return keyScores24(mean);
    };
    const n = demo.chroma.length;
    const first = scores(demo.chroma.slice(2, Math.floor(n / 2) - 2));
    const second = scores(demo.chroma.slice(Math.floor(n / 2) + 2, n));
    expect(keyName(argmax(first))).toBe("C major");
    expect(keyName(argmax(second))).toBe("D major");
    const a = centerOfEffect(first);
    const b = centerOfEffect(second);
    const step = ((toDegrees(b.th - a.th) % 360) + 540) % 360 - 180;
    expect(step).toBeGreaterThan(30);
    expect(step).toBeLessThan(75);
  });
});
