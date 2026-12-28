// The phone may be in any time zone; tests run in New York so Istanbul times are really tested.
process.env.TZ = "America/New_York";

/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.test.{ts,tsx}", "!src/test/**"],
  coverageThreshold: { global: { lines: 90 } },
  // On a cold cache (as on CI) the first screen test also pays for transforming React Native.
  testTimeout: 15000,
  // Does not reset functions the React Native preset already mocks (AppState, Linking): use the Once variants there.
  restoreMocks: true,
};
