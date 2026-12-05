import { useCallback, useEffect, useMemo, useState } from "react";
import { tcrnLocaleMetadata } from "@tcrn/ui-copy-state";
import {
  Badge,
  BrandIcon,
  Icon,
  LinkButton,
  PublicSiteFooter,
  SegmentedNav,
  ShellLocaleMenu,
  ShellThemeToggle,
  SkipLink,
  Text,
  type NavItem,
  type PublicSiteFooterLink,
  type ShellThemeMode,
} from "@tcrn/ui-react/approved";
import type {
  ContentIndexManifest,
  FactionShardId,
  FactionShardPack,
} from "../../src/lib/content-types";
import { GameplaySection } from "./components/GameplaySection";
import { HeroShowcase, type PortalPageId } from "./components/HeroShowcase";
import { PixelZoomDialog, type RosterInspectRequest } from "./components/PixelZoomDialog";
import { ProposalModal, type PortalRuntimeConfig } from "./components/ProposalModal";
import { ProposalsSection } from "./components/ProposalsSection";
import { RosterShowcase } from "./components/RosterShowcase";
import {
  PORTAL_COPY,
  resolveBrowserPortalLocale,
  resolvePortalLocale,
  toGameLocale,
  type PortalLocale,
} from "./i18n/portal-copy";
import {
  parseProposalIssue,
  type GitHubIssueLike,
  type ProposalSummary,
  type RosterMatchCandidate,
} from "./lib/proposal-normalization";
import { PORTAL_LINKS } from "./lib/role-display";

const HERO_PARADE_IDS = [
  "vt-0001",
  "vt-0247",
  "vt-0011",
  "vt-0201",
  "vt-0048",
  "vt-0055",
] as const;

const PAGE_PATHS: Record<PortalPageId, string> = {
  overview: "/",
  gameplay: "/gameplay",
  roster: "/roster",
  proposals: "/proposals",
};

