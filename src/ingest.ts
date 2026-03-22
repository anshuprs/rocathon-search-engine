// Reads creators.json, generates embeddings, and inserts into PostgreSQL.
import "dotenv/config";
import fs from "fs";
import path from "path";
import { validateEnv } from "./utils/env";
import logger from "./utils/logger";
import { registerShutdownHandlers } from "./utils/shutdown";
import pool, { closePool } from "./db/pool";
import { embed, EMBEDDING_DIMENSIONS } from "./embeddings";
import { Creator } from "./types";

registerShutdownHandlers();

function buildEmbeddingText(creator: Creator): string {
  const tags = creator.content_style_tags.join(", ");
  return `${creator.bio} | Tags: ${tags}`;
}

async function initSchema(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("CREATE EXTENSION IF NOT EXISTS vector");
    await client.query(`
      CREATE TABLE IF NOT EXISTS creators (
        id SERIAL PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        bio TEXT NOT NULL,
        content_style_tags TEXT[] NOT NULL,
        projected_score REAL NOT NULL,
        follower_count BIGINT NOT NULL,
        total_gmv_30d REAL NOT NULL,
        avg_views_30d REAL NOT NULL,
        engagement_rate REAL NOT NULL,
        gpm REAL NOT NULL,
        major_gender TEXT,
        gender_pct REAL,
        age_ranges TEXT[],
        embedding vector(${EMBEDDING_DIMENSIONS})
      )
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS creators_embedding_idx
      ON creators USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 10)
    `);
    logger.info("Schema initialized");
  } catch (err) {
    logger.error(`Schema init failed: ${(err as Error).message}`);
    throw err;
  } finally {
    client.release();
  }
}

async function insertCreator(
  creator: Creator,
  embedding: number[]
): Promise<void> {
  const { username, bio, content_style_tags, projected_score, metrics } =
    creator;
  const { demographics } = metrics;

  const client = await pool.connect();
  try {
    await client.query(
      `INSERT INTO creators
         (username, bio, content_style_tags, projected_score,
          follower_count, total_gmv_30d, avg_views_30d, engagement_rate, gpm,
          major_gender, gender_pct, age_ranges, embedding)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (username) DO UPDATE SET
         bio = EXCLUDED.bio,
         content_style_tags = EXCLUDED.content_style_tags,
         projected_score = EXCLUDED.projected_score,
         follower_count = EXCLUDED.follower_count,
         total_gmv_30d = EXCLUDED.total_gmv_30d,
         avg_views_30d = EXCLUDED.avg_views_30d,
         engagement_rate = EXCLUDED.engagement_rate,
         gpm = EXCLUDED.gpm,
         major_gender = EXCLUDED.major_gender,
         gender_pct = EXCLUDED.gender_pct,
         age_ranges = EXCLUDED.age_ranges,
         embedding = EXCLUDED.embedding`,
      [
        username,
        bio,
        content_style_tags,
        projected_score,
        metrics.follower_count,
        metrics.total_gmv_30d,
        metrics.avg_views_30d,
        metrics.engagement_rate,
        metrics.gpm,
        demographics.major_gender,
        demographics.gender_pct,
        demographics.age_ranges,
        `[${embedding.join(",")}]`,
      ]
    );
  } finally {
    client.release();
  }
}

async function main(): Promise<void> {
  validateEnv();

  const filePath = path.resolve(__dirname, "..", "creators.json");
  if (!fs.existsSync(filePath)) {
    logger.error("creators.json not found. Place it in the project root.");
    process.exit(1);
  }

  const creators: Creator[] = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  logger.info(`Loaded ${creators.length} creators from creators.json`);

  await initSchema();

  for (let i = 0; i < creators.length; i++) {
    const creator = creators[i];
    const text = buildEmbeddingText(creator);

    let embedding: number[];
    try {
      embedding = await embed(text);
    } catch (err) {
      logger.error(
        `Embedding failed for @${creator.username}: ${(err as Error).message}`
      );
      logger.warn(`Skipping creator @${creator.username}`);
      continue;
    }

    try {
      await insertCreator(creator, embedding);
    } catch (err) {
      logger.error(
        `DB insert failed for @${creator.username}: ${(err as Error).message}`
      );
      logger.warn(`Skipping creator @${creator.username}`);
      continue;
    }

    if ((i + 1) % 10 === 0 || i === creators.length - 1) {
      logger.info(`Ingested ${i + 1}/${creators.length}`);
    }
  }

  logger.info("Ingest complete");
  await closePool();
}

main().catch((err) => {
  logger.error(`Ingest failed: ${err.message}`);
  process.exit(1);
});
