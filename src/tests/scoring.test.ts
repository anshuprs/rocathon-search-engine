import {
  normalizeProjectedScore,
  applyGmvConstraint,
} from "../searchCreators";

describe("normalizeProjectedScore", () => {
  it("returns 0 for the minimum score of 60", () => {
    expect(normalizeProjectedScore(60)).toBe(0);
  });

  it("returns 1 for the maximum score of 100", () => {
    expect(normalizeProjectedScore(100)).toBe(1);
  });

  it("returns 0.5 for a midpoint score of 80", () => {
    expect(normalizeProjectedScore(80)).toBe(0.5);
  });
});

describe("final score formula", () => {
  const SEMANTIC_WEIGHT = 0.45;
  const PROJECTED_SCORE_WEIGHT = 0.55;

  it("computes correct final score from semantic and projected scores", () => {
    const semanticScore = 0.8;
    const projectedNorm = normalizeProjectedScore(90); // 0.75

    const finalScore =
      semanticScore * SEMANTIC_WEIGHT + projectedNorm * PROJECTED_SCORE_WEIGHT;

    // 0.8 * 0.45 + 0.75 * 0.55 = 0.36 + 0.4125 = 0.7725
    expect(finalScore).toBeCloseTo(0.7725, 4);
  });

  it("returns only semantic component when projected is minimum", () => {
    const semanticScore = 1.0;
    const projectedNorm = normalizeProjectedScore(60); // 0

    const finalScore =
      semanticScore * SEMANTIC_WEIGHT + projectedNorm * PROJECTED_SCORE_WEIGHT;

    expect(finalScore).toBeCloseTo(0.45, 4);
  });
});

describe("GMV hard constraint", () => {
  it("a creator with 0 GMV never gets a final score above 0.30", () => {
    // Maximum possible base final score: semantic=1.0, projected=100 (norm=1.0)
    // base = 1.0 * 0.45 + 1.0 * 0.55 = 1.0
    const maxBaseFinalScore = 1.0;
    const result = applyGmvConstraint(maxBaseFinalScore, 0);

    // With 0 GMV: penalty = 0.1 + 0.4 * 0 = 0.1, so result = 1.0 * 0.1 = 0.1
    expect(result).toBeLessThanOrEqual(0.3);
    expect(result).toBeCloseTo(0.1, 4);
  });

  it("does not penalize creators above the GMV floor", () => {
    const baseFinalScore = 0.8;
    const result = applyGmvConstraint(baseFinalScore, 500);

    expect(result).toBe(0.8);
  });

  it("applies proportional penalty for near-zero GMV", () => {
    const baseFinalScore = 1.0;
    const result = applyGmvConstraint(baseFinalScore, 50);

    // gmvRatio = 50/100 = 0.5, penalty = 0.1 + 0.4 * 0.5 = 0.3
    expect(result).toBeCloseTo(0.3, 4);
  });
});
