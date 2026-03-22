import { Pool } from "pg";
import logger from "../utils/logger";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool.on("error", (err) => {
  logger.error(`Unexpected pool error: ${err.message}`);
});

export async function closePool(): Promise<void> {
  logger.info("Closing database connection pool...");
  await pool.end();
  logger.info("Database pool closed");
}

export default pool;