function resolvePageFromLocation(): PortalPageId {
  if (typeof window === "undefined") return "overview";
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash.replace(/^#/, "").toLowerCase();
  if (params.get("propose") === "1" || hash === "propose" || hash === "proposals") {
    return "proposals";
  }
  if (hash === "gameplay") return "gameplay";
  if (hash === "roster") return "roster";

  const pathname = window.location.pathname.replace(/\/+$/, "") || "/";
  if (pathname === "/gameplay") return "gameplay";
  if (pathname === "/roster") return "roster";
  if (pathname === "/proposals") return "proposals";
  return "overview";
}

function readInitialLocale(): PortalLocale {
  if (typeof window === "undefined") return "zh-CN";
  const urlLang = new URLSearchParams(window.location.search).get("lang");
  if (urlLang) return resolvePortalLocale(urlLang);
  try {
    const saved =
      localStorage.getItem("astrav-portal.lang") || localStorage.getItem("tcrn-locale");
    if (saved) return resolvePortalLocale(saved);
  } catch {
    // ignore
  }
  const browserLanguages =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
  return resolveBrowserPortalLocale(browserLanguages);
}

function readInitialTheme(): "light" | "dark" {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.dataset.tcrnTheme;
    if (attr === "light" || attr === "dark") return attr;
  }
  if (typeof window !== "undefined") {
    try {
      const saved =
        localStorage.getItem("astrav-portal.theme") || localStorage.getItem("tcrn-theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      // ignore
    }
    if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
  }
  return "light";
}

export function PortalApp() {
  const [activePage, setActivePage] = useState<PortalPageId>(resolvePageFromLocation);
  const [locale, setLocale] = useState<PortalLocale>(readInitialLocale);
  const [localeMenuOpen, setLocaleMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(readInitialTheme);

  const [indexManifest, setIndexManifest] = useState<ContentIndexManifest | null>(null);
  const [activeShard, setActiveShard] = useState<FactionShardId>("nijisanji");
  const [shardCache, setShardCache] = useState<Partial<Record<FactionShardId, FactionShardPack>>>({});
  const [loadingShard, setLoadingShard] = useState<FactionShardId | null>(null);
  const [translationsByPath, setTranslationsByPath] = useState<Record<string, Record<string, string>>>({});

  const [inspectRequest, setInspectRequest] = useState<RosterInspectRequest | null>(null);
  const [jumpToRoleId, setJumpToRoleId] = useState<string | null>(null);

  const [runtimeConfig, setRuntimeConfig] = useState<PortalRuntimeConfig>({
    repoUrl: PORTAL_LINKS.github,
    turnstileSiteKey: "",
    proposalsWriteEnabled: false,
  });
  const [proposals, setProposals] = useState<ProposalSummary[]>([]);
  const [proposalsLoading, setProposalsLoading] = useState<boolean>(true);
  const [proposalsError, setProposalsError] = useState<boolean>(false);
  const [proposalModalOpen, setProposalModalOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("propose") === "1" || window.location.hash === "#propose";
  });

  const roleCount = indexManifest?.roleCount.toLocaleString(locale) ?? "…";
  const outfitCount = indexManifest?.outfitCount.toLocaleString(locale) ?? "…";
  const copy = useMemo(() => PORTAL_COPY[locale](roleCount, outfitCount), [locale, roleCount, outfitCount]);
  const gameLocale = toGameLocale(locale);
  const visibleShard = activePage === "roster" ? activeShard : activePage === "overview" ? "nijisanji" : undefined;
  const descriptor = visibleShard && indexManifest?.shards[visibleShard];
  const cachedShard = visibleShard && shardCache[visibleShard];
  const translationShard = inspectRequest?.entry.shard ?? visibleShard;
  const translationPath = translationShard && gameLocale !== "zh"
    ? indexManifest?.shards[translationShard]?.localized?.[gameLocale]?.path
    : undefined;
  const currentTranslations = translationPath ? translationsByPath[translationPath] : undefined;

  const navigatePage = useCallback((nextPage: PortalPageId, options?: { openProposal?: boolean }) => {
    setActivePage(nextPage);
    if (options?.openProposal) {
      setProposalModalOpen(true);
    }
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        url.pathname = PAGE_PATHS[nextPage];
        url.hash = "";
        if (!options?.openProposal) {
          url.searchParams.delete("propose");
        }
        const nextUrl = `${url.pathname}${url.search}`;
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        if (nextUrl !== currentUrl) {
          window.history.pushState({ page: nextPage }, "", nextUrl);
        }
      } catch {
        // ignore
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      setActivePage(resolvePageFromLocation());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleLocaleSelect = useCallback((next: string) => {
    const resolved = resolvePortalLocale(next);
    setLocale(resolved);
    try {
      localStorage.setItem("astrav-portal.lang", resolved);
    } catch {
      // ignore
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", resolved);
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    const pageTitle =
      activePage === "overview"
        ? copy.docTitle
        : `${copy.nav[activePage]} — ${copy.docTitle}`;
    document.title = pageTitle;
    const canonicalUrl = new URL(
      PAGE_PATHS[activePage],
      "https://index.vgacha.tcrn-platform.com",
    ).toString();
    document
      .querySelector<HTMLLinkElement>('link[rel="canonical"]')
      ?.setAttribute("href", canonicalUrl);
  }, [locale, copy.docTitle, copy.nav, activePage]);

  useEffect(() => {
    if (indexManifest) {
      document.querySelector<HTMLMetaElement>('meta[name="description"]')?.setAttribute("content", copy.hero.subtitle);
    }
  }, [indexManifest, copy.hero.subtitle]);

  useEffect(() => {
    document.documentElement.dataset.tcrnTheme = theme;
    try {
      localStorage.setItem("astrav-portal.theme", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    fetch("/content/index.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<ContentIndexManifest>;
      })
      .then((manifest) => {
        if (!cancelled) setIndexManifest(manifest);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!visibleShard || !descriptor || cachedShard) return;
    const controller = new AbortController();
    setLoadingShard(visibleShard);
    fetch(`/content/${descriptor.path.replace(/^\/+/, "")}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<FactionShardPack>;
      })
      .then((pack) => {
        if (!controller.signal.aborted) setShardCache((prev) => ({ ...prev, [visibleShard]: pack }));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setLoadingShard(null);
      });
    return () => controller.abort();
  }, [visibleShard, descriptor, cachedShard]);

  useEffect(() => {
    if (!translationPath || currentTranslations) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const res = await fetch(`/content/${translationPath.replace(/^\/+/, "")}`, { signal: controller.signal });
        if (!res.ok) return;
        const entries: Record<string, string> = await res.json();
        if (!controller.signal.aborted) setTranslationsByPath((prev) => ({ ...prev, [translationPath]: entries }));
      } catch {
        // Keep the original outfit names until this asset is available.
      }
    };
    void load();
    window.addEventListener("online", load);
    return () => {
      controller.abort();
      window.removeEventListener("online", load);
    };
  }, [translationPath, currentTranslations]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("propose") === "1" || window.location.hash === "#propose") {
      setActivePage("proposals");
      setProposalModalOpen(true);
      try {
        const url = new URL(window.location.href);
        url.pathname = PAGE_PATHS.proposals;
        url.hash = "";
        window.history.replaceState({ page: "proposals" }, "", `${url.pathname}${url.search}`);
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/config")
      .then((res) => {
        if (!res.ok) return null;
        const ct = res.headers.get("content-type") || "";
        if (!ct.includes("application/json")) return null;
        return res.json() as Promise<Partial<PortalRuntimeConfig>>;
      })
      .then((cfg) => {
        if (!cfg || cancelled) return;
        setRuntimeConfig({
          repoUrl: cfg.repoUrl || PORTAL_LINKS.github,
          turnstileSiteKey: cfg.turnstileSiteKey || "",
          proposalsWriteEnabled: Boolean(cfg.proposalsWriteEnabled),
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const loadProposals = useCallback(async (refresh = false) => {
    setProposalsLoading(true);
    setProposalsError(false);
    try {
      const apiRes = await fetch(refresh ? "/api/proposals?refresh=1" : "/api/proposals");
      const ct = apiRes.headers.get("content-type") || "";
      if (apiRes.ok && ct.includes("application/json")) {
        const data = (await apiRes.json()) as { proposals?: ProposalSummary[] };
        setProposals(Array.isArray(data.proposals) ? data.proposals : []);
        setProposalsLoading(false);
        return;
      }

      const ghRes = await fetch(
        "https://api.github.com/repos/tpmoonchefryan/AstraV-Gacha/issues?labels=vtuber-proposal&state=all&per_page=100&sort=created&direction=desc",
        { headers: { Accept: "application/vnd.github+json" } },
      );
      if (ghRes.ok) {
        const issues = (await ghRes.json()) as GitHubIssueLike[];
        const parsed = Array.isArray(issues)
          ? issues
              .map((i) => parseProposalIssue(i))
              .filter((p): p is ProposalSummary => p !== null)
          : [];
        setProposals(parsed);
        setProposalsLoading(false);
        return;
      }
      setProposalsError(true);
    } catch {
      setProposalsError(true);
    } finally {
      setProposalsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProposals(false);
  }, [loadProposals]);

  const getOutfitName = useCallback(
    (roleNum: number, outfitId: string, fallback: string): string => {
      return currentTranslations?.[`outfit.${roleNum}.${outfitId}`] ?? fallback;
    },
    [currentTranslations],
  );

  const paradeItems = useMemo(() => {
    const pack = shardCache.nijisanji;
    if (!indexManifest || !pack) return [];
    const roleMap = new Map(indexManifest.roles.map((r) => [r.id, r]));
    const detailMap = new Map(pack.roles.map((d) => [d.id, d]));
    return HERO_PARADE_IDS.map((id) => {
      const entry = roleMap.get(id);
      const detail = detailMap.get(id);
      return entry && detail ? { entry, detail } : null;
    }).filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [indexManifest, shardCache.nijisanji]);

  const rosterCandidates = useMemo<RosterMatchCandidate[]>(() => {
    if (!indexManifest) return [];
    return indexManifest.roles.map((r) => ({
      id: r.id,
      roleNum: r.roleNum,
      primaryWallet: r.primaryWallet,
      names: r.names,
    }));
  }, [indexManifest]);

  const footerLinks = useMemo<PublicSiteFooterLink[]>(
    () => [
      { id: "platform", label: copy.footer.portalLink, href: PORTAL_LINKS.brand, external: true },
      { id: "game", label: copy.footer.gameLink, href: PORTAL_LINKS.game, external: true },
      {
        id: "github",
        label: copy.footer.githubLink,
        href: PORTAL_LINKS.github,
        external: true,
        icon: <BrandIcon name="github" size="sm" decorative />,
      },
      {
        id: "issues",
        label: copy.footer.reportBugLink,
        href: PORTAL_LINKS.githubNewIssue,
        external: true,
      },
      { id: "license", label: copy.footer.licenseLink, href: PORTAL_LINKS.githubLicense, external: true },
      { id: "privacy", label: copy.footer.privacyLink, href: PORTAL_LINKS.githubPrivacy, external: true },
    ],
    [copy.footer],
  );

  const navItems = useMemo<NavItem[]>(
    () => [
      { id: "overview", label: copy.nav.overview, selected: activePage === "overview" },
      { id: "gameplay", label: copy.nav.gameplay, selected: activePage === "gameplay" },
      { id: "roster", label: copy.nav.roster, selected: activePage === "roster" },
      { id: "proposals", label: copy.nav.proposals, selected: activePage === "proposals" },
    ],
    [activePage, copy.nav],
  );

  const handleThemeChange = (next: ShellThemeMode) => {
    setTheme(next === "dark" ? "dark" : "light");
  };

  return (
    <div className="ap-shell" data-tcrn-theme={theme} lang={locale}>
      <SkipLink href="#main">{copy.nav.overview}</SkipLink>

      <header className="ap-header">
        <div className="ap-container ap-header__inner">
          <a
            href="/"
            className="ap-brand"
            onClick={(e) => {
              e.preventDefault();
              navigatePage("overview");
            }}
          >
            <img
              src="/icons/brand-mark.svg"
              alt=""
              width={30}
              height={30}
              className="ap-brand__mark"
            />
            <span className="ap-brand__title">AstraV Gacha</span>
            <span className="ap-brand__badge">
              <Badge tone="accent" className="ap-mono">
                INDEX
              </Badge>
            </span>
          </a>

          <div className="ap-nav">
            <SegmentedNav
              items={navItems}
              locale={locale}
              label="Primary"
              onSelect={(id) => navigatePage(id as PortalPageId)}
            />
          </div>

          <div className="ap-header__controls">
            <span className="ap-header__bug-wrap">
              <LinkButton
                href={PORTAL_LINKS.githubNewIssue}
                target="_blank"
                rel="noopener noreferrer"
                variant="secondary"
                size="sm"
                title={copy.nav.reportBugTooltip}
                aria-label={copy.nav.reportBugTooltip}
              >
                <Icon name="alert-triangle" size="sm" decorative />
                <span>{copy.nav.reportBug}</span>
              </LinkButton>
            </span>

            <ShellLocaleMenu
              currentLocale={locale}
              locales={tcrnLocaleMetadata}
              open={localeMenuOpen}
              onOpenChange={setLocaleMenuOpen}
              onLocaleChange={handleLocaleSelect}
            />

            <ShellThemeToggle
              currentTheme={theme}
              onThemeChange={handleThemeChange}
              locale={locale}
              variant="quiet"
            />

            <span className="ap-header__cta-wrap">
              <LinkButton
                href={PORTAL_LINKS.game}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                size="sm"
              >
                {copy.nav.playNow}
                <Icon name="external-link" size="sm" decorative />
              </LinkButton>
            </span>
          </div>
        </div>
      </header>

      <div className="ap-mobile-nav-bar">
        <div className="ap-container ap-mobile-nav-bar__inner">
          <SegmentedNav
            items={navItems}
            locale={locale}
            label="Primary"
            onSelect={(id) => navigatePage(id as PortalPageId)}
          />
        </div>
      </div>

      <main id="main" className="ap-main" data-active-page={activePage}>
        {activePage === "overview" && (
          <HeroShowcase
            copy={copy}
            locale={locale}
            roleCount={roleCount}
            outfitCount={outfitCount}
            paradeItems={paradeItems}
            onInspectRole={(entry, detail) => setInspectRequest({ entry, detail })}
            onNavigatePage={navigatePage}
            onOpenProposal={() => navigatePage("proposals", { openProposal: true })}
          />
        )}

        {activePage === "gameplay" && <GameplaySection copy={copy} />}

        {activePage === "roster" && (
          <RosterShowcase
            copy={copy}
            locale={locale}
            indexManifest={indexManifest}
            activeShard={activeShard}
            onSelectShard={setActiveShard}
            shardCache={shardCache}
            loadingShard={loadingShard}
            getOutfitName={getOutfitName}
            onInspectRole={setInspectRequest}
            jumpToRoleId={jumpToRoleId}
            onJumpConsumed={() => setJumpToRoleId(null)}
          />
        )}

        {activePage === "proposals" && (
          <ProposalsSection
            copy={copy}
            proposals={proposals}
            loading={proposalsLoading}
            error={proposalsError}
            onRefresh={() => void loadProposals(true)}
            onOpenProposalModal={() => setProposalModalOpen(true)}
          />
        )}
      </main>

      <PublicSiteFooter
        copyright={
          <span className="ap-footer-brand">
            <img src="/icons/brand-mark.svg" alt="" width={20} height={20} className="ap-brand__mark" />
            <span>AstraV Gacha</span>
          </span>
        }
        links={footerLinks}
      >
        <Text size="caption">{copy.footer.fanNotice}</Text>
      </PublicSiteFooter>

      {/* Floating GitHub Bug / Issue Report Quick Shortcut using DS LinkButton */}
      <div className="ap-bug-fab">
        <LinkButton
          href={PORTAL_LINKS.githubNewIssue}
          target="_blank"
          rel="noopener noreferrer"
          variant="secondary"
          size="md"
          title={copy.nav.reportBugTooltip}
          aria-label={copy.nav.reportBugTooltip}
        >
          <BrandIcon name="github" size="sm" decorative />
          <Icon name="alert-triangle" size="sm" decorative />
          <span className="ap-bug-fab__label">{copy.nav.reportBug}</span>
        </LinkButton>
      </div>

      <PixelZoomDialog
        copy={copy}
        locale={locale}
        inspectRequest={inspectRequest}
        onClose={() => setInspectRequest(null)}
        getOutfitName={getOutfitName}
      />

      <ProposalModal
        open={proposalModalOpen}
        copy={copy}
        locale={locale}
        theme={theme}
        config={runtimeConfig}
        rosterCandidates={rosterCandidates}
        proposals={proposals}
        onClose={() => {
          setProposalModalOpen(false);
          try {
            const url = new URL(window.location.href);
            if (url.searchParams.has("propose")) {
              url.searchParams.delete("propose");
              window.history.replaceState(null, "", `${url.pathname}${url.search}`);
            }
          } catch {
            // ignore
          }
        }}
        onCreated={(proposal) => {
          setProposals((prev) => [proposal, ...prev]);
          navigatePage("proposals");
        }}
        onJumpToRosterRole={(roleId) => {
          setProposalModalOpen(false);
          setJumpToRoleId(roleId);
          navigatePage("roster");
        }}
      />
    </div>
  );
}
