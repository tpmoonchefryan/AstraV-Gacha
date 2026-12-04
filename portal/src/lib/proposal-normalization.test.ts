import { describe, expect, it } from "vitest";
import {
  extractCanonicalChannelKey,
  findDuplicateMatch,
  formatProposalIssueBody,
  formatProposalIssueTitle,
  normalizeNameKey,
  parseProposalIssue,
  validateProposalInput,
  type ProposalSummary,
  type RosterMatchCandidate,
} from "./proposal-normalization";

describe("proposal-normalization", () => {
  it("normalizes unicode width, case, whitespace, and punctuation", () => {
    expect(normalizeNameKey("Tsukino Mito")).toBe("tsukinomito");
    expect(normalizeNameKey("Ｔｓｕｋｉｎｏ・Ｍｉｔｏ！")).toBe("tsukinomito");
    expect(normalizeNameKey("月之美兔 (Tsukino)")).toBe("月之美兔tsukino");
    expect(normalizeNameKey("でびでび・でびる")).toBe("でびでびでびる");
  });

  it("extracts canonical channel keys across platforms and URL variants", () => {
    expect(extractCanonicalChannelKey("https://space.bilibili.com/123456/dynamic?from=search")).toBe("bili:123456");
    expect(extractCanonicalChannelKey("https://m.space.bilibili.com/123456/")).toBe("bili:123456");
    expect(extractCanonicalChannelKey("https://live.bilibili.com/998877?broadcast_type=0")).toBe("bili-live:998877");
    expect(extractCanonicalChannelKey("https://www.youtube.com/@TsukinoMito/streams")).toBe("yt:@tsukinomito");
    expect(extractCanonicalChannelKey("https://m.youtube.com/@tsukinomito")).toBe("yt:@tsukinomito");
    expect(extractCanonicalChannelKey("https://youtube.com/channel/UC_12345ABC/videos")).toBe("yt:ch:uc_12345abc");
    expect(extractCanonicalChannelKey("https://www.twitch.tv/kuzuha_vt/about")).toBe("twitch:kuzuha_vt");
    expect(extractCanonicalChannelKey("https://twitter.com/MitoTsukino?s=20")).toBe("x:mitotsukino");
    expect(extractCanonicalChannelKey("https://x.com/mitotsukino/status/123")).toBe("x:mitotsukino");
    expect(extractCanonicalChannelKey("javascript:alert(1)")).toBeNull();
  });

  it("validates required and optional fields strictly", () => {
    const bad = validateProposalInput({
      name: "  ",
      faction: "",
      platforms: [],
      channelUrl: "ftp://invalid.example",
      wikiUrl: "not-a-url",
      notes: "x".repeat(501),
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.name).toBe("invalid_name");
    expect(bad.errors.faction).toBe("invalid_faction");
    expect(bad.errors.platforms).toBe("missing_platforms");
    expect(bad.errors.channelUrl).toBe("invalid_channel_url");
    expect(bad.errors.wikiUrl).toBe("invalid_wiki_url");
    expect(bad.errors.notes).toBe("notes_too_long");

    const good = validateProposalInput({
      name: "Kanae Test",
      aliases: ["叶", "かなえ"],
      faction: "Independent",
      platforms: ["youtube", "bilibili"],
      channelUrl: "https://www.youtube.com/@KanaeTest",
      wikiUrl: "https://zh.moegirl.org.cn/KanaeTest",
      notes: "Frequent singing streams",
    });
    expect(good.ok).toBe(true);
    expect(good.normalized?.channelKey).toBe("yt:@kanaetest");
    expect(good.normalized?.wikiUrl).toBe("https://zh.moegirl.org.cn/KanaeTest");
  });

  it("blocks duplicates against existing roster and existing proposals (by name, alias, or channel)", () => {
    const roster: RosterMatchCandidate[] = [
      {
        id: "vt-0001",
        roleNum: 1,
        primaryWallet: "NIJISANJI",
        names: { native: "月ノ美兎", zh: "月之美兔", en: "Tsukino Mito", ja: "月ノ美兎" },
      },
    ];
    const proposals: ProposalSummary[] = [
      {
        issueNumber: 42,
        issueUrl: "https://github.com/tpmoonchefryan/AstraV-Gacha/issues/42",
        name: "Starlight Nova",
        aliases: ["星光诺娃"],
        faction: "Independent",
        platforms: ["bilibili", "youtube"],
        channelUrl: "https://space.bilibili.com/778899",
        channelKey: "bili:778899",
        nameKeys: ["starlightnova", "星光诺娃"],
        hasWiki: true,
        wikiUrl: "https://virtualyoutuber.fandom.com/wiki/Starlight_Nova",
        status: "pending",
        votes: 5,
        createdAt: "2026-12-01T00:00:00Z",
      },
    ];

    const rosterHit = findDuplicateMatch({ name: "Tsukino·Mito" }, roster, proposals);
    expect(rosterHit?.kind).toBe("roster");
    if (rosterHit?.kind === "roster") {
      expect(rosterHit.role.id).toBe("vt-0001");
    }

    const propChannelHit = findDuplicateMatch(
      { name: "Totally Different Name", channelUrl: "https://m.space.bilibili.com/778899/video" },
      roster,
      proposals,
    );
    expect(propChannelHit?.kind).toBe("proposal");
    if (propChannelHit?.kind === "proposal") {
      expect(propChannelHit.matchBy).toBe("channel");
      expect(propChannelHit.proposal.issueNumber).toBe(42);
    }

    const propAliasHit = findDuplicateMatch({ name: "星光诺娃" }, roster, proposals);
    expect(propAliasHit?.kind).toBe("proposal");
    if (propAliasHit?.kind === "proposal") {
      expect(propAliasHit.matchBy).toBe("name");
    }

    const clean = findDuplicateMatch(
      { name: "Brand New VTuber", channelUrl: "https://www.youtube.com/@BrandNewVtuber" },
      roster,
      proposals,
    );
    expect(clean).toBeNull();
  });

  it("round-trips GitHub issue body formatting and parsing", () => {
    const validated = validateProposalInput({
      name: "Luna Pixel",
      aliases: ["露娜"],
      faction: "Other Agency",
      platforms: ["youtube", "twitch"],
      channelUrl: "https://www.youtube.com/@LunaPixel",
      wikiUrl: "https://virtualyoutuber.fandom.com/wiki/Luna_Pixel",
      notes: "Pixel RPG enjoyer",
    });
    expect(validated.ok).toBe(true);
    const title = formatProposalIssueTitle(validated.normalized!.name, validated.normalized!.faction);
    const body = formatProposalIssueBody(validated.normalized!);

    const parsed = parseProposalIssue({
      number: 7,
      html_url: "https://github.com/tpmoonchefryan/AstraV-Gacha/issues/7",
      title,
      body,
      state: "open",
      created_at: "2026-12-05T00:00:00Z",
      labels: [{ name: "vtuber-proposal" }, { name: "status:accepted" }],
      reactions: { "+1": 12 },
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.name).toBe("Luna Pixel");
    expect(parsed?.aliases).toEqual(["露娜"]);
    expect(parsed?.faction).toBe("Other Agency");
    expect(parsed?.platforms).toEqual(["youtube", "twitch"]);
    expect(parsed?.channelKey).toBe("yt:@lunapixel");
    expect(parsed?.hasWiki).toBe(true);
    expect(parsed?.status).toBe("accepted");
    expect(parsed?.votes).toBe(12);
  });
});
