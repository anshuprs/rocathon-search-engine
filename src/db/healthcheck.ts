import "dotenv/config";
import { validateEnv } from "../utils/env";
import logger from "../utils/logger";
import pool, { closePool } from "./pool";

async function healthcheck(): Promise<void> {
  validateEnv();

  const client = await pool.connect();
  try {
    await client.query("SELECT 1");
    logger.info("Health check passed — database is reachable");
  } catch (err) {
    logger.error(`Health check failed: ${(err as Error).message}`);
    process.exit(1);
  } finally {
    client.release();
  }
}

healthcheck()
  .catch((err) => {
    logger.error(`Health check error: ${err.message}`);
    process.exit(1);
  })
  .finally(() => closePool());
