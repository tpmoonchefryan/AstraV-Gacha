import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { tcrnLocaleMetadata } from "@tcrn/ui-copy-state";
import {
  Badge,
  BrandIcon,
  Icon,
  LinkButton,
  PublicSiteFooter,
  ShellLocaleMenu,
  ShellThemeToggle,
  SkipLink,
  Text,
  type PublicSiteFooterLink,
  type ShellThemeMode,
} from "@tcrn/ui-react/approved";
import type {
  ContentIndexManifest,
  FactionShardId,
  FactionShardPack,
  LocaleCode,
} from "../../src/lib/content-types";
import { GameplaySection } from "./components/GameplaySection";
import { HeroShowcase } from "./components/HeroShowcase";
import { ProposalModal, type PortalRuntimeConfig } from "./components/ProposalModal";
import { ProposalsSection } from "./components/ProposalsSection";
import { RosterShowcase, type RosterInspectRequest } from "./components/RosterShowcase";
import {
  PORTAL_COPY,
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

function readInitialLocale(): PortalLocale {
  if (typeof window === "undefined") return "en";
  const urlLang = new URLSearchParams(window.location.search).get("lang");
  if (urlLang) return resolvePortalLocale(urlLang);
  try {
    const saved =
      localStorage.getItem("astrav-portal.lang") || localStorage.getItem("tcrn-locale");
    if (saved) return resolvePortalLocale(saved);
  } catch {
    // ignore
  }
  return resolvePortalLocale(navigator.language);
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
  const [locale, setLocale] = useState<PortalLocale>(readInitialLocale);
  const [localeMenuOpen, setLocaleMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(readInitialTheme);

  const [indexManifest, setIndexManifest] = useState<ContentIndexManifest | null>(null);
  const [activeShard, setActiveShard] = useState<FactionShardId>("nijisanji");
  const [shardCache, setShardCache] = useState<Partial<Record<FactionShardId, FactionShardPack>>>({});
  const [loadingShard, setLoadingShard] = useState<FactionShardId | null>(null);
  const [outfitLocTable, setOutfitLocTable] = useState<
    Partial<Record<LocaleCode, Record<string, string>>>
  >({});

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

  const loadedLocKeysRef = useRef<Set<string>>(new Set());
  const copy = PORTAL_COPY[locale];
  const gameLocale = toGameLocale(locale);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = copy.docTitle;
    try {
      localStorage.setItem("astrav-portal.lang", locale);
    } catch {
      // ignore
    }
    try {
      const url = new URL(window.location.href);
      if (locale === "en") {
        url.searchParams.delete("lang");
      } else {
        url.searchParams.set("lang", locale);
      }
      window.history.replaceState(null, "", url.toString());
    } catch {
      // ignore
    }
  }, [locale, copy.docTitle]);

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
    if (!indexManifest) return;
    let cancelled = false;

    const descriptor = indexManifest.shards[activeShard];
    if (!descriptor) return;

    if (!shardCache[activeShard]) {
      setLoadingShard(activeShard);
      fetch(`/content/${descriptor.path.replace(/^\/+/, "")}`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json() as Promise<FactionShardPack>;
        })
        .then((pack) => {
          if (cancelled) return;
          setShardCache((prev) => ({ ...prev, [activeShard]: pack }));
          setLoadingShard((cur) => (cur === activeShard ? null : cur));
        })
        .catch(() => {
          if (!cancelled) setLoadingShard((cur) => (cur === activeShard ? null : cur));
        });
    }

    if (gameLocale !== "zh") {
      const locAsset = descriptor.localized?.[gameLocale];
      const cacheKey = `${activeShard}:${gameLocale}`;
      if (locAsset && !loadedLocKeysRef.current.has(cacheKey)) {
        loadedLocKeysRef.current.add(cacheKey);
        fetch(`/content/${locAsset.path.replace(/^\/+/, "")}`)
          .then((res) => (res.ok ? (res.json() as Promise<Record<string, string>>) : null))
          .then((entries) => {
            if (!entries || cancelled) return;
            setOutfitLocTable((prev) => ({
              ...prev,
              [gameLocale]: { ...(prev[gameLocale] ?? {}), ...entries },
            }));
          })
          .catch(() => {
            loadedLocKeysRef.current.delete(cacheKey);
          });
      }
    }

    return () => {
      cancelled = true;
    };
  }, [indexManifest, activeShard, shardCache, gameLocale]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("propose") === "1" || window.location.hash === "#propose") {
      document.getElementById("proposals")?.scrollIntoView({ behavior: "smooth", block: "start" });
      setProposalModalOpen(true);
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
      if (gameLocale === "zh") return fallback;
      const key = `outfit.${roleNum}.${outfitId}`;
      return outfitLocTable[gameLocale]?.[key] ?? fallback;
    },
    [gameLocale, outfitLocTable],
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

  const handleThemeChange = (next: ShellThemeMode) => {
    setTheme(next === "dark" ? "dark" : "light");
  };

  return (
    <div className="ap-shell" data-tcrn-theme={theme} lang={locale}>
      <SkipLink href="#main">{copy.nav.overview}</SkipLink>

      <header className="ap-header">
        <div className="ap-container ap-header__inner">
          <a href="#overview" className="ap-brand">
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

          <nav className="ap-nav" aria-label="Primary">
            <LinkButton href="#overview" variant="quiet" size="sm">
              {copy.nav.overview}
            </LinkButton>
            <LinkButton href="#gameplay" variant="quiet" size="sm">
              {copy.nav.gameplay}
            </LinkButton>
            <LinkButton href="#roster" variant="quiet" size="sm">
              {copy.nav.roster}
            </LinkButton>
            <LinkButton href="#proposals" variant="quiet" size="sm">
              {copy.nav.proposals}
            </LinkButton>
          </nav>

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
              onLocaleChange={(next) => setLocale(resolvePortalLocale(next))}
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

      <main id="main" className="ap-main">
        <HeroShowcase
          copy={copy}
          locale={locale}
          roleCount={indexManifest?.roleCount ?? 649}
          outfitCount={indexManifest?.outfitCount ?? 1652}
          paradeItems={paradeItems}
          onInspectRole={(entry, detail) => setInspectRequest({ entry, detail })}
          onOpenProposal={() => setProposalModalOpen(true)}
        />

        <GameplaySection copy={copy} />

        <RosterShowcase
          copy={copy}
          locale={locale}
          indexManifest={indexManifest}
          activeShard={activeShard}
          onSelectShard={setActiveShard}
          shardCache={shardCache}
          loadingShard={loadingShard}
          getOutfitName={getOutfitName}
          inspectRequest={inspectRequest}
          onInspectRole={setInspectRequest}
          jumpToRoleId={jumpToRoleId}
          onJumpConsumed={() => setJumpToRoleId(null)}
        />

        <ProposalsSection
          copy={copy}
          proposals={proposals}
          loading={proposalsLoading}
          error={proposalsError}
          onRefresh={() => void loadProposals(true)}
          onOpenProposalModal={() => setProposalModalOpen(true)}
        />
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

      <ProposalModal
        open={proposalModalOpen}
        copy={copy}
        locale={locale}
        theme={theme}
        config={runtimeConfig}
        rosterCandidates={rosterCandidates}
        proposals={proposals}
        onClose={() => setProposalModalOpen(false)}
        onCreated={(proposal) => setProposals((prev) => [proposal, ...prev])}
        onJumpToRosterRole={(roleId) => setJumpToRoleId(roleId)}
      />
    </div>
  );
}
