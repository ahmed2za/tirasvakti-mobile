// The phone may be in any time zone; tests run in New York so Istanbul times are really tested.
process.env.TZ = "America/New_York";

/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.test.{ts,tsx}", "!src/test/**"],
  coverageThreshold: { global: { lines: 90 } },
};
