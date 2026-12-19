import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { en } from "./en";
import { errorKey, LangProvider, langOf, useLang } from "./index";
import { tr } from "./tr";

test("language follows the phone: English only for en-*", () => {
  expect(langOf("en-US")).toBe("en");
  expect(langOf("tr-TR")).toBe("tr");
  expect(langOf("ar")).toBe("tr");
});

test("English has exactly the Turkish keys", () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(tr).sort());
});

function Probe() {
  const { t } = useLang();
  return <Text>{t("book.cancelled", { count: "2" })}</Text>;
}

test("t fills placeholders", async () => {
  await render(
    <LangProvider lang="tr">
      <Probe />
    </LangProvider>,
  );
  expect(screen.getByText("İptal edilenler (2)")).toBeOnTheScreen();
});

test("useLang outside a provider fails loudly", async () => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  await expect(render(<Probe />)).rejects.toThrow("LangProvider");
});

test("errorKey maps known codes and falls back for unknown ones", () => {
  expect(errorKey("network")).toBe("error.network");
  expect(errorKey("something_new")).toBe("error.generic");
});
