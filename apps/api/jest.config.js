/**
 * Unit test config. Specs are colocated under src/ (standard Nest layout).
 * Integration tests live in test/ and run via test/jest-e2e.json.
 */
module.exports = {
  testEnvironment: "node",
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: ".",
  testMatch: ["<rootDir>/src/**/*.spec.ts"],
  transform: {
    "^.+\\.ts$": ["ts-jest", { tsconfig: "<rootDir>/tsconfig.json" }],
  },
  setupFiles: ["reflect-metadata"],
  clearMocks: true,
};
