import { formatCardAge } from "./card-age";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { preferredLocale } from "./resolve-name";
import {
  UI_DICTIONARIES,
  formatPackDisplay,
  normalizeLocale,
  resolveCharacterName,
  toBcp47Tag,
} from "./index";

describe("i18n dictionaries & no-invented-name fallback", () => {
  it("renders the saved month or symbolic stage without rounding to another age", () => {
    expect(formatCardAge(192, "zh")).toBe("16岁");
    expect(formatCardAge(197, "zh")).toBe("16岁5个月");
    expect(formatCardAge(11, "en")).toBe("11 mo");
    expect(formatCardAge(0, "ja")).toBe("0か月");
    expect(formatCardAge(113904, "ko")).toBe("9492세");
    expect(formatCardAge(0x80000007, "zh")).toBe("阶段 7");
  });

  it("keeps AstraV Gacha branding and complete keys across zh/en/ja/ko", () => {
    const locales = ["zh", "en", "ja", "ko"] as const;
    const baseKeys = Object.keys(UI_DICTIONARIES.zh).sort();
    for (const loc of locales) {
      expect(UI_DICTIONARIES[loc].appName).toBe("AstraV Gacha");
      expect(Object.keys(UI_DICTIONARIES[loc]).sort()).toEqual(baseKeys);
      expect(Object.keys(UI_DICTIONARIES[loc].nav)).toEqual([
        "draw",
        "shop",
        "collection",
        "achievements",
        "profile",
      ]);
      expect(Object.keys(UI_DICTIONARIES[loc].packLabels.stardustLangs)).toEqual([
        "ZH",
        "JA",
        "EN",
      ]);
    }
    expect(UI_DICTIONARIES.zh.streamerMode.description).toBe(
      "本游戏包含多数主播信息，若您在直播中游玩，建议开启主播模式",
    );
    expect(toBcp47Tag(normalizeLocale("zh-CN"))).toBe("zh-CN");
  });

  it("applies exact English SSR=Premier Pack, Oshi Pick and Stardust Scheme A labels", () => {
    const enFeatured = formatPackDisplay("featured", { type: "all" }, "en", 10);
    expect(enFeatured.tierPillLabel).toBe("Premier Pack");
    expect(enFeatured.countLabel).toBe("10 CARDS");

    const enOshi = formatPackDisplay(
      "rare",
      { type: "oshi", roleNum: 1 },
      "en",
      1,
      "Mito Tsukino",
    );
    expect(enOshi.eyebrow).toBe("Oshi Pick");
    expect(enOshi.title).toBe("Mito Tsukino");

    const zhStardust = formatPackDisplay(
      "base",
      { type: "stardustLang", lang: "JA" },
      "zh",
      1,
    );
    expect(zhStardust.eyebrow).toBe("繁星");
    expect(zhStardust.title).toBe("繁星 · JA");
  });

  it("uses a saved preference first and negotiates supported browser languages on first visit", () => {
    expect(preferredLocale("ko", ["en-US", "ja-JP"])).toBe("ko");
    expect(preferredLocale(null, ["fr-FR", "ja-JP", "en-US"])).toBe("ja");
    expect(preferredLocale(null, ["EN-gb"])).toBe("en");
    expect(preferredLocale("", ["zh-Hant-HK"])).toBe("zh");
    expect(preferredLocale("broken", ["ko-KR"])).toBe("ko");
    expect(preferredLocale(null, ["fr-FR", "de"])).toBe("zh");
  });

  it("resolves names via requested -> ja -> en -> native across the catalog", () => {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), "public/content/index.json"),
      "utf8",
    );
    const catalog = JSON.parse(raw) as {
      roleCount: number;
      roles: Array<{
        id: string;
        names: {
          native: string;
          zh?: string;
          en?: string;
          ja?: string;
          ko?: string;
        };
      }>;
    };
    expect(catalog.roleCount).toBeGreaterThan(0);
    expect(catalog.roles).toHaveLength(catalog.roleCount);

    for (const entry of catalog.roles) {
      for (const locale of ["zh", "en", "ja", "ko"] as const) {
        const expected =
          entry.names[locale] ||
          entry.names.ja ||
          entry.names.en ||
          entry.names.native;
        expect(resolveCharacterName(entry.names, locale)).toBe(expected);
      }
    }

    // Explicit synthetic fallback test
    expect(
      resolveCharacterName(
        { native: "本土名", ko: " ", en: "English", ja: "日本語名" },
        "ko",
      ),
    ).toBe("日本語名");
    expect(resolveCharacterName({ native: "原名", en: " English ", ja: " " }, "zh")).toBe("English");
    expect(resolveCharacterName({ native: "原名", ko: "한국 이름", en: "English", ja: "日本語名" }, "ko")).toBe("한국 이름");
    expect(resolveCharacterName({ native: "本土名" }, "ko")).toBe("本土名");
  });
});
