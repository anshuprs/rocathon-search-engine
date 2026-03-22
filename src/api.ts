// Express API server for the creator search engine.
import "dotenv/config";
import express from "express";
import { validateEnv } from "./utils/env";
import logger from "./utils/logger";
import { registerShutdownHandlers } from "./utils/shutdown";
import { searchCreators } from "./searchCreators";
import { BrandProfile } from "./types";

registerShutdownHandlers();
validateEnv();

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// POST /search — Body: { query: string, brandProfile: BrandProfile }
app.post("/search", async (req, res) => {
  const start = Date.now();
  const { query, brandProfile } = req.body as {
    query?: string;
    brandProfile?: BrandProfile;
  };

  if (!query) {
    res.status(400).json({ error: "query is required" });
    return;
  }

  if (!brandProfile) {
    res.status(400).json({ error: "brandProfile is required" });
    return;
  }

  try {
    const results = await searchCreators(query, brandProfile);
    const elapsed = Date.now() - start;

    logger.info(
      `POST /search — query: "${query}", brand: "${brandProfile.name}", results: ${results.length}, time: ${elapsed}ms`
    );

    res.json(results);
  } catch (err) {
    const elapsed = Date.now() - start;
    logger.error(
      `POST /search failed — query: "${query}", brand: "${brandProfile.name}", time: ${elapsed}ms, error: ${(err as Error).message}`
    );
    res.status(500).json({ error: (err as Error).message });
  }
});

app.listen(PORT, () => {
  logger.info(`API server listening on port ${PORT}`);
});
