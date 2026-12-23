import * as SecureStore from "expo-secure-store";

import { barbers, booking, services } from "../test/data";
import { clearSnapshot, loadSnapshot, saveSnapshot } from "./snapshot";

const today = {
  day: "2026-12-18",
  savedAt: "2026-12-17T22:30:00.000Z",
  barbers,
  services,
  bookings: [booking()],
};

beforeEach(async () => {
  await clearSnapshot();
});

test("keeps today's book and gives it back", async () => {
  await saveSnapshot(today);
  expect(await loadSnapshot()).toEqual(today);
});

test("nothing saved, or cleared, gives null", async () => {
  expect(await loadSnapshot()).toBeNull();
  await saveSnapshot(today);
  await clearSnapshot();
  expect(await loadSnapshot()).toBeNull();
});

test("a damaged copy or a store that cannot be read gives null", async () => {
  await SecureStore.setItemAsync("tv_today", "{not json");
  expect(await loadSnapshot()).toBeNull();
  jest.spyOn(SecureStore, "getItemAsync").mockRejectedValueOnce(new Error("keystore"));
  expect(await loadSnapshot()).toBeNull();
});
