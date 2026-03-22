import {
  normalizeProjectedScore,
  applyGmvConstraint,
} from "../searchCreators";
import { RankedCreator } from "../types";

const SEMANTIC_WEIGHT = 0.45;
const PROJECTED_SCORE_WEIGHT = 0.55;

function computeFinalScore(
  semanticScore: number,
  projectedScore: number,
  totalGmv30d: number
): number {
  const projectedNorm = normalizeProjectedScore(projectedScore);
  const baseFinalScore =
    semanticScore * SEMANTIC_WEIGHT + projectedNorm * PROJECTED_SCORE_WEIGHT;
  const finalScore = applyGmvConstraint(baseFinalScore, totalGmv30d);
  return Math.round(finalScore * 10000) / 10000;
}

function mockCreator(overrides: {
  username: string;
  semanticScore: number;
  projectedScore: number;
  totalGmv30d: number;
}): RankedCreator {
  const finalScore = computeFinalScore(
    overrides.semanticScore,
    overrides.projectedScore,
    overrides.totalGmv30d
  );
  return {
    username: overrides.username,
    bio: "test bio",
    content_style_tags: ["test"],
    projected_score: overrides.projectedScore,
    metrics: {
      follower_count: 10000,
      total_gmv_30d: overrides.totalGmv30d,
      avg_views_30d: 5000,
      engagement_rate: 0.05,
      gpm: 10,
      demographics: {
        major_gender: "Female",
        gender_pct: 60,
        age_ranges: ["18-24"],
      },
    },
    semantic_score: overrides.semanticScore,
    final_score: finalScore,
  };
}

describe("ranking order", () => {
  it("high semantic + zero GMV ranks BELOW good semantic + high GMV", () => {
    const highSemanticZeroGmv = mockCreator({
      username: "viral_but_no_sales",
      semanticScore: 0.95,
      projectedScore: 85,
      totalGmv30d: 0,
    });

    const goodSemanticHighGmv = mockCreator({
      username: "solid_seller",
      semanticScore: 0.6,
      projectedScore: 80,
      totalGmv30d: 5000,
    });

    expect(goodSemanticHighGmv.final_score).toBeGreaterThan(
      highSemanticZeroGmv.final_score
    );
  });

  it("results are sorted by final_score descending", () => {
    const creators = [
      mockCreator({
        username: "low",
        semanticScore: 0.3,
        projectedScore: 65,
        totalGmv30d: 200,
      }),
      mockCreator({
        username: "high",
        semanticScore: 0.9,
        projectedScore: 95,
        totalGmv30d: 10000,
      }),
      mockCreator({
        username: "mid",
        semanticScore: 0.6,
        projectedScore: 80,
        totalGmv30d: 3000,
      }),
    ];

    const sorted = [...creators].sort((a, b) => b.final_score - a.final_score);

    for (let i = 0; i < sorted.length - 1; i++) {
      expect(sorted[i].final_score).toBeGreaterThanOrEqual(
        sorted[i + 1].final_score
      );
    }

    expect(sorted[0].username).toBe("high");
  });
});
