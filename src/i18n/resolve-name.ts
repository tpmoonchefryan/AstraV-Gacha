import type { LocaleCode, LocalizedNameMap } from "./types";

export function supportedLocale(input: string | null | undefined): LocaleCode | undefined {
  const language = input?.trim().toLowerCase().split(/[-_]/, 1)[0];
  if (language === "zh" || language === "en" || language === "ja" || language === "ko") return language;
}

export function normalizeLocale(input: string | null | undefined): LocaleCode {
  return supportedLocale(input) ?? "zh";
}

export function preferredLocale(stored: string | null, browserLanguages: readonly string[]): LocaleCode {
  return supportedLocale(stored) ?? browserLanguages.map(supportedLocale).find(Boolean) ?? "zh";
}

export function resolveCharacterName(
  names: LocalizedNameMap,
  locale: LocaleCode,
): string {
  return names[locale]?.trim() || names.ja?.trim() || names.en?.trim() || names.native.trim();
}

export function toBcp47Tag(locale: LocaleCode): string {
  switch (locale) {
    case "zh":
      return "zh-CN";
    case "ja":
      return "ja";
    case "ko":
      return "ko";
    case "en":
      return "en";
  }
}
