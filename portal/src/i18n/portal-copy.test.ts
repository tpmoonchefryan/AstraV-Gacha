import { describe, expect, it } from "vitest";
import { resolveBrowserPortalLocale, resolvePortalLocale } from "./portal-copy";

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
