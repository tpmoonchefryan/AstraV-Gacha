import type { FactionWalletId, LocaleCode } from "../../../src/lib/content-types";
import type { ProposalFactionOption, ProposalPlatformId, ProposalStatus } from "../lib/proposal-normalization";

export type PortalLocale = "en" | "zh-CN" | "ja" | "ko" | "fr";

export const PORTAL_LOCALES: readonly { code: PortalLocale; nativeName: string }[] = [
  { code: "en", nativeName: "English" },
  { code: "zh-CN", nativeName: "简体中文" },
  { code: "ja", nativeName: "日本語" },
  { code: "ko", nativeName: "한국어" },
  { code: "fr", nativeName: "Français" },
];

export function resolvePortalLocale(raw?: string | null): PortalLocale {
  if (!raw) return "zh-CN";
  const lower = raw.trim().toLowerCase();
  if (lower.startsWith("zh")) return "zh-CN";
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("ko")) return "ko";
  if (lower.startsWith("fr")) return "fr";
  return "zh-CN";
}

function matchSupportedPortalLocale(raw?: string | null): PortalLocale | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (lower.startsWith("zh")) return "zh-CN";
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("ko")) return "ko";
  if (lower.startsWith("fr")) return "fr";
  return null;
}

/**
 * Resolves the user's preferred browser language list against the 5 supported portal locales.
 * Falls back to Simplified Chinese ("zh-CN") when no browser language is in the supported list.
 */
export function resolveBrowserPortalLocale(
  languages?: readonly string[] | string | null,
): PortalLocale {
  const candidates =
    typeof languages === "string"
      ? [languages]
      : Array.isArray(languages)
        ? languages
        : [];
  for (const tag of candidates) {
    const matched = matchSupportedPortalLocale(tag);
    if (matched) return matched;
  }
  return "zh-CN";
}

/** Maps 5-language portal locale to the 4-language game content dictionary locale. */
export function toGameLocale(locale: PortalLocale): LocaleCode {
  if (locale === "zh-CN") return "zh";
  if (locale === "ja") return "ja";
  if (locale === "ko") return "ko";
  return "en";
}

export interface PortalCopy {
  docTitle: string;
  nav: {
    overview: string;
    gameplay: string;
    roster: string;
    proposals: string;
    playNow: string;
    reportBug: string;
    reportBugTooltip: string;
    themeLight: string;
    themeDark: string;
    languageLabel: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    llmBadgePrefix: string;
    llmBadgeSuffix: string;
    ctaPlay: string;
    ctaRoster: string;
    ctaPropose: string;
    ctaGithub: string;
    statRoles: string;
    statOutfits: string;
    statFactions: string;
    statOffline: string;
    statOfflineValue: string;
    paradeCaption: string;
    disclaimer: string;
  };
  gameplay: {
    eyebrow: string;
    heading: string;
    lead: string;
    steps: readonly { num: string; title: string; desc: string }[];
    modulesHeading: string;
    modulesLead: string;
    modules: readonly { id: string; tag: string; title: string; desc: string; imgKey: "draw" | "reveal" | "collection" | "shop" }[];
    highlights: readonly { title: string; desc: string }[];
  };
  roster: {
    eyebrow: string;
    heading: string;
    lead: string;
    orderNote: string;
    searchLabel: string;
    searchPlaceholder: string;
    allBranches: string;
    multiOutfitOnly: string;
    streamerModeLabel: string;
    streamerHiddenNote: string;
    outfitsUnit: string;
    showingCount: string;
    emptyResult: string;
    loadingShard: string;
    inspectHint: string;
    zoomTitle: string;
    poseLabel: string;
    poses: readonly { id: number; label: string }[];
    close: string;
    prevPage: string;
    nextPage: string;
    pageStatus: string;
    factions: Record<FactionWalletId, string>;
  };
  proposals: {
    eyebrow: string;
    heading: string;
    lead: string;
    proposeBtn: string;
    refreshBtn: string;
    filterAll: string;
    statuses: Record<ProposalStatus, string>;
    loading: string;
    empty: string;
    errorLoad: string;
    wikiProvided: string;
    channelLink: string;
    viewOnGithub: string;
    votesLabel: string;
    modalTitle: string;
    modalLead: string;
    fieldName: string;
    fieldNameHint: string;
    fieldAliases: string;
    fieldAliasesHint: string;
    fieldFaction: string;
    fieldPlatforms: string;
    fieldChannelUrl: string;
    fieldChannelUrlHint: string;
    fieldWikiUrl: string;
    fieldWikiBadge: string;
    fieldWikiHint: string;
    fieldNotes: string;
    fieldNotesHint: string;
    platforms: Record<ProposalPlatformId, string>;
    factions: Record<ProposalFactionOption, string>;
    submitBtn: string;
    submittingBtn: string;
    cancelBtn: string;
    turnstileLabel: string;
    turnstileRequired: string;
    duplicateRosterTitle: string;
    duplicateRosterDesc: string;
    duplicateRosterAction: string;
    duplicateProposalTitle: string;
    duplicateProposalDesc: string;
    duplicateProposalAction: string;
    successTitle: string;
    successDesc: string;
    successViewIssue: string;
    submitFallbackHint: string;
    openGithubIssue: string;
    errors: {
      invalid_name: string;
      invalid_faction: string;
      missing_platforms: string;
      invalid_channel_url: string;
      invalid_wiki_url: string;
      notes_too_long: string;
      rate_limited: string;
      turnstile_failed: string;
      server_unavailable: string;
    };
  };
  footer: {
    fanNotice: string;
    portalLink: string;
    gameLink: string;
    githubLink: string;
    reportBugLink: string;
    licenseLink: string;
    privacyLink: string;
  };
}

type PortalCopyFactory = (roleCount: string, outfitCount: string) => PortalCopy;

