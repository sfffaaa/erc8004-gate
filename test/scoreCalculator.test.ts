import { describe, it, expect } from "vitest";
import { calculateScore } from "../src/scoreCalculator.js";

describe("calculateScore", () => {
  it("returns 100 for all max feedback values (127)", () => {
    const feedbacks = [{ value: 127 }, { value: 127 }];
    expect(calculateScore(feedbacks)).toBe(100);
  });

  it("returns 0 for all min feedback values (-128)", () => {
    const feedbacks = [{ value: -128 }, { value: -128 }];
    expect(calculateScore(feedbacks)).toBe(0);
  });

  it("returns 50 for feedback value of -0.5 (midpoint)", () => {
    // avg = -0.5 → ((−0.5 + 128) / 255) * 100 ≈ 50
    const feedbacks = [{ value: -1 }, { value: 0 }];
    const score = calculateScore(feedbacks);
    expect(score).toBeCloseTo(50, 0);
  });

  it("returns 0 for empty feedback array", () => {
    expect(calculateScore([])).toBe(0);
  });

  it("ignores revoked feedback", () => {
    const feedbacks = [
      { value: 127, isRevoked: false },
      { value: -128, isRevoked: true },
    ];
    // only non-revoked: avg = 127 → 100
    expect(calculateScore(feedbacks)).toBe(100);
  });

  it("averages multiple feedback values correctly", () => {
    // values: 127, 63 → avg = 95 → ((95 + 128) / 255) * 100 ≈ 87.45
    const feedbacks = [{ value: 127 }, { value: 63 }];
    const score = calculateScore(feedbacks);
    expect(score).toBeCloseTo(87.45, 0);
  });
});
