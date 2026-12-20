import { clearToken, loadToken, saveToken } from "./session";

test("save then load gives the token back", async () => {
  await saveToken("tok");
  expect(await loadToken()).toBe("tok");
});

test("clear then load gives null", async () => {
  await saveToken("tok");
  await clearToken();
  expect(await loadToken()).toBeNull();
});
