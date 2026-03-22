// Hybrid search: combines semantic similarity with commerce performance.
import logger from "./utils/logger";
import pool from "./db/pool";
import { embed } from "./embeddings";
import { BrandProfile, RankedCreator, CreatorMetrics } from "./types";

const TOP_K = 50;
const SEMANTIC_WEIGHT = 0.45;
const PROJECTED_SCORE_WEIGHT = 0.55;
const GMV_FLOOR = 100; // $100 minimum 30-day GMV

// Normalize projected_score from [60, 100] to [0, 1].
export function normalizeProjectedScore(score: number): number {
  return Math.max(0, Math.min(1, (score - 60) / 40));
}

// Penalize creators with GMV below floor (0 GMV → 0.1x, near-floor → ~0.5x).
export function applyGmvConstraint(
  baseFinalScore: number,
  totalGmv30d: number
): number {
  if (totalGmv30d < GMV_FLOOR) {
    const gmvRatio = totalGmv30d / GMV_FLOOR;
    const penalty = 0.1 + 0.4 * gmvRatio;
    return baseFinalScore * penalty;
  }
  return baseFinalScore;
}

export async function searchCreators(
  query: string,
  brandProfile: BrandProfile
): Promise<RankedCreator[]> {
  // Embed query enriched with brand context
  const enrichedQuery =
    query +
    " " +
    brandProfile.description +
    " " +
    (brandProfile.targetAudience ?? "");

  logger.info(`Embedding query: "${enrichedQuery.slice(0, 80)}..."`);

  let queryEmbedding: number[];
  try {
    queryEmbedding = await embed(enrichedQuery);
  } catch (err) {
    logger.error(`Query embedding failed: ${(err as Error).message}`);
    throw err;
  }

  // Vector search: top 50 by cosine similarity
  const vectorStr = `[${queryEmbedding.join(",")}]`;

  let rows: any[];
  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT
         username, bio, content_style_tags, projected_score,
         follower_count, total_gmv_30d, avg_views_30d, engagement_rate, gpm,
         major_gender, gender_pct, age_ranges,
         1 - (embedding <=> $1::vector) AS semantic_score
       FROM creators
       ORDER BY embedding <=> $1::vector
       LIMIT $2`,
      [vectorStr, TOP_K]
    );
    rows = result.rows;
  } catch (err) {
    logger.error(`Vector search query failed: ${(err as Error).message}`);
    throw err;
  } finally {
    client.release();
  }

  logger.info(`Retrieved ${rows.length} candidates from vector search`);

  // Compute final_score with hybrid scoring + GMV constraint
  const ranked: RankedCreator[] = rows.map((row: any) => {
    const semanticScore: number = parseFloat(row.semantic_score);
    const projectedNorm = normalizeProjectedScore(row.projected_score);

    const baseFinalScore =
      semanticScore * SEMANTIC_WEIGHT + projectedNorm * PROJECTED_SCORE_WEIGHT;

    const finalScore = applyGmvConstraint(baseFinalScore, row.total_gmv_30d);

    const metrics: CreatorMetrics = {
      follower_count: Number(row.follower_count),
      total_gmv_30d: row.total_gmv_30d,
      avg_views_30d: row.avg_views_30d,
      engagement_rate: row.engagement_rate,
      gpm: row.gpm,
      demographics: {
        major_gender: row.major_gender,
        gender_pct: row.gender_pct,
        age_ranges: row.age_ranges ?? [],
      },
    };

    return {
      username: row.username,
      bio: row.bio,
      content_style_tags: row.content_style_tags,
      projected_score: row.projected_score,
      metrics,
      semantic_score: Math.round(semanticScore * 10000) / 10000,
      final_score: Math.round(finalScore * 10000) / 10000,
    };
  });

  ranked.sort((a, b) => b.final_score - a.final_score);

  return ranked;
}
