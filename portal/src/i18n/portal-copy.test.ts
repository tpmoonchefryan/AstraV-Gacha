import { describe, expect, it } from "vitest";
import { PORTAL_COPY, PORTAL_LOCALES, resolveBrowserPortalLocale, resolvePortalLocale } from "./portal-copy";

describe("portal locale resolution", () => {
  it("maps supported languages accurately", () => {
    expect(resolvePortalLocale("zh-CN")).toBe("zh-CN");
    expect(resolvePortalLocale("zh-TW")).toBe("zh-CN");
    expect(resolvePortalLocale("en-US")).toBe("en");
    expect(resolvePortalLocale("ja-JP")).toBe("ja");
    expect(resolvePortalLocale("ko-KR")).toBe("ko");
    expect(resolvePortalLocale("fr-CA")).toBe("fr");
  });

  it("falls back to zh-CN when language is unsupported or missing", () => {
    expect(resolvePortalLocale(undefined)).toBe("zh-CN");
    expect(resolvePortalLocale("")).toBe("zh-CN");
    expect(resolvePortalLocale("de-DE")).toBe("zh-CN");
    expect(resolvePortalLocale("es-MX")).toBe("zh-CN");
  });

  it("picks the first supported browser language or defaults to zh-CN", () => {
    expect(resolveBrowserPortalLocale(["de-DE", "ja-JP", "en-US"])).toBe("ja");
    expect(resolveBrowserPortalLocale(["en-GB", "zh-CN"])).toBe("en");
    expect(resolveBrowserPortalLocale(["de-DE", "es-ES", "ru-RU"])).toBe("zh-CN");
    expect(resolveBrowserPortalLocale([])).toBe("zh-CN");
    expect(resolveBrowserPortalLocale(null)).toBe("zh-CN");
  });
});

describe("portal content totals", () => {
  it.each(PORTAL_LOCALES)("uses the content counts throughout the $code portal", ({ code }) => {
    const roleCount = (1234).toLocaleString(code);
    const outfitCount = (5678).toLocaleString(code);
    const copy = PORTAL_COPY[code](roleCount, outfitCount);
    for (const line of [
      copy.hero.subtitle, copy.hero.ctaRoster, copy.roster.lead,
      copy.proposals.lead, copy.proposals.duplicateRosterDesc,
    ]) {
      expect(line).toContain(roleCount);
    }
    expect(copy.hero.subtitle).toContain(outfitCount);
    expect(copy.gameplay.highlights.some(({ desc }) => desc.includes(outfitCount))).toBe(true);
  });
});
