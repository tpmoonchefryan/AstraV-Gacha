import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  PORTAL_LOCALES,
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
    const saved = localStorage.getItem("astrav-portal.lang");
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

  // Sync <html lang>, <title>, and URL ?lang=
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

  // Sync light/dark theme with @tcrn/ui-tokens
  useEffect(() => {
    document.documentElement.dataset.tcrnTheme = theme;
    try {
      localStorage.setItem("astrav-portal.theme", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Load content index manifest once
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

  // Load active faction shard + its localized outfit names on demand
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

  // Deep-link support: ?propose=1 or #propose scrolls to #proposals and opens modal cleanly
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("propose") === "1" || window.location.hash === "#propose") {
      document.getElementById("proposals")?.scrollIntoView({ behavior: "smooth", block: "start" });
      setProposalModalOpen(true);
    }
  }, []);

  // Load Worker runtime config (/api/config)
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

  // Load community proposals (/api/proposals with public GitHub API fallback for static previews)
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

      // Fallback when running under local static vite preview without Worker API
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

  // Outfit localization lookup
  const getOutfitName = useCallback(
    (roleNum: number, outfitId: string, fallback: string): string => {
      if (gameLocale === "zh") return fallback;
      const key = `outfit.${roleNum}.${outfitId}`;
      return outfitLocTable[gameLocale]?.[key] ?? fallback;
    },
    [gameLocale, outfitLocTable],
  );

  // Hero pixel parade items from loaded nijisanji shard
  const paradeItems = useMemo(() => {
    const pack = shardCache.nijisanji;
    if (!indexManifest || !pack) return [];
    const roleMap = new Map(indexManifest.roles.map((r) => [r.id, r]));
    const detailMap = new Map(pack.roles.map((d) => [d.id, d]));
    return HERO_PARADE_IDS.map((id) => {
      const entry = roleMap.get(id);
      const detail = detailMap.get(id);
      return entry && detail ? { entry, detail } : null;
    }).filter((x): x is { entry: NonNullable<typeof x>["entry"]; detail: NonNullable<typeof x>["detail"] } => Boolean(x));
  }, [indexManifest, shardCache.nijisanji]);

  // Deduplication candidates from all 649 included roles
  const rosterCandidates = useMemo<RosterMatchCandidate[]>(() => {
    if (!indexManifest) return [];
    return indexManifest.roles.map((r) => ({
      id: r.id,
      roleNum: r.roleNum,
      primaryWallet: r.primaryWallet,
      names: r.names,
    }));
  }, [indexManifest]);

  return (
    <div className="ap-shell">
      {/* Sticky Game-Style Masthead */}
      <header className="ap-header">
        <div className="ap-container ap-header__inner">
          <a href="#overview" className="ap-brand">
            <img
              src="/icons/brand-mark.svg"
              alt=""
              width={32}
              height={32}
              className="ap-brand__mark"
            />
            <span className="ap-brand__text">
              <span className="ap-brand__title">AstraV Gacha</span>
              <span className="ap-brand__sub ap-mono">INDEX</span>
            </span>
          </a>

          <nav className="ap-nav" aria-label="Primary">
            <a href="#overview">{copy.nav.overview}</a>
            <a href="#gameplay">{copy.nav.gameplay}</a>
            <a href="#roster">{copy.nav.roster}</a>
            <a href="#proposals">{copy.nav.proposals}</a>
          </nav>

          <div className="ap-header__controls">
            {/* GitHub Bug / Issue Report Quick Shortcut Icon */}
            <a
              href={PORTAL_LINKS.githubNewIssue}
              target="_blank"
              rel="noopener noreferrer"
              className="ap-icon-btn ap-icon-btn--bug"
              title={copy.nav.reportBugTooltip}
              aria-label={copy.nav.reportBugTooltip}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 2l1.88 1.88" />
                <path d="M14.12 3.88L16 2" />
                <path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" />
                <path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6" />
                <path d="M12 20v-9" />
                <path d="M6.53 9C4.6 8.8 3 7.1 3 5" />
                <path d="M6 13H2" />
                <path d="M3 21c0-2.1 1.7-3.9 3.8-4" />
                <path d="M20.97 5c0 2.1-1.6 3.8-3.5 4" />
                <path d="M22 13h-4" />
                <path d="M17.2 17c2.1.1 3.8 1.9 3.8 4" />
              </svg>
              <span className="ap-icon-btn__label">{copy.nav.reportBug}</span>
            </a>

            <label className="ap-lang-select">
              <span className="ap-sr-only">{copy.nav.languageLabel}</span>
              <select
                aria-label={copy.nav.languageLabel}
                value={locale}
                onChange={(e) => setLocale(e.target.value as PortalLocale)}
              >
                {PORTAL_LOCALES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.nativeName}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="ap-icon-btn"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              title={theme === "dark" ? copy.nav.themeLight : copy.nav.themeDark}
              aria-label={theme === "dark" ? copy.nav.themeLight : copy.nav.themeDark}
            >
              {theme === "dark" ? (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4.2" />
                  <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11z" />
                </svg>
              )}
            </button>

            <a
              href={PORTAL_LINKS.game}
              target="_blank"
              rel="noopener noreferrer"
              className="ap-btn ap-btn--primary ap-btn--sm ap-header__cta"
            >
              {copy.nav.playNow} ↗
            </a>
          </div>
        </div>
      </header>

      <main className="ap-main">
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

      <footer className="ap-footer">
        <div className="ap-container ap-footer__inner">
          <div className="ap-footer__brand">
            <img src="/icons/brand-mark.svg" alt="" width={24} height={24} className="ap-brand__mark" />
            <span>AstraV Gacha</span>
          </div>
          <p className="ap-footer__notice">{copy.footer.fanNotice}</p>
          <div className="ap-footer__links">
            <a href={PORTAL_LINKS.brand} target="_blank" rel="noopener noreferrer">
              {copy.footer.portalLink}
            </a>
            <a href={PORTAL_LINKS.game} target="_blank" rel="noopener noreferrer">
              {copy.footer.gameLink}
            </a>
            <a href={PORTAL_LINKS.github} target="_blank" rel="noopener noreferrer">
              {copy.footer.githubLink}
            </a>
            <a href={PORTAL_LINKS.githubNewIssue} target="_blank" rel="noopener noreferrer">
              {copy.footer.reportBugLink}
            </a>
            <a href={PORTAL_LINKS.githubLicense} target="_blank" rel="noopener noreferrer">
              {copy.footer.licenseLink}
            </a>
            <a href={PORTAL_LINKS.githubPrivacy} target="_blank" rel="noopener noreferrer">
              {copy.footer.privacyLink}
            </a>
          </div>
        </div>
      </footer>

      {/* Floating Bottom-Right GitHub Bug / Issue Quick-Report Shortcut */}
      <a
        href={PORTAL_LINKS.githubNewIssue}
        target="_blank"
        rel="noopener noreferrer"
        className="ap-bug-fab"
        title={copy.nav.reportBugTooltip}
        aria-label={copy.nav.reportBugTooltip}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 2l1.88 1.88" />
          <path d="M14.12 3.88L16 2" />
          <path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" />
          <path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6" />
          <path d="M12 20v-9" />
          <path d="M6.53 9C4.6 8.8 3 7.1 3 5" />
          <path d="M6 13H2" />
          <path d="M3 21c0-2.1 1.7-3.9 3.8-4" />
          <path d="M20.97 5c0 2.1-1.6 3.8-3.5 4" />
          <path d="M22 13h-4" />
          <path d="M17.2 17c2.1.1 3.8 1.9 3.8 4" />
        </svg>
        <span>{copy.nav.reportBug}</span>
      </a>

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
