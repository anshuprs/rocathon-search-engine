import type { Config } from "jest";

const config: Config = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.test.ts"],
  moduleNameMapper: {
    "^@xenova/transformers$": "<rootDir>/src/tests/__mocks__/transformers.ts",
  },
};

export default config;
