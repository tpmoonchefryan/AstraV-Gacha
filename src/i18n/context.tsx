import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { LocaleCode, UiDictionary } from "./types";
import { UI_DICTIONARIES } from "./dictionaries";
import { normalizeLocale, preferredLocale, toBcp47Tag } from "./resolve-name";

const STORAGE_KEY = "astrav-gacha.locale";

interface I18nContextValue {
  locale: LocaleCode;
  bcp47: string;
  setLocale: (next: string) => void;
  dict: UiDictionary;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLocale(): LocaleCode {
  if (typeof window === "undefined") return "zh";
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Browser language selection also works with storage disabled.
  }
  return preferredLocale(stored, [...(window.navigator.languages ?? []), window.navigator.language]);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(readInitialLocale);

  const setLocale = useCallback((next: string) => {
    setLocaleState(normalizeLocale(next));
  }, []);

  const bcp47 = useMemo(() => toBcp47Tag(locale), [locale]);

  useEffect(() => {
    document.documentElement.lang = bcp47;
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch { /* The selected language still applies for this visit. */ }
  }, [bcp47, locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      bcp47,
      setLocale,
      dict: UI_DICTIONARIES[locale],
    }),
    [locale, bcp47, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
