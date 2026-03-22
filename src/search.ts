// Runs searchCreators with brand_smart_home profile and saves results to output.json.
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
  name: "brand_smart_home",
  description:
    "Smart home products, home automation, cleaning and organization tools",
  targetAudience:
    "homeowners, parents, people who love clean organized homes",
};

const SEARCH_QUERY = "Affordable home decor for small apartments";

async function main(): Promise<void> {
  validateEnv();

  logger.info(`Running search for brand: ${brandSmartHome.name}`);
  logger.info(`Query: "${SEARCH_QUERY}"`);

  const results = await searchCreators(SEARCH_QUERY, brandSmartHome);

  const outputPath = path.resolve(__dirname, "..", "output.json");
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), "utf-8");

  logger.info(`Saved ${results.length} ranked creators to output.json`);

  logger.info("Top 5 creators:");
  results.slice(0, 5).forEach((c, i) => {
    logger.info(
      `  ${i + 1}. @${c.username} — final: ${c.final_score}, semantic: ${c.semantic_score}, GMV: $${c.metrics.total_gmv_30d}`
    );
  });

  await closePool();
}

main().catch((err) => {
  logger.error(`Search failed: ${err.message}`);
  process.exit(1);
});
