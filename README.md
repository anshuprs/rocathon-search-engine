# RoCathon Hybrid Creator Search Engine

A hybrid search engine that ranks TikTok Shop creators by combining **semantic similarity** (vector search) with **commerce performance** (projected score + GMV constraints). Built with TypeScript, PostgreSQL + pgvector, and local embeddings via `all-MiniLM-L6-v2`.

## Prerequisites

- **Node.js** >= 18
- **Docker** & **Docker Compose**
- No external API keys required — embeddings run locally

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment


Create a `.env` file in the project root with this content:
````
DATABASE_URL=postgresql://rocathon:rocathon@localhost:5433/rocathon
````

See [Environment Variables](#environment-variables) below for all available options.

### 3. Start the database

```bash
docker compose up -d
```

This spins up PostgreSQL 16 with the pgvector extension pre-installed.

### 4. Verify database connectivity

```bash
npm run healthcheck
```

### 5. Add your data

Place your `creators.json` file in the project root.

### 6. Ingest creators

```bash
npm run ingest
```

This will:
- Create the `creators` table with a `vector(384)` column (if not exists)
- Download the `all-MiniLM-L6-v2` model on first run (cached locally afterwards)
- Generate embeddings for each creator's bio + content tags
- Insert all creators into the database

### 7. Run the search

```bash
npm run search
```

Results are saved to `output.json` as a `RankedCreator[]` array.

### Command order summary

```
docker compose up -d  →  npm run healthcheck  →  npm run ingest  →  npm run search
```

## API Usage

### Script (Recommended for judges)

```bash
npm run search
```

Runs the `brand_smart_home` profile and writes ranked results to `output.json`.

### HTTP API

```bash
npm run api                    # starts server on port 3000
curl -X POST http://localhost:3000/search \
  -H "Content-Type: application/json" \
  -d '{"query":"Affordable home decor for small apartments","brandProfile":{"name":"brand_smart_home","description":"Smart home products, home automation, cleaning and organization tools","targetAudience":"homeowners, parents, people who love clean organized homes"}}'
```

Also testable via Postman: `POST http://localhost:3000/search` with the same JSON body.

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string (e.g. `postgresql://user:pass@host:5432/db`) |
| `NODE_ENV` | No | `development` | Set to `production` for file-based logging (`logs/app.log`) instead of console |

## Embedding Strategy

Uses `@xenova/transformers` with the **Xenova/all-MiniLM-L6-v2** model:
- 384-dimensional embeddings
- Runs entirely locally (no API calls, no API key)
- Model is downloaded and cached on first run (~23MB)
- Same model used for both creator indexing and query embedding

Each creator's embedding input is: `"{bio} | Tags: {tag1, tag2, ...}"`

## Scoring Formula

Each creator's final score is computed as:

```
final_score = (semantic_score x 0.45) + (projected_score_normalized x 0.55)
```

Where:
- **semantic_score** — Cosine similarity (0-1) between the query embedding and the creator's embedding
- **projected_score_normalized** — The creator's projected score mapped from [60, 100] to [0, 1]

### Why these weights?

- **55% projected score**: Commerce performance is the primary signal. A creator who converts sales is more valuable to a brand on TikTok Shop than one who merely matches thematically.
- **45% semantic similarity**: Relevance still matters — the creator's content must align with the brand. But semantic match alone doesn't guarantee commercial results.

### GMV Hard Constraint

Creators with zero or near-zero 30-day GMV (< $100) receive a multiplicative penalty (0.1x-0.5x) on their final score. This ensures that a creator with high semantic similarity but no commerce track record **never** outranks a creator with moderate relevance and proven sales performance.

## Project Structure

```
├── docker-compose.yml        # PostgreSQL + pgvector
├── creators.json             # Input data (you provide this)
├── output.json               # Search results (generated)
├── src/
│   ├── db/
│   │   ├── pool.ts           # Shared connection pool (singleton)
│   │   └── healthcheck.ts    # DB connectivity check
│   ├── utils/
│   │   ├── logger.ts         # Winston logger instance
│   │   ├── env.ts            # Environment variable validation
│   │   └── shutdown.ts       # Graceful SIGINT/SIGTERM handler
│   ├── tests/
│   │   ├── scoring.test.ts           # Scoring formula unit tests
│   │   ├── ranking.test.ts           # Ranking order unit tests
│   │   └── search.integration.test.ts # Live search integration tests
│   ├── types.ts              # Shared TypeScript interfaces
│   ├── embeddings.ts         # Local embedding pipeline (all-MiniLM-L6-v2)
│   ├── ingest.ts             # Data ingestion script
│   ├── searchCreators.ts     # Core hybrid search function
│   └── search.ts             # Search runner script
├── package.json
└── tsconfig.json
```

## Troubleshooting

### Database not running
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```
Make sure the Docker container is up: `docker compose up -d`. Then verify with `npm run healthcheck`.

### Embedding model download hangs or fails
On first run, `@xenova/transformers` downloads the model (~23MB) from Hugging Face. Ensure you have internet access. The model is cached in `~/.cache/huggingface/` — subsequent runs are offline-capable.

### "Missing required environment variables" error
Create a .env file manually with DATABASE_URL set correctly.

### creators.json not found
Place `creators.json` in the project root (same level as `package.json`).
