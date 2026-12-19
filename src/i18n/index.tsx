import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

import { en } from "./en";
import { tr } from "./tr";
import type { MessageKey } from "./tr";

export type Lang = "tr" | "en";
export type { MessageKey };
export type Translate = (key: MessageKey, vars?: Record<string, string>) => string;

const MESSAGES: Record<Lang, Record<MessageKey, string>> = { tr, en };

/** The app follows the phone's language: English for en-*, Turkish otherwise. */
export function langOf(locale: string): Lang {
  return locale.toLowerCase().startsWith("en") ? "en" : "tr";
}

interface LangValue {
  lang: Lang;
  t: Translate;
}

const LangContext = createContext<LangValue | null>(null);

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo<LangValue>(() => {
    const t: Translate = (key, vars = {}) =>
      MESSAGES[lang][key].replace(/\{(\w+)\}/g, (whole, name: string) => vars[name] ?? whole);
    return { lang, t };
  }, [lang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangValue {
  const value = useContext(LangContext);
  if (value === null) throw new Error("useLang needs a LangProvider above it");
  return value;
}

/** The translation of an API error code, or the generic message for codes the app does not know. */
export function errorKey(code: string): MessageKey {
  const key = `error.${code}`;
  return key in tr ? (key as MessageKey) : "error.generic";
}