export const PORTAL_COPY: Record<PortalLocale, PortalCopyFactory> = {
  en: (roleCount, outfitCount) => ({
    docTitle: "AstraV Gacha — Official Portal & VTuber Pixel Roster",
    nav: {
      overview: "Overview",
      gameplay: "Gameplay",
      roster: "VTuber Roster",
      proposals: "Proposals",
      playNow: "Play Now",
      reportBug: "Report Issue",
      reportBugTooltip: "Report a bug or feedback on GitHub",
      themeLight: "Switch to light mode",
      themeDark: "Switch to dark mode",
      languageLabel: "Language",
    },
    hero: {
      eyebrow: "Non-Profit Open-Source VTuber Collectible",
      title: "AstraV Gacha",
      subtitle:
        `Tear tactile foil packs, collect live-rendered 48×48 pixel dioramas across ${roleCount} VTubers and ${outfitCount} outfits, trade faction points, and build your archive offline in any browser.`,
      llmBadgePrefix: "Developed entirely by LLMs under",
      llmBadgeSuffix: "",
      ctaPlay: "Play AstraV Gacha",
      ctaRoster: `Browse ${roleCount} VTubers`,
      ctaPropose: "Propose a VTuber",
      ctaGithub: "GitHub",
      statRoles: "VTubers",
      statOutfits: "Pixel Outfits",
      statFactions: "Faction Pools",
      statOffline: "Client-Side PWA",
      statOfflineValue: "100% Free",
      paradeCaption: "Live transparent pixel sprites rendered directly by the game engine",
      disclaimer:
        "Unofficial, non-profit fan project. No accounts, no paid draws, no telemetry. All VTuber names and trademarks belong to their respective rightsholders.",
    },
    gameplay: {
      eyebrow: "How It Plays",
      heading: "Core Gameplay Loop & Modules",
      lead: "Designed for quick mobile pack-opening sessions with zero paywalls—every card, sound effect, and save runs locally on your device.",
      steps: [
        {
          num: "01",
          title: "Free Timed & Market Packs",
          desc: "Claim timed Base packs every 5 minutes (up to 30 stacked) plus a 6-slot rotating free market refreshing every 15 minutes.",
        },
        {
          num: "02",
          title: "Tactile Foil Tear & SFX",
          desc: "Drag to rip packs open with 3D tilt, optional gyroscope parallax, rarity aura effects (N to UR), and synthesized Web Audio SFX.",
        },
        {
          num: "03",
          title: "Points, 2:1 Trade & Oshi Pick",
          desc: "Every draw credits faction points and XP. Trade 2:1 across factions, redeem Branch or Oshi Pick packs in bulk, and raise UR luck via levels.",
        },
        {
          num: "04",
          title: "Curate, Gift & Play Offline",
          desc: "Browse by VTuber or by Card, export high-res PNG share cards or compact Gift Codes, enable Streamer Mode, and cache shards offline.",
        },
      ],
      modulesHeading: "Inside the Game",
      modulesLead: "Real captures from AstraV Gacha across pack tearing, UR reveals, collection albums, and the faction shop.",
      modules: [
        {
          id: "draw",
          tag: "Draw Studio",
          title: "Interactive Foil Packs & 10× Multi-Pull",
          desc: "Switch packs, filter gender, and rip single or ten-pack stacks with smooth touch physics.",
          imgKey: "draw",
        },
        {
          id: "reveal",
          tag: "Live Diorama Card",
          title: "48×48 Pixel Art, 6-Stat Radar, Wishes & Talents",
          desc: "Each card renders a live pixel scene, outfit variant, age stage, radar chart, first-person wish, and rolled talents.",
          imgKey: "reveal",
        },
        {
          id: "collection",
          tag: "Archive & Sharing",
          title: "Paginated Role Albums & Gift Codes",
          desc: "Filter across 5 factions, 4 languages, multi-outfit roles, and favorites; export PNGs or share Gift Codes.",
          imgKey: "collection",
        },
        {
          id: "shop",
          tag: "Zero-Paywall Economy",
          title: "15-Minute Free Shelf & Faction Point Store",
          desc: "Redeem Faction, Branch, or Oshi Pick packs up to Special tier with bulk purchase and 2:1 cross-faction exchange.",
          imgKey: "shop",
        },
      ],
      highlights: [
        { title: "Four-Language Cards", desc: "UI and full card copy localized in Simplified Chinese, English, Japanese, and Korean." },
        { title: "Streamer Mode", desc: "One-click toggle in Profile hides designated entries during livestreams." },
        { title: "Local-First Privacy", desc: "IndexedDB & gzip export/import saves stay strictly on your device with zero tracking." },
        { title: "Dedicated Non-Humanoid Models", desc: `Bespoke 48×48 pixel models for non-humanoid VTubers alongside ${outfitCount} layered outfits.` },
      ],
    },
    roster: {
      eyebrow: "Transparent Pixel Gallery",
      heading: "Included VTuber Roster",
      lead: `Browse all ${roleCount} VTubers grouped by faction. Every transparent pixel sprite is rendered live by AstraV Gacha's pixel engine—click any outfit to inspect poses up close.`,
      orderNote: "Multiple outfits are arranged in chronological / release order starting with each VTuber's default outfit.",
      searchLabel: "Search VTubers",
      searchPlaceholder: "Search by name in EN / ZH / JA / KO...",
      allBranches: "All Branches",
      multiOutfitOnly: "Multi-outfit only",
      streamerModeLabel: "Streamer Mode",
      streamerHiddenNote: "Hidden in Streamer Mode",
      outfitsUnit: "outfits",
      showingCount: "Showing {shown} of {total} VTubers",
      emptyResult: "No VTubers match your current filter.",
      loadingShard: "Loading faction pixel data...",
      inspectHint: "Click sprite to zoom & switch pose",
      zoomTitle: "Pixel Sprite Inspector",
      poseLabel: "Pose",
      poses: [
        { id: 0, label: "Idle" },
        { id: 1, label: "Wave" },
        { id: 3, label: "Sing" },
        { id: 4, label: "Cheer" },
        { id: 6, label: "Focus" },
      ],
      close: "Close",
      prevPage: "Previous",
      nextPage: "Next",
      pageStatus: "Page {page} / {totalPages}",
      factions: {
        NIJISANJI: "NIJISANJI",
        hololive: "hololive",
        "VSPO!": "VSPO!",
        psplive: "psplive",
        繁星: "Stardust",
      },
    },
    proposals: {
      eyebrow: "Community Proposals",
      heading: "Propose a New VTuber",
      lead: `Submit a VTuber you would love to see added. Each submission creates a tracked GitHub Issue—duplicates against the ${roleCount} included VTubers or existing proposals are automatically blocked.`,
      proposeBtn: "Propose a VTuber",
      refreshBtn: "Refresh List",
      filterAll: "All",
      statuses: {
        pending: "Pending",
        accepted: "Accepted",
        implemented: "Implemented",
        declined: "Declined",
      },
      loading: "Loading existing proposals from GitHub...",
      empty: "No community proposals yet. Be the first to suggest a VTuber!",
      errorLoad: "Could not load live GitHub proposals right now. You can still view or open issues directly on GitHub.",
      wikiProvided: "Wiki linked",
      channelLink: "Channel",
      viewOnGithub: "View Issue",
      votesLabel: "votes",
      modalTitle: "Propose a VTuber",
      modalLead: "Submitted proposals are published as GitHub Issues in tpmoonchefryan/AstraV-Gacha. Please provide public links only.",
      fieldName: "VTuber Name",
      fieldNameHint: "Primary stage name (e.g., Hoshimachi Suisei / 轴伊Joi).",
      fieldAliases: "Other Names / Aliases (optional)",
      fieldAliasesHint: "Comma-separated names in other languages to help prevent duplicates.",
      fieldFaction: "Faction / Affiliation",
      fieldPlatforms: "Active Platforms",
      fieldChannelUrl: "Official Channel Page URL",
      fieldChannelUrlHint: "Direct link to Bilibili space, YouTube channel, Twitch, or X profile (used for duplicate detection).",
      fieldWikiUrl: "Wiki Page URL (optional)",
      fieldWikiBadge: "Higher adoption priority",
      fieldWikiHint: "Optional, but providing a Moegirl / Virtual YouTuber Wiki / Fandom link makes adoption and pixel modeling significantly faster.",
      fieldNotes: "Additional Notes (optional)",
      fieldNotesHint: "Signature outfit traits, mascot form, or key details (up to 500 chars; text only, no copyrighted images).",
      platforms: {
        bilibili: "Bilibili",
        youtube: "YouTube",
        twitch: "Twitch",
        x: "X (Twitter)",
        other: "Other",
      },
      factions: {
        NIJISANJI: "NIJISANJI / VirtuaReal",
        hololive: "hololive production",
        "VSPO!": "VSPO!",
        psplive: "psplive",
        Stardust: "Stardust",
        "Other Agency": "Other Agency",
        Independent: "Independent",
      },
      submitBtn: "Submit Proposal to GitHub",
      submittingBtn: "Submitting...",
      cancelBtn: "Cancel",
      turnstileLabel: "Bot verification",
      turnstileRequired: "Please complete the verification check before submitting.",
      duplicateRosterTitle: "Already included in AstraV Gacha",
      duplicateRosterDesc: `{name} is already part of the ${roleCount}-VTuber roster.`,
      duplicateRosterAction: "Jump to Roster Card",
      duplicateProposalTitle: "Already proposed (#{number})",
      duplicateProposalDesc: "{name} already has an active proposal. Duplicate submissions are disabled—upvote the existing GitHub Issue instead!",
      duplicateProposalAction: "View & Upvote Issue #{number}",
      successTitle: "Proposal created!",
      successDesc: "GitHub Issue #{number} has been opened and added to the community proposal list.",
      successViewIssue: "Open GitHub Issue",
      submitFallbackHint: "Server-side direct submission is not configured yet (missing GitHub token). You can submit with one click on GitHub instead:",
      openGithubIssue: "Open Pre-filled GitHub Issue",
      errors: {
        invalid_name: "Please enter a valid VTuber name (1–80 characters).",
        invalid_faction: "Please select a faction or affiliation.",
        missing_platforms: "Please select at least one active platform.",
        invalid_channel_url: "Please enter a valid https:// channel URL.",
        invalid_wiki_url: "Wiki URL must be a valid https:// link (or leave blank).",
        notes_too_long: "Notes must be 500 characters or fewer.",
        rate_limited: "Too many submissions from your network. Please try again later.",
        turnstile_failed: "Bot verification failed. Please retry the check.",
        server_unavailable: "Proposal service is temporarily unavailable. Please try again or open an issue on GitHub.",
      },
    },
    footer: {
      fanNotice: "AstraV Gacha is an unofficial, non-profit open-source fan project. Code: MIT · Original assets: CC BY-NC-SA 4.0.",
      portalLink: "TCRN Platform",
      gameLink: "Play Game",
      githubLink: "GitHub Repository",
      reportBugLink: "Report a Bug / Issue",
      licenseLink: "Licenses",
      privacyLink: "Privacy",
    },
  }),
  "zh-CN": (roleCount, outfitCount) => ({
    docTitle: "AstraV Gacha — 官方导览站与全收录 VTuber 像素图鉴",
    nav: {
      overview: "概览",
      gameplay: "玩法与模块",
      roster: "主播画廊",
      proposals: "新增提案",
      playNow: "立即游玩",
      reportBug: "报 Bug / 反馈",
      reportBugTooltip: "前往 GitHub 报告 Bug 或提交问题",
      themeLight: "切换到浅色主题",
      themeDark: "切换到深色主题",
      languageLabel: "切换语言",
    },
    hero: {
      eyebrow: "非营利开源 VTuber 像素抽卡收藏",
      title: "AstraV Gacha",
      subtitle:
        `撕开拟真锡箔卡包，实时渲染 ${roleCount} 位虚拟主播、${outfitCount} 套 48×48 像素小剧场造型，跨阵营兑换积分与单推包，在任意浏览器离线珍藏。`,
      llmBadgePrefix: "本项目完全由 LLM 开发，基于",
      llmBadgeSuffix: "框架",
      ctaPlay: "打开游戏开始抽卡",
      ctaRoster: `浏览 ${roleCount} 位主播像素画廊`,
      ctaPropose: "提案新增主播",
      ctaGithub: "GitHub 仓库",
      statRoles: "收录主播",
      statOutfits: "像素衣装",
      statFactions: "阵营卡池",
      statOffline: "纯前端 PWA",
      statOfflineValue: "完全免费",
      paradeCaption: "以下无背景透明像素形象均由游戏引擎在浏览器中实时绘制",
      disclaimer:
        "非官方、非营利同人开源作品。零账号、零内购、零追踪。全部角色名称、企划名称与商标权归各自合法权利人所有。",
    },
    gameplay: {
      eyebrow: "核心玩法",
      heading: "玩法循环与五大功能模块",
      lead: "专为移动端碎片体验打造、彻底零付费墙——抽卡运算、像素渲染、合成音效与压缩存档全部在你的设备本地完成。",
      steps: [
        {
          num: "01",
          title: "定时补给 + 15 分钟免费集市",
          desc: "每 5 分钟自动补充基础卡包（上限累计 30 包），另有每 15 分钟刷新的 6 格免费卡包货架涵盖各阵营与稀有品级。",
        },
        {
          num: "02",
          title: "拟真撕封、3D 倾角与实时音效",
          desc: "支持拖拽撕包、手机陀螺仪视差、N 至 UR 分级光效演出，以及纯 Web Audio 实时合成的撕封与高稀有度音效。",
        },
        {
          num: "03",
          title: "阵营积分、2∶1 互兑与单推定向",
          desc: "每抽均结算阵营积分与经验值，支持跨阵营 2∶1 互换积分、批量兑换阵营/分部/单推包，升级持续提升 SR/SSR/UR 幸运加成。",
        },
        {
          num: "04",
          title: "图鉴归档、星缄赠礼与离线畅玩",
          desc: "按主播或单卡分页浏览图鉴，一键导出高清 PNG 分享卡或紧凑礼码，支持主播模式与 PWA 全量离线缓存。",
        },
      ],
      modulesHeading: "实机界面与核心模块",
      modulesLead: "从抽卡工坊、UR 像素小剧场开包、图鉴归档到阵营商店的真实界面展示。",
      modules: [
        {
          id: "draw",
          tag: "抽卡工坊",
          title: "拟真锡箔卡包与单抽 / 十连",
          desc: "快速切换卡包库存与性别筛选，丝滑触控手势撕开单抽或十连卡堆。",
          imgKey: "draw",
        },
        {
          id: "reveal",
          tag: "实时像素卡面",
          title: "48×48 像素小剧场、六维雷达、愿望与天赋",
          desc: "每张卡实时绘制像素场景与衣装变体、年龄/出道阶段、六维能力图、第一人称愿望及随机天赋词条。",
          imgKey: "reveal",
        },
        {
          id: "collection",
          tag: "图鉴与分享",
          title: "角色归档分页与星缄礼码",
          desc: "支持五大阵营、四语检索、多衣装与收藏筛选，随时导出高清 PNG 分享图或礼码赠友。",
          imgKey: "collection",
        },
        {
          id: "shop",
          tag: "零付费经济循环",
          title: "15 分钟免费集市与阵营积分商店",
          desc: "支持批量兑换阵营、分部及最高典藏品级单推指定包，并提供任意两阵营 2∶1 积分互换。",
          imgKey: "shop",
        },
      ],
      highlights: [
        { title: "四语卡面本地化", desc: "游戏界面与全量卡面文案完整支持简中、英文、日文、韩文实时切换。" },
        { title: "一键主播模式", desc: "档案页开启主播模式后，自动隐藏指定主播条目，直播游玩更安心。" },
        { title: "纯本地隐私架构", desc: "IndexedDB 存档与 gzip 跨设备迁移全程留在本地浏览器，零后端上报。" },
        { title: "非人形专属像素建模", desc: `除 ${outfitCount} 套分层衣装外，为非人形虚拟主播打造独立专属 48×48 像素素体。` },
      ],
    },
    roster: {
      eyebrow: "无背景透明像素画廊",
      heading: "全收录主播像素清单",
      lead: `按五大阵营分类展示全部 ${roleCount} 位收录主播及其无背景透明像素形象；点击任意一套衣装即可放大鉴赏并切换动作姿态。`,
      orderNote: "拥有多件衣服的主播，衣装按时间 / 发布顺序自左向右依次排列（首套为初始造型）。",
      searchLabel: "检索主播",
      searchPlaceholder: "输入中 / 英 / 日 / 韩任意名称搜索...",
      allBranches: "全部分部",
      multiOutfitOnly: "仅看多衣装",
      streamerModeLabel: "主播模式",
      streamerHiddenNote: "主播模式下该主播不会出现",
      outfitsUnit: "套衣装",
      showingCount: "当前显示 {shown} / {total} 位主播",
      emptyResult: "没有匹配当前筛选条件的主播。",
      loadingShard: "正在加载该阵营像素数据...",
      inspectHint: "点击像素形象可放大并切换姿态",
      zoomTitle: "像素形象鉴赏",
      poseLabel: "动作姿态",
      poses: [
        { id: 0, label: "待机" },
        { id: 1, label: "挥手" },
        { id: 3, label: "歌唱" },
        { id: 4, label: "欢呼" },
        { id: 6, label: "专注" },
      ],
      close: "关闭",
      prevPage: "上一页",
      nextPage: "下一页",
      pageStatus: "第 {page} / {totalPages} 页",
      factions: {
        NIJISANJI: "NIJISANJI（彩虹社 / VirtuaReal）",
        hololive: "hololive production",
        "VSPO!": "VSPO!",
        psplive: "psplive",
        繁星: "繁星（Stardust）",
      },
    },
    proposals: {
      eyebrow: "社区新增提案",
      heading: "提案新增虚拟主播",
      lead: `欢迎提交希望加入游戏的主播！表单将自动转化为 GitHub Issue 公开追踪；系统会实时比对已收录 ${roleCount} 人与已有提案，禁止重复提交同一主播。`,
      proposeBtn: "发起新增主播提案",
      refreshBtn: "刷新列表",
      filterAll: "全部",
      statuses: {
        pending: "待审核",
        accepted: "已采纳",
        implemented: "已上线",
        declined: "暂不收录",
      },
      loading: "正在从 GitHub 加载已有提案...",
      empty: "当前还没有社区新增提案，欢迎发起第一条！",
      errorLoad: "暂时无法读取 GitHub 提案列表，你仍可直接前往 GitHub Issues 查看。",
      wikiProvided: "附 Wiki 资料",
      channelLink: "频道主页",
      viewOnGithub: "查看 Issue",
      votesLabel: "赞同",
      modalTitle: "提案新增主播",
      modalLead: "提交后将在 tpmoonchefryan/AstraV-Gacha 自动生成公开 GitHub Issue。请仅填写公开频道与资料链接。",
      fieldName: "主播名称",
      fieldNameHint: "填写最常用的称呼（如：轴伊Joi / 星街彗星）。",
      fieldAliases: "其他语言名 / 常用别名（选填）",
      fieldAliasesHint: "多个别名请用逗号分隔，有助于准确去重与多语收录。",
      fieldFaction: "所属阵营 / 社团",
      fieldPlatforms: "活跃平台",
      fieldChannelUrl: "个人频道主页链接",
      fieldChannelUrlHint: "请填写 B 站空间、YouTube 频道、Twitch 或 X 主页链接（系统将提取频道唯一 ID 用于防重复提交）。",
      fieldWikiUrl: "Wiki 词条链接（选填）",
      fieldWikiBadge: "填写 Wiki 更容易被采用",
      fieldWikiHint: "选填，但提供萌娘百科 / Virtual YouTuber Wiki / Fandom 等词条页面会大幅提升采用优先级与像素制作速度。",
      fieldNotes: "补充说明（选填）",
      fieldNotesHint: "可描述标志性衣装、配饰或特色（限 500 字，仅限文字，请勿贴版权图）。",
      platforms: {
        bilibili: "哔哩哔哩 (Bilibili)",
        youtube: "YouTube",
        twitch: "Twitch",
        x: "X (Twitter)",
        other: "其他平台",
      },
      factions: {
        NIJISANJI: "NIJISANJI / VirtuaReal",
        hololive: "hololive production",
        "VSPO!": "VSPO!",
        psplive: "psplive",
        Stardust: "繁星（Stardust）",
        "Other Agency": "其他社团 / 企划",
        Independent: "个人势",
      },
      submitBtn: "提交提案并生成 GitHub Issue",
      submittingBtn: "正在提交...",
      cancelBtn: "取消",
      turnstileLabel: "人机验证",
      turnstileRequired: "请先完成人机验证后再提交。",
      duplicateRosterTitle: "该主播已经收录在 AstraV Gacha 中",
      duplicateRosterDesc: `「{name}」已在现有 ${roleCount} 位主播图鉴内，无需重复提案。`,
      duplicateRosterAction: "前往画廊查看她的像素形象",
      duplicateProposalTitle: "已有相同主播的提案（#{number}）",
      duplicateProposalDesc: "「{name}」已有人提交过提案，无法重复提交——欢迎前往对应 GitHub Issue 点 👍 支持加速排期！",
      duplicateProposalAction: "前往 Issue #{number} 点 👍 支持",
      successTitle: "提案提交成功！",
      successDesc: "已自动创建 GitHub Issue #{number} 并同步到页面提案列表。",
      successViewIssue: "查看新建的 GitHub Issue",
      submitFallbackHint: "当前站点尚未配置服务端直连提交密钥（GITHUB_TOKEN），你可以一键带着表单内容前往 GitHub 提交：",
      openGithubIssue: "前往 GitHub 预填提交",
      errors: {
        invalid_name: "请输入有效的主播名称（1–80 个字符）。",
        invalid_faction: "请选择所属阵营或社团。",
        missing_platforms: "请至少选择一个活跃平台。",
        invalid_channel_url: "请输入以 https:// 开头的有效频道主页链接。",
        invalid_wiki_url: "Wiki 链接须为有效的 https:// 网址（或留空）。",
        notes_too_long: "补充说明不能超过 500 字。",
        rate_limited: "提交过于频繁，请稍后再试。",
        turnstile_failed: "人机验证未通过，请重新验证后提交。",
        server_unavailable: "提案服务暂不可用，请稍后重试或直接前往 GitHub 提交。",
      },
    },
    footer: {
      fanNotice: "AstraV Gacha 为非官方、非营利开源粉丝同人作品。代码：MIT · 原创资产：CC BY-NC-SA 4.0。",
      portalLink: "TCRN Platform 官网",
      gameLink: "打开游戏",
      githubLink: "GitHub 仓库",
      reportBugLink: "前往 GitHub 报 Bug",
      licenseLink: "许可协议",
      privacyLink: "隐私说明",
    },
  }),
  ja: (roleCount, outfitCount) => ({
    docTitle: "AstraV Gacha — 公式ポータル・収録 VTuber ピクセル図鑑",
    nav: {
      overview: "概要",
      gameplay: "遊び方・機能",
      roster: "ライバー一覧",
      proposals: "追加提案",
      playNow: "今すぐ遊ぶ",
      reportBug: "不具合を報告",
      reportBugTooltip: "GitHub でバグ報告や質問を投稿",
      themeLight: "ライトモードに切替",
      themeDark: "ダークモードに切替",
      languageLabel: "言語",
    },
    hero: {
      eyebrow: "非営利・オープンソース VTuber ピクセルコレクション",
      title: "AstraV Gacha",
      subtitle:
        `フォイルパックを開封し、${roleCount} 名の VTuber と ${outfitCount} 着の 48×48 ピクセルジオラマをリアルタイム描画で収集。陣営ポイント交換やオフライン PWA 動作に対応。`,
      llmBadgePrefix: "本プロジェクトは完全に LLM によって開発されています：",
      llmBadgeSuffix: "フレームワーク採用",
      ctaPlay: "AstraV Gacha を遊ぶ",
      ctaRoster: `${roleCount} 名のピクセル一覧を見る`,
      ctaPropose: "ライバー追加を提案",
      ctaGithub: "GitHub",
      statRoles: "収録 VTuber",
      statOutfits: "ピクセル衣装",
      statFactions: "陣営プール",
      statOffline: "クライアント PWA",
      statOfflineValue: "完全無料",
      paradeCaption: "背景透過ピクセルスプライトはゲームエンジンによりブラウザ上でリアルタイム描画されています",
      disclaimer:
        "非公式・非営利のファン作品です。アカウント登録・課金・トラッキングなし。キャラクター名・商標等は各権利者に帰属します。",
    },
    gameplay: {
      eyebrow: "ゲームシステム",
      heading: "遊び方と主要モジュール",
      lead: "モバイルでの快適な開封体験を重視し、完全無料・ローカル完結で動作します。",
      steps: [
        { num: "01", title: "定時補給＆15 分無料マーケット", desc: "5 分ごとに基礎パックが自動補充（最大 30 パック）され、15 分ごとに 6 枠の無料パック市場が更新されます。" },
        { num: "02", title: "開封演出・3D チルト・合成 SE", desc: "スワイプ開封、ジャイロ視差、N〜UR レア演出、Web Audio によるリアルタイム効果音を搭載。" },
        { num: "03", title: "陣営ポイント・2:1 交換・推し指定", desc: "獲得ポイントで陣営・所属・推し指定パックをまとめ買い交換でき、異なる陣営間の 2:1 変換にも対応。" },
        { num: "04", title: "図鑑・ギフトコード・オフライン対応", desc: "ライバー別・カード別表示、高解像度 PNG 書き出し、ギフトコード共有、配信者モード、オフライン保存に対応。" },
      ],
      modulesHeading: "ゲーム内モジュール紹介",
      modulesLead: "ガチャ画面、UR ジオラマカード、図鑑、ショップの実際の画面です。",
      modules: [
        { id: "draw", tag: "ガチャスタジオ", title: "フォイルパック＆10 連開封", desc: "所持パック切替や性別フィルターに対応し、直感的なタッチ操作で 1 連・10 連を開封できます。", imgKey: "draw" },
        { id: "reveal", tag: "ライブジオラマカード", title: "48×48 ドット絵・6 能力・願い・才能", desc: "衣装バリエーション、年齢段階、レーダーチャート、願いごと、才能をリアルタイムに生成します。", imgKey: "reveal" },
        { id: "collection", tag: "図鑑＆共有", title: "ページ分割アルバム＆ギフトコード", desc: "5 陣営・4 言語検索・複数衣装・お気に入り絞り込み、PNG 出力とギフトコード贈呈に対応。", imgKey: "collection" },
        { id: "shop", tag: "無課金エコノミー", title: "15 分無料棚＆陣営ポイントショップ", desc: "スペシャル等級までの推し指定パック交換・まとめ買い・2:1 陣営間ポイント交換を備えています。", imgKey: "shop" },
      ],
      highlights: [
        { title: "4 言語カード対応", desc: "UI とカード本文を簡体字中国語・英語・日本語・韓国語で即座に切替可能。" },
        { title: "配信者モード", desc: "ワンクリックで配信者モード対象ライバーを非表示にできます。" },
        { title: "ローカル完結プライバシー", desc: "セーブデータは IndexedDB と gzip 移行コードのみ。外部送信は一切ありません。" },
        { title: "非人型専用ピクセルモデル", desc: `${outfitCount} 着の衣装に加え、非人型ライバー向けの専用 48×48 モデルを個別設計。` },
      ],
    },
    roster: {
      eyebrow: "透過ピクセルギャラリー",
      heading: "収録ライバー一覧",
      lead: `全 ${roleCount} 名の VTuber を陣営別に表示。背景なしの透過ピクセルスプライトをリアルタイム描画しており、クリックで拡大とポーズ切替ができます。`,
      orderNote: "複数衣装のあるライバーは、初期衣装から時系列・公開順に左から並んでいます。",
      searchLabel: "ライバー検索",
      searchPlaceholder: "日 / 英 / 中 / 韓の名前で検索...",
      allBranches: "すべての所属",
      multiOutfitOnly: "複数衣装のみ",
      streamerModeLabel: "配信者モード",
      streamerHiddenNote: "配信者モードでは表示されません",
      outfitsUnit: "着",
      showingCount: "{total} 名中 {shown} 名を表示",
      emptyResult: "条件に一致するライバーが見つかりませんでした。",
      loadingShard: "陣営ピクセルデータを読み込み中...",
      inspectHint: "クリックで拡大＆ポーズ切替",
      zoomTitle: "ピクセルスプライト詳細",
      poseLabel: "ポーズ",
      poses: [
        { id: 0, label: "待機" },
        { id: 1, label: "手を振る" },
        { id: 3, label: "歌唱" },
        { id: 4, label: "応援" },
        { id: 6, label: "集中" },
      ],
      close: "閉じる",
      prevPage: "前へ",
      nextPage: "次へ",
      pageStatus: "{page} / {totalPages} ページ",
      factions: {
        NIJISANJI: "にじさんじ（NIJISANJI / VirtuaReal）",
        hololive: "ホロライブプロダクション",
        "VSPO!": "ぶいすぽっ！（VSPO!）",
        psplive: "psplive",
        繁星: "Stardust（繁星）",
      },
    },
    proposals: {
      eyebrow: "コミュニティ提案",
      heading: "新規ライバー追加提案",
      lead: `収録してほしい VTuber をフォームから提案できます。送信すると GitHub Issue に自動変換され、収録済み ${roleCount} 名および既存提案との重複送信は自動で防止されます。`,
      proposeBtn: "ライバー追加を提案する",
      refreshBtn: "一覧を更新",
      filterAll: "すべて",
      statuses: {
        pending: "審査待ち",
        accepted: "採用予定",
        implemented: "実装済み",
        declined: "見送り",
      },
      loading: "GitHub から既存提案を読み込み中...",
      empty: "まだ提案はありません。最初の提案を送ってみましょう！",
      errorLoad: "現在 GitHub から提案一覧を取得できません。GitHub Issues から直接ご確認ください。",
      wikiProvided: "Wiki あり",
      channelLink: "チャンネル",
      viewOnGithub: "Issue を見る",
      votesLabel: "票",
      modalTitle: "新規ライバー追加提案",
      modalLead: "送信内容は tpmoonchefryan/AstraV-Gacha の公開 GitHub Issue として登録されます。公開リンクのみご記入ください。",
      fieldName: "ライバー名",
      fieldNameHint: "代表的な活動名を入力してください。",
      fieldAliases: "別名・多言語表記（任意）",
      fieldAliasesHint: "カンマ区切りで入力すると重複判定の精度が上がります。",
      fieldFaction: "陣営・所属",
      fieldPlatforms: "主な活動プラットフォーム",
      fieldChannelUrl: "公式チャンネル URL",
      fieldChannelUrlHint: "YouTube・Bilibili・Twitch・X などの公式ページ URL（重複チェックに使用）。",
      fieldWikiUrl: "Wiki ページ URL（任意）",
      fieldWikiBadge: "Wiki があると採用されやすいです",
      fieldWikiHint: "任意項目ですが、Wiki ページを記載いただくと衣装確認や制作がスムーズになり採用率が大きく上がります。",
      fieldNotes: "補足メモ（任意）",
      fieldNotesHint: "特徴的な衣装やモチーフなど（500 文字以内・テキストのみ）。",
      platforms: {
        bilibili: "Bilibili",
        youtube: "YouTube",
        twitch: "Twitch",
        x: "X (Twitter)",
        other: "その他",
      },
      factions: {
        NIJISANJI: "NIJISANJI / VirtuaReal",
        hololive: "hololive production",
        "VSPO!": "VSPO!",
        psplive: "psplive",
        Stardust: "Stardust",
        "Other Agency": "その他の事務所・グループ",
        Independent: "個人勢",
      },
      submitBtn: "提案を送信（GitHub Issue 作成）",
      submittingBtn: "送信中...",
      cancelBtn: "キャンセル",
      turnstileLabel: "ボット対策認証",
      turnstileRequired: "送信前に認証チェックを完了してください。",
      duplicateRosterTitle: "すでに収録済みです",
      duplicateRosterDesc: `「{name}」はすでに ${roleCount} 名の収録リストに含まれています。`,
      duplicateRosterAction: "ギャラリーで見る",
      duplicateProposalTitle: "すでに提案済みです（#{number}）",
      duplicateProposalDesc: "「{name}」の提案はすでに存在するため重複送信できません。既存 Issue に 👍 リアクションで応援してください！",
      duplicateProposalAction: "Issue #{number} を見て 👍 で応援",
      successTitle: "提案を送信しました！",
      successDesc: "GitHub Issue #{number} が作成され、提案一覧に追加されました。",
      successViewIssue: "GitHub Issue を開く",
      submitFallbackHint: "現在サーバー経由の直接送信（GITHUB_TOKEN）が未設定です。入力済みの内容で GitHub Issue を開いて送信できます：",
      openGithubIssue: "GitHub で入力済み Issue を開く",
      errors: {
        invalid_name: "ライバー名を 1〜80 文字で入力してください。",
        invalid_faction: "陣営または所属を選択してください。",
        missing_platforms: "活動プラットフォームを 1 つ以上選択してください。",
        invalid_channel_url: "有効な https:// のチャンネル URL を入力してください。",
        invalid_wiki_url: "Wiki URL は有効な https:// 形式で入力してください（または空欄）。",
        notes_too_long: "補足メモは 500 文字以内で入力してください。",
        rate_limited: "短時間に送信が集中しています。しばらく経ってから再試行してください。",
        turnstile_failed: "認証チェックに失敗しました。もう一度お試しください。",
        server_unavailable: "提案 API が一時的に利用できません。時間をおくか GitHub から直接ご投稿ください。",
      },
    },
    footer: {
      fanNotice: "AstraV Gacha は非公式・非営利のオープンソースファン作品です。コード: MIT / オリジナル素材: CC BY-NC-SA 4.0。",
      portalLink: "TCRN Platform",
      gameLink: "ゲームを開く",
      githubLink: "GitHub リポジトリ",
      reportBugLink: "GitHub で不具合を報告",
      licenseLink: "ライセンス",
      privacyLink: "プライバシー",
    },
  }),
  ko: (roleCount, outfitCount) => ({
    docTitle: "AstraV Gacha — 공식 포털 및 VTuber 픽셀 도감",
    nav: {
      overview: "개요",
      gameplay: "플레이 & 기능",
      roster: "버튜버 갤러리",
      proposals: "추가 제안",
      playNow: "지금 플레이",
      reportBug: "버그 제보",
      reportBugTooltip: "GitHub에서 버그 또는 문의 제보하기",
      themeLight: "라이트 모드로 전환",
      themeDark: "다크 모드로 전환",
      languageLabel: "언어",
    },
    hero: {
      eyebrow: "비영리 오픈소스 VTuber 픽셀 가챠 컬렉션",
      title: "AstraV Gacha",
      subtitle:
        `호일 팩을 개봉하고 ${roleCount}명의 VTuber와 ${outfitCount}벌의 48×48 픽셀 디오라마를 실시간 렌더링으로 수집하세요. 진영 포인트 교환과 오프라인 PWA를 지원합니다.`,
      llmBadgePrefix: "이 프로젝트는 전 과정을 LLM이 개발했습니다:",
      llmBadgeSuffix: "프레임워크 기반",
      ctaPlay: "AstraV Gacha 플레이",
      ctaRoster: `${roleCount}명 픽셀 갤러리 보기`,
      ctaPropose: "신규 버튜버 제안",
      ctaGithub: "GitHub",
      statRoles: "수록 버튜버",
      statOutfits: "픽셀 의상",
      statFactions: "진영 풀",
      statOffline: "클라이언트 PWA",
      statOfflineValue: "100% 무료",
      paradeCaption: "배경이 없는 투명 픽셀 스프라이트는 게임 엔진이 브라우저에서 실시간으로 렌더링합니다",
      disclaimer:
        "비공식·비영리 팬 프로젝트입니다. 계정 가입, 유료 결제, 추적이 없습니다. 모든 캐릭터명과 상표권은 각 권리자에게 귀속됩니다.",
    },
    gameplay: {
      eyebrow: "핵심 플레이",
      heading: "게임 루프 및 주요 모듈",
      lead: "모바일 친화적인 개봉 경험과 완전 무료 구조를 갖추었으며 모든 연산과 세이브가 로컬 기기에서 동작합니다.",
      steps: [
        { num: "01", title: "정기 보급 + 15분 무료 마켓", desc: "5분마다 기본 팩이 자동 충전(최대 30팩)되며 15분마다 6칸의 무료 마켓이 새로고침됩니다." },
        { num: "02", title: "호일 개봉, 3D 틸트 & 합성 효과음", desc: "드래그 개봉, 자이로 시차, N~UR 희귀도 연출, Web Audio 실시간 합성 효과음을 제공합니다." },
        { num: "03", title: "진영 포인트, 2:1 교환 & 오시 지정", desc: "뽑기마다 포인트와 XP가 적립되며 2:1 진영 간 교환, 대량 구매, 오시 지정 팩 교환이 가능합니다." },
        { num: "04", title: "도감, 기프트 코드 & 오프라인 플레이", desc: "버튜버별/카드별 조회, 고해상도 PNG 공유, 기프트 코드 선물, 스트리머 모드, 오프라인 저장을 지원합니다." },
      ],
      modulesHeading: "게임 주요 화면",
      modulesLead: "뽑기 스튜디오, UR 카드 공개, 도감, 상점의 실제 플레이 화면입니다.",
      modules: [
        { id: "draw", tag: "뽑기 스튜디오", title: "호일 팩 & 10연속 뽑기", desc: "보유 팩 전환과 성별 필터를 지원하며 부드러운 터치로 1회 또는 10연속 개봉이 가능합니다.", imgKey: "draw" },
        { id: "reveal", tag: "실시간 디오라마 카드", title: "48×48 픽셀 아트, 6대 능력치, 소원 & 재능", desc: "의상 변형, 나이·데뷔 단계, 레이더 차트, 1인칭 소원 및 무작위 재능을 실시간 렌더링합니다.", imgKey: "reveal" },
        { id: "collection", tag: "도감 및 공유", title: "페이지 분할 앨범 & 기프트 코드", desc: "5개 진영, 4개 언어 검색, 다중 의상 및 즐겨찾기 필터와 PNG·기프트 코드 공유를 제공합니다.", imgKey: "collection" },
        { id: "shop", tag: "무과금 경제", title: "15분 무료 선반 & 진영 포인트 상점", desc: "스페셜 등급 오시 지정 팩 대량 교환 및 진영 간 2:1 포인트 교환을 지원합니다.", imgKey: "shop" },
      ],
      highlights: [
        { title: "4개 언어 카드 지원", desc: "UI와 모든 카드 문구가 중국어 간체·영어·일본어·한국어로 즉시 전환됩니다." },
        { title: "스트리머 모드", desc: "프로필에서 한 번에 켜고 끄며 방송 시 지정 항목을 숨길 수 있습니다." },
        { title: "로컬 우선 프라이버시", desc: "IndexedDB와 gzip 내보내기/가져오기는 전적으로 기기에만 저장됩니다." },
        { title: "비인간형 전용 픽셀 모델", desc: `${outfitCount}벌의 의상 외에 비인간형 버튜버를 위한 전용 48×48 픽셀 모델을 구현했습니다.` },
      ],
    },
    roster: {
      eyebrow: "투명 픽셀 갤러리",
      heading: "수록 버튜버 목록",
      lead: `전체 ${roleCount}명의 버튜버를 진영별로 확인하세요. 배경 없는 픽셀 스프라이트가 실시간 렌더링되며, 클릭하면 확대 및 포즈 전환이 가능합니다.`,
      orderNote: "여러 의상이 있는 버튜버는 기본 의상부터 시간·공개 순으로 왼쪽에서 오른쪽으로 정렬됩니다.",
      searchLabel: "버튜버 검색",
      searchPlaceholder: "한 / 영 / 중 / 일 이름으로 검색...",
      allBranches: "전체 소속",
      multiOutfitOnly: "다중 의상만",
      streamerModeLabel: "스트리머 모드",
      streamerHiddenNote: "스트리머 모드에서는 표시되지 않습니다",
      outfitsUnit: "벌",
      showingCount: "총 {total}명 중 {shown}명 표시",
      emptyResult: "현재 조건에 일치하는 버튜버가 없습니다.",
      loadingShard: "진영 픽셀 데이터 불러오는 중...",
      inspectHint: "스프라이트를 클릭해 확대 및 포즈 전환",
      zoomTitle: "픽셀 스프라이트 상세",
      poseLabel: "포즈",
      poses: [
        { id: 0, label: "대기" },
        { id: 1, label: "인사" },
        { id: 3, label: "노래" },
        { id: 4, label: "응원" },
        { id: 6, label: "집중" },
      ],
      close: "닫기",
      prevPage: "이전",
      nextPage: "다음",
      pageStatus: "{page} / {totalPages} 페이지",
      factions: {
        NIJISANJI: "니지산지 (NIJISANJI / VirtuaReal)",
        hololive: "홀로라이브 프로덕션",
        "VSPO!": "브이스포! (VSPO!)",
        psplive: "psplive",
        繁星: "Stardust (번성)",
      },
    },
    proposals: {
      eyebrow: "커뮤니티 제안",
      heading: "신규 버튜버 추가 제안",
      lead: `추가되었으면 하는 버튜버를 제안해 주세요. 제출된 폼은 GitHub Issue로 자동 생성되며, 기존 수록 ${roleCount}명 및 이미 제안된 버튜버는 중복 제출할 수 없습니다.`,
      proposeBtn: "신규 버튜버 제안하기",
      refreshBtn: "새로고침",
      filterAll: "전체",
      statuses: {
        pending: "검토 대기",
        accepted: "채택됨",
        implemented: "추가 완료",
        declined: "보류",
      },
      loading: "GitHub에서 기존 제안을 불러오는 중...",
      empty: "아직 등록된 제안이 없습니다. 첫 제안을 남겨 보세요!",
      errorLoad: "지금은 GitHub 제안 목록을 불러올 수 없습니다. GitHub Issues에서 직접 확인하실 수 있습니다.",
      wikiProvided: "위키 포함",
      channelLink: "채널",
      viewOnGithub: "Issue 보기",
      votesLabel: "추천",
      modalTitle: "신규 버튜버 제안",
      modalLead: "제출 내용은 tpmoonchefryan/AstraV-Gacha 공개 GitHub Issue로 등록됩니다. 공개 링크만 입력해 주세요.",
      fieldName: "버튜버 이름",
      fieldNameHint: "대표 활동명을 입력하세요.",
      fieldAliases: "다른 언어 이름 / 별칭 (선택)",
      fieldAliasesHint: "쉼표로 구분해 입력하면 중복 확인에 도움이 됩니다.",
      fieldFaction: "진영 / 소속",
      fieldPlatforms: "주요 활동 플랫폼",
      fieldChannelUrl: "공식 채널 페이지 URL",
      fieldChannelUrlHint: "YouTube, Bilibili, Twitch, X 등의 공식 채널 링크(중복 방지에 사용됩니다).",
      fieldWikiUrl: "위키 페이지 URL (선택)",
      fieldWikiBadge: "위키 링크가 있으면 채택 확률 UP",
      fieldWikiHint: "선택 항목이지만 나무위키·Fandom·Virtual YouTuber Wiki 등 위키 링크를 함께 적어 주시면 훨씬 빠르게 검토·채택됩니다.",
      fieldNotes: "추가 설명 (선택)",
      fieldNotesHint: "대표 의상이나 특징 메모(최대 500자, 텍스트만 입력).",
      platforms: {
        bilibili: "Bilibili",
        youtube: "YouTube",
        twitch: "Twitch",
        x: "X (Twitter)",
        other: "기타",
      },
      factions: {
        NIJISANJI: "NIJISANJI / VirtuaReal",
        hololive: "hololive production",
        "VSPO!": "VSPO!",
        psplive: "psplive",
        Stardust: "Stardust",
        "Other Agency": "기타 소속사/그룹",
        Independent: "개인세",
      },
      submitBtn: "제안 제출 (GitHub Issue 생성)",
      submittingBtn: "제출 중...",
      cancelBtn: "취소",
      turnstileLabel: "봇 방지 확인",
      turnstileRequired: "제출 전 봇 방지 확인을 완료해 주세요.",
      duplicateRosterTitle: "이미 AstraV Gacha에 수록되어 있습니다",
      duplicateRosterDesc: `'{name}'은(는) 이미 ${roleCount}명 수록 목록에 포함되어 있습니다.`,
      duplicateRosterAction: "갤러리에서 보기",
      duplicateProposalTitle: "이미 제안된 버튜버입니다 (#{number})",
      duplicateProposalDesc: "'{name}'에 대한 제안이 이미 존재해 중복 제출할 수 없습니다. 기존 Issue에 👍로 응원해 주세요!",
      duplicateProposalAction: "Issue #{number}에서 👍 추천하기",
      successTitle: "제안이 등록되었습니다!",
      successDesc: "GitHub Issue #{number}이(가) 생성되어 제안 목록에 반영되었습니다.",
      successViewIssue: "GitHub Issue 열기",
      submitFallbackHint: "현재 서버 직접 제출 키(GITHUB_TOKEN)가 설정되지 않았습니다. 입력한 내용으로 GitHub에서 바로 제출할 수 있습니다:",
      openGithubIssue: "미리 채워진 GitHub Issue 열기",
      errors: {
        invalid_name: "유효한 버튜버 이름(1~80자)을 입력해 주세요.",
        invalid_faction: "진영 또는 소속을 선택해 주세요.",
        missing_platforms: "활동 플랫폼을 하나 이상 선택해 주세요.",
        invalid_channel_url: "올바른 https:// 채널 URL을 입력해 주세요.",
        invalid_wiki_url: "위키 URL은 올바른 https:// 주소여야 합니다(또는 비워 두세요).",
        notes_too_long: "추가 설명은 500자 이하로 입력해 주세요.",
        rate_limited: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
        turnstile_failed: "봇 방지 확인에 실패했습니다. 다시 시도해 주세요.",
        server_unavailable: "제안 서비스를 일시적으로 사용할 수 없습니다. GitHub에서 직접 제보해 주세요.",
      },
    },
    footer: {
      fanNotice: "AstraV Gacha는 비공식·비영리 오픈소스 팬 프로젝트입니다. 코드: MIT · 창작 에셋: CC BY-NC-SA 4.0.",
      portalLink: "TCRN Platform",
      gameLink: "게임 열기",
      githubLink: "GitHub 저장소",
      reportBugLink: "GitHub에 버그 제보",
      licenseLink: "라이선스",
      privacyLink: "개인정보",
    },
  }),
  fr: (roleCount, outfitCount) => ({
    docTitle: "AstraV Gacha — Portail officiel & Galerie pixel des VTubers",
    nav: {
      overview: "Présentation",
      gameplay: "Gameplay",
      roster: "Galerie VTubers",
      proposals: "Propositions",
      playNow: "Jouer",
      reportBug: "Signaler un bug",
      reportBugTooltip: "Signaler un bug ou un problème sur GitHub",
      themeLight: "Passer au thème clair",
      themeDark: "Passer au thème sombre",
      languageLabel: "Langue",
    },
    hero: {
      eyebrow: "Collection VTuber pixel art open source et non lucrative",
      title: "AstraV Gacha",
      subtitle:
        `Déchirez des boosters métallisés, collectionnez ${roleCount} VTubers et ${outfitCount} tenues en dioramas pixel 48×48 rendus en temps réel, échangez vos points de faction et jouez hors ligne.`,
      llmBadgePrefix: "Développé entièrement par des LLM sous le cadre",
      llmBadgeSuffix: "",
      ctaPlay: "Jouer à AstraV Gacha",
      ctaRoster: `Explorer les ${roleCount} VTubers`,
      ctaPropose: "Proposer un VTuber",
      ctaGithub: "GitHub",
      statRoles: "VTubers",
      statOutfits: "Tenues pixel",
      statFactions: "Factions",
      statOffline: "PWA locale",
      statOfflineValue: "100 % gratuit",
      paradeCaption: "Sprites pixel transparents rendus en direct par le moteur du jeu",
      disclaimer:
        "Projet fan non officiel et à but non lucratif. Aucun compte, aucun paiement, aucune télémétrie. Tous les noms et marques appartiennent à leurs titulaires respectifs.",
    },
    gameplay: {
      eyebrow: "Système de jeu",
      heading: "Boucle de jeu et modules clés",
      lead: "Conçu pour le mobile sans aucune barrière payante : tirages, pixels, effets sonores et sauvegardes fonctionnent localement.",
      steps: [
        { num: "01", title: "Boosters minutés & Marché 15 min", desc: "Recevez des boosters gratuits toutes les 5 minutes (jusqu'à 30 cumulés) et un marché gratuit de 6 emplacements renouvelé toutes les 15 minutes." },
        { num: "02", title: "Ouverture tactile, 3D & Web Audio", desc: "Déchirez le booster au doigt avec inclinaison 3D, gyroscope optionnel, effets de rareté N à UR et sons synthétisés." },
        { num: "03", title: "Points, échange 2:1 & Oshi Pick", desc: "Cumulez des points de faction et de l'XP, échangez à 2 pour 1, achetez en lot des boosters Oshi Pick et augmentez vos chances UR." },
        { num: "04", title: "Collection, codes cadeaux & hors ligne", desc: "Parcourez par VTuber ou carte, exportez des PNG HD ou codes cadeaux, activez le mode Streamer et téléchargez le jeu hors ligne." },
      ],
      modulesHeading: "Aperçu des modules",
      modulesLead: "Captures réelles de l'atelier de tirage, des cartes UR, de la collection et de la boutique.",
      modules: [
        { id: "draw", tag: "Studio de tirage", title: "Boosters métallisés & tirages ×10", desc: "Changez de booster, filtrez par genre et ouvrez à l'unité ou par lots de 10.", imgKey: "draw" },
        { id: "reveal", tag: "Carte diorama temps réel", title: "Pixel art 48×48, radar 6 stats, souhaits & talents", desc: "Chaque carte génère un décor pixel, une tenue, l'âge, le radar, un souhait et des talents.", imgKey: "reveal" },
        { id: "collection", tag: "Archive & partage", title: "Albums paginés & codes cadeaux", desc: "Filtrez par 5 factions, 4 langues et favoris ; exportez en PNG ou partagez un code cadeau.", imgKey: "collection" },
        { id: "shop", tag: "Économie 100 % gratuite", title: "Rayon gratuit 15 min & boutique de points", desc: "Échangez des boosters de faction, branche ou Oshi Pick jusqu'au rang Spécial avec échange 2:1.", imgKey: "shop" },
      ],
      highlights: [
        { title: "Cartes en quatre langues", desc: "Interface et textes de cartes localisés en chinois simplifié, anglais, japonais et coréen." },
        { title: "Mode Streamer", desc: "Interrupteur instantané dans Profil pour masquer les entrées désignées en direct." },
        { title: "Confidentialité locale", desc: "Sauvegardes IndexedDB et import/export gzip stockés exclusivement sur votre appareil." },
        { title: "Modèles non humanoïdes dédiés", desc: `Sprites 48×48 sur mesure pour les VTubers non humanoïdes en plus des ${outfitCount} tenues.` },
      ],
    },
    roster: {
      eyebrow: "Galerie pixel transparente",
      heading: "Liste des VTubers inclus",
      lead: `Parcourez les ${roleCount} VTubers classés par faction. Chaque sprite transparent est rendu en direct par le moteur du jeu — cliquez pour zoomer et changer de pose.`,
      orderNote: "Lorsqu'un VTuber possède plusieurs tenues, elles sont présentées par ordre chronologique en commençant par sa tenue d'origine.",
      searchLabel: "Rechercher un VTuber",
      searchPlaceholder: "Rechercher par nom (EN / ZH / JA / KO)...",
      allBranches: "Toutes les branches",
      multiOutfitOnly: "Multi-tenues uniquement",
      streamerModeLabel: "Mode Streamer",
      streamerHiddenNote: "Masqué en mode Streamer",
      outfitsUnit: "tenues",
      showingCount: "{shown} sur {total} VTubers affichés",
      emptyResult: "Aucun VTuber ne correspond à ce filtre.",
      loadingShard: "Chargement des données pixel de la faction...",
      inspectHint: "Cliquer pour zoomer et changer de pose",
      zoomTitle: "Inspecteur de sprite pixel",
      poseLabel: "Pose",
      poses: [
        { id: 0, label: "Repos" },
        { id: 1, label: "Salut" },
        { id: 3, label: "Chant" },
        { id: 4, label: "Joie" },
        { id: 6, label: "Focus" },
      ],
      close: "Fermer",
      prevPage: "Précédent",
      nextPage: "Suivant",
      pageStatus: "Page {page} / {totalPages}",
      factions: {
        NIJISANJI: "NIJISANJI (NIJISANJI / VirtuaReal)",
        hololive: "hololive production",
        "VSPO!": "VSPO!",
        psplive: "psplive",
        繁星: "Stardust",
      },
    },
    proposals: {
      eyebrow: "Propositions communautaires",
      heading: "Proposer un nouveau VTuber",
      lead: `Soumettez le VTuber que vous souhaitez voir ajouté. Chaque proposition crée une Issue GitHub suivie ; les doublons avec les ${roleCount} VTubers inclus ou les propositions existantes sont automatiquement bloqués.`,
      proposeBtn: "Proposer un VTuber",
      refreshBtn: "Actualiser",
      filterAll: "Tout",
      statuses: {
        pending: "En attente",
        accepted: "Accepté",
        implemented: "Ajouté",
        declined: "Refusé",
      },
      loading: "Chargement des propositions depuis GitHub...",
      empty: "Aucune proposition pour le moment. Soyez le premier à en soumettre une !",
      errorLoad: "Impossible de charger les propositions GitHub actuellement. Vous pouvez consulter les Issues directement sur GitHub.",
      wikiProvided: "Wiki fourni",
      channelLink: "Chaîne",
      viewOnGithub: "Voir l'Issue",
      votesLabel: "votes",
      modalTitle: "Proposer un VTuber",
      modalLead: "Votre proposition sera publiée comme Issue GitHub publique sur tpmoonchefryan/AstraV-Gacha. Fournissez uniquement des liens publics.",
      fieldName: "Nom du VTuber",
      fieldNameHint: "Nom de scène principal.",
      fieldAliases: "Autres noms / alias (optionnel)",
      fieldAliasesHint: "Séparés par des virgules pour améliorer la détection de doublons.",
      fieldFaction: "Faction / Affiliation",
      fieldPlatforms: "Plateformes actives",
      fieldChannelUrl: "URL officielle de la chaîne",
      fieldChannelUrlHint: "Lien direct vers Bilibili, YouTube, Twitch ou X (utilisé pour bloquer les doublons).",
      fieldWikiUrl: "Page Wiki (optionnel)",
      fieldWikiBadge: "Adoption plus probable avec Wiki",
      fieldWikiHint: "Optionnel, mais fournir un lien Wiki (Moegirl / Virtual YouTuber Wiki / Fandom) facilite grandement l'adoption et la modélisation.",
      fieldNotes: "Remarques (optionnel)",
      fieldNotesHint: "Détails de tenue ou signes distinctifs (500 caractères max, texte uniquement).",
      platforms: {
        bilibili: "Bilibili",
        youtube: "YouTube",
        twitch: "Twitch",
        x: "X (Twitter)",
        other: "Autre",
      },
      factions: {
        NIJISANJI: "NIJISANJI / VirtuaReal",
        hololive: "hololive production",
        "VSPO!": "VSPO!",
        psplive: "psplive",
        Stardust: "Stardust",
        "Other Agency": "Autre agence",
        Independent: "Indépendant",
      },
      submitBtn: "Envoyer la proposition sur GitHub",
      submittingBtn: "Envoi en cours...",
      cancelBtn: "Annuler",
      turnstileLabel: "Vérification anti-bot",
      turnstileRequired: "Veuillez compléter la vérification avant d'envoyer.",
      duplicateRosterTitle: "Déjà inclus dans AstraV Gacha",
      duplicateRosterDesc: `{name} figure déjà parmi les ${roleCount} VTubers inclus.`,
      duplicateRosterAction: "Voir dans la galerie",
      duplicateProposalTitle: "Déjà proposé (#{number})",
      duplicateProposalDesc: "Une proposition existe déjà pour {name}. Les doublons sont bloqués — ajoutez un 👍 sur l'Issue existante !",
      duplicateProposalAction: "Voter 👍 sur l'Issue #{number}",
      successTitle: "Proposition créée !",
      successDesc: "L'Issue GitHub #{number} a été créée et ajoutée à la liste.",
      successViewIssue: "Ouvrir l'Issue GitHub",
      submitFallbackHint: "L'envoi direct côté serveur n'est pas encore configuré (clé GITHUB_TOKEN absente). Vous pouvez ouvrir une Issue pré-remplie sur GitHub :",
      openGithubIssue: "Ouvrir l'Issue GitHub pré-remplie",
      errors: {
        invalid_name: "Veuillez saisir un nom valide (1 à 80 caractères).",
        invalid_faction: "Veuillez choisir une faction ou affiliation.",
        missing_platforms: "Sélectionnez au moins une plateforme active.",
        invalid_channel_url: "Veuillez saisir une URL de chaîne https:// valide.",
        invalid_wiki_url: "L'URL Wiki doit être un lien https:// valide (ou vide).",
        notes_too_long: "Les remarques ne doivent pas dépasser 500 caractères.",
        rate_limited: "Trop de soumissions récentes. Veuillez réessayer plus tard.",
        turnstile_failed: "Échec de la vérification anti-bot. Veuillez réessayer.",
        server_unavailable: "Le service de propositions est temporairement indisponible.",
      },
    },
    footer: {
      fanNotice: "AstraV Gacha est un projet fan open source non officiel et non lucratif. Code : MIT · Actifs originaux : CC BY-NC-SA 4.0.",
      portalLink: "TCRN Platform",
      gameLink: "Jouer",
      githubLink: "Dépôt GitHub",
      reportBugLink: "Signaler un bug sur GitHub",
      licenseLink: "Licences",
      privacyLink: "Confidentialité",
    },
  }),
};
