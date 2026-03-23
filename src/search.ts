import "dotenv/config";
import fs from "fs";
import path from "path";
import { validateEnv } from "./utils/env";
import logger from "./utils/logger";
import { registerShutdownHandlers } from "./utils/shutdown";
import { closePool } from "./db/pool";
import { searchCreators } from "./searchCreators";
import { BrandProfile } from "./types";

registerShutdownHandlers();

const brandSmartHome: BrandProfile = {
  id: "brand_smart_home",
  industries: ["Home", "Tools & Hardware", "Computer & Office Equipment", "Phones & Electronics"],
  target_audience: {
    gender: "FEMALE",
    age_ranges: ["25-34", "35-44"],
  },
  gmv: 50000,
};

const SEARCH_QUERY = "Affordable home decor for small apartments";

async function main(): Promise<void> {
  validateEnv();

  logger.info(`Running search for brand: ${brandSmartHome.id}`);
  logger.info(`Query: "${SEARCH_QUERY}"`);

  const results = await searchCreators(SEARCH_QUERY, brandSmartHome);

  const outputPath = path.resolve(__dirname, "..", "output.json");
  fs.writeFileSync(outputPath, JSON.stringify(results.slice(0, 10), null, 2), "utf-8");

  logger.info(`Saved ${results.slice(0, 10).length} ranked creators to output.json`);

  logger.info("Top 5 creators:");
  results.slice(0, 5).forEach((c, i) => {
    logger.info(
      `  ${i + 1}. @${c.username} — final: ${c.scores.final_score}, semantic: ${c.scores.semantic_score}, GMV: $${c.metrics.total_gmv_30d}`
    );
  });

  await closePool();
}

main().catch((err) => {
  logger.error(`Search failed: ${err.message}`);
  process.exit(1);
});