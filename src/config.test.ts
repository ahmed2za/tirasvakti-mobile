import { apiUrl } from "./config";

test("uses the address the build was given", () => {
  expect(apiUrl("https://tirasvakti.example", false)).toBe("https://tirasvakti.example");
  expect(apiUrl("https://tirasvakti.example", true)).toBe("https://tirasvakti.example");
});

test("development falls back to the emulator's view of this computer", () => {
  expect(apiUrl(undefined, true)).toBe("http://10.0.2.2:8000");
});

test("a release build without an address stops instead of calling a development server", () => {
  expect(() => apiUrl(undefined, false)).toThrow(
    "EXPO_PUBLIC_API_URL must be set for a release build",
  );
  expect(() => apiUrl("", false)).toThrow("EXPO_PUBLIC_API_URL must be set for a release build");
});
