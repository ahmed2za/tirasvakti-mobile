import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { LangProvider } from "../i18n";
import type { Lang } from "../i18n";

export function renderIn(ui: ReactElement, lang: Lang = "tr") {
  return render(<LangProvider lang={lang}>{ui}</LangProvider>);
}
