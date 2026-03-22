import logger from "./logger";

const REQUIRED_ENV_VARS = ["DATABASE_URL"];

export function validateEnv(): void {
  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    const msg = `Missing required environment variables: ${missing.join(", ")}. Check your .env file.`;
    logger.error(msg);
    throw new Error(msg);
  }
  logger.info("Environment variables validated");
}
