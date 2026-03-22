import "dotenv/config";
import { searchCreators } from "../searchCreators";
import { closePool } from "../db/pool";
import { BrandProfile, RankedCreator } from "../types";

const brandSmartHome: BrandProfile = {
  name: "brand_smart_home",
  description:
    "Smart home products, home automation, cleaning and organization tools",
  targetAudience:
    "homeowners, parents, people who love clean organized homes",
};

let results: RankedCreator[];

beforeAll(async () => {
  results = await searchCreators("cleaning home products", brandSmartHome);
}, 60000); // 60s timeout for model loading on first run

afterAll(async () => {
  await closePool();
});

describe("searchCreators integration", () => {
  it("returns an array", () => {
    expect(Array.isArray(results)).toBe(true);
  });

  it("each result has required fields", () => {
    for (const r of results) {
      expect(r).toHaveProperty("username");
      expect(r).toHaveProperty("final_score");
      expect(r).toHaveProperty("semantic_score");
      expect(r).toHaveProperty("projected_score");
      expect(typeof r.username).toBe("string");
      expect(typeof r.final_score).toBe("number");
      expect(typeof r.semantic_score).toBe("number");
      expect(typeof r.projected_score).toBe("number");
    }
  });

  it("results are in descending order of final_score", () => {
    for (let i = 0; i < results.length - 1; i++) {
      expect(results[i].final_score).toBeGreaterThanOrEqual(
        results[i + 1].final_score
      );
    }
  });

  it("no zero GMV creator appears in top 3", () => {
    const top3 = results.slice(0, 3);
    for (const r of top3) {
      expect(r.metrics.total_gmv_30d).toBeGreaterThan(0);
    }
  });
});
