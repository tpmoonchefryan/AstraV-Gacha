import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ContentIndexManifest,
  FactionShardId,
  FactionShardPack,
  FactionWalletId,
  RoleDetailEntry,
  RoleIndexEntry,
} from "../../../src/lib/content-types";
import type { PortalCopy, PortalLocale } from "../i18n/portal-copy";
import {
  FACTION_TABS,
  formatRoleDisplayName,
  formatRoleSecondaryName,
  roleMatchesQuery,
  walletToShard,
} from "../lib/role-display";
import { PixelSprite } from "./PixelSprite";

const PAGE_SIZE = 24;

export interface RosterInspectRequest {
  entry: RoleIndexEntry;
  detail: RoleDetailEntry;
  initialOutfitId?: string;
}

export interface RosterShowcaseProps {
  copy: PortalCopy;
  locale: PortalLocale;
  indexManifest: ContentIndexManifest | null;
  activeShard: FactionShardId;
  onSelectShard: (shard: FactionShardId) => void;
  shardCache: Partial<Record<FactionShardId, FactionShardPack>>;
  loadingShard: FactionShardId | null;
  getOutfitName: (roleNum: number, outfitId: string, fallback: string) => string;
  inspectRequest: RosterInspectRequest | null;
  onInspectRole: (req: RosterInspectRequest | null) => void;
  jumpToRoleId: string | null;
  onJumpConsumed: () => void;
}

export function RosterShowcase({
  copy,
  locale,
  indexManifest,
  activeShard,
  onSelectShard,
  shardCache,
  loadingShard,
  getOutfitName,
  inspectRequest,
  onInspectRole,
  jumpToRoleId,
  onJumpConsumed,
}: RosterShowcaseProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<string>("__all__");
  const [multiOutfitOnly, setMultiOutfitOnly] = useState(false);
  const [streamerMode, setStreamerMode] = useState(false);
  const [page, setPage] = useState(1);
  const [highlightedRoleId, setHighlightedRoleId] = useState<string | null>(null);

  // Zoom dialog state
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pointerDownOutsideRef = useRef(false);
  const [zoomOutfitId, setZoomOutfitId] = useState<string>("orig");
  const [zoomPoseId, setZoomPoseId] = useState<number>(0);

  const activeWallet: FactionWalletId = useMemo(
    () => FACTION_TABS.find((t) => t.shard === activeShard)?.wallet ?? "NIJISANJI",
    [activeShard],
  );

  // Count roles per primary faction wallet
  const factionCounts = useMemo(() => {
    const counts: Record<FactionWalletId, number> = {
      NIJISANJI: 0,
      hololive: 0,
      "VSPO!": 0,
      psplive: 0,
      繁星: 0,
    };
    if (!indexManifest) return counts;
    for (const role of indexManifest.roles) {
      if (streamerMode && role.isSensitive) continue;
      counts[role.primaryWallet] = (counts[role.primaryWallet] ?? 0) + 1;
    }
    return counts;
  }, [indexManifest, streamerMode]);

  // Roles belonging to active primary faction
  const factionRoles = useMemo(() => {
    if (!indexManifest) return [];
    return indexManifest.roles.filter((r) => r.primaryWallet === activeWallet);
  }, [indexManifest, activeWallet]);

  // Branches available in this faction
  const availableBranches = useMemo(() => {
    const branchCounts = new Map<string, number>();
    for (const r of factionRoles) {
      const b = r.branches[0];
      if (!b) continue;
      branchCounts.set(b, (branchCounts.get(b) ?? 0) + 1);
    }
    return [...branchCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([branch, count]) => ({ branch, count }));
  }, [factionRoles]);

  // Detail lookup map for active shard
  const detailByRoleNum = useMemo(() => {
    const map = new Map<number, RoleDetailEntry>();
    const pack = shardCache[activeShard];
    if (!pack) return map;
    for (const entry of pack.roles) {
      map.set(entry.roleNum, entry);
    }
    return map;
  }, [shardCache, activeShard]);

  // Reset branch/page when faction changes
  useEffect(() => {
    setSelectedBranch("__all__");
    setPage(1);
  }, [activeShard]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedBranch, multiOutfitOnly, streamerMode]);

  // Handle jump-to-role from duplicate detection in ProposalModal
  useEffect(() => {
    if (!jumpToRoleId || !indexManifest) return;
    const role = indexManifest.roles.find((r) => r.id === jumpToRoleId);
    if (!role) {
      onJumpConsumed();
      return;
    }
    const targetShard = walletToShard(role.primaryWallet);
    if (targetShard !== activeShard) {
      onSelectShard(targetShard);
    }
    setSelectedBranch("__all__");
    setMultiOutfitOnly(false);
    if (role.isSensitive) setStreamerMode(false);
    setSearchQuery(formatRoleDisplayName(role.names, locale));
    setHighlightedRoleId(role.id);
    setPage(1);
    document.getElementById("roster")?.scrollIntoView({ behavior: "smooth", block: "start" });
    onJumpConsumed();
  }, [jumpToRoleId, indexManifest, activeShard, onSelectShard, locale, onJumpConsumed]);

  // Filtered roles
  const filteredRoles = useMemo(() => {
    return factionRoles.filter((role) => {
      if (streamerMode && role.isSensitive) return false;
      if (multiOutfitOnly && role.outfitCount < 2) return false;
      if (selectedBranch !== "__all__" && !role.branches.includes(selectedBranch)) return false;
      if (!roleMatchesQuery(role, searchQuery)) return false;
      return true;
    });
  }, [factionRoles, streamerMode, multiOutfitOnly, selectedBranch, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRoles.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRoles = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRoles.slice(start, start + PAGE_SIZE);
  }, [filteredRoles, safePage]);

  // Sync native <dialog> for Zoom Inspector
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (inspectRequest) {
      setZoomOutfitId(inspectRequest.initialOutfitId ?? inspectRequest.detail.dna.outfits[0]?.id ?? "orig");
      setZoomPoseId(0);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [inspectRequest]);

  function handleDialogPointerDown(e: React.PointerEvent<HTMLDialogElement>) {
    const dialog = dialogRef.current;
    if (!dialog || e.target !== dialog) {
      pointerDownOutsideRef.current = false;
      return;
    }
    const rect = dialog.getBoundingClientRect();
    pointerDownOutsideRef.current =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
  }

  function handleDialogPointerUp(e: React.PointerEvent<HTMLDialogElement>) {
    const dialog = dialogRef.current;
    if (!dialog || !pointerDownOutsideRef.current || e.target !== dialog) {
      pointerDownOutsideRef.current = false;
      return;
    }
    const rect = dialog.getBoundingClientRect();
    const outside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
    pointerDownOutsideRef.current = false;
    if (outside) dialog.close();
  }

  const showingLabel = copy.roster.showingCount
    .replace("{shown}", String(filteredRoles.length))
    .replace("{total}", String(factionRoles.length));
  const pageLabel = copy.roster.pageStatus
    .replace("{page}", String(safePage))
    .replace("{totalPages}", String(totalPages));

  const isShardLoading = loadingShard === activeShard && !shardCache[activeShard];

  return (
    <section id="roster" className="ap-section ap-section--tinted" aria-labelledby="roster-heading">
      <div className="ap-container">
        <div className="ap-section-head">
          <span className="ap-eyebrow">{copy.roster.eyebrow}</span>
          <h2 id="roster-heading" className="ap-section-title">
            {copy.roster.heading}
          </h2>
          <p className="ap-section-lead">{copy.roster.lead}</p>
          <p className="ap-roster-order-note">{copy.roster.orderNote}</p>
        </div>

        {/* Faction tabs */}
        <div className="ap-faction-tabs" role="tablist" aria-label={copy.roster.heading}>
          {FACTION_TABS.map(({ wallet, shard }) => {
            const active = shard === activeShard;
            return (
              <button
                key={shard}
                type="button"
                role="tab"
                aria-selected={active}
                className={`ap-faction-tab ${active ? "is-active" : ""}`}
                onClick={() => onSelectShard(shard)}
              >
                <span>{copy.roster.factions[wallet]}</span>
                <span className="ap-faction-tab__count ap-mono">{factionCounts[wallet]}</span>
              </button>
            );
          })}
        </div>

        {/* Search & filter bar */}
        <div className="ap-roster-toolbar">
          <search className="ap-search-box">
            <label htmlFor="roster-search" className="ap-sr-only">
              {copy.roster.searchLabel}
            </label>
            <svg className="ap-search-box__icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M13.5 13.5L17.5 17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <input
              id="roster-search"
              type="search"
              className="ap-search-box__input"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setHighlightedRoleId(null);
              }}
              placeholder={copy.roster.searchPlaceholder}
              autoComplete="off"
            />
            {searchQuery && (
              <button
                type="button"
                className="ap-search-box__clear"
                onClick={() => setSearchQuery("")}
                aria-label={copy.roster.close}
              >
                ×
              </button>
            )}
          </search>

          <div className="ap-roster-toggles">
            <label className="ap-switch-chip">
              <input
                type="checkbox"
                checked={multiOutfitOnly}
                onChange={(e) => setMultiOutfitOnly(e.target.checked)}
              />
              <span>{copy.roster.multiOutfitOnly}</span>
            </label>

            <label className="ap-switch-chip">
              <input
                type="checkbox"
                checked={streamerMode}
                onChange={(e) => setStreamerMode(e.target.checked)}
              />
              <span>{copy.roster.streamerModeLabel}</span>
            </label>
          </div>
        </div>

        {/* Branch filter chips */}
        {availableBranches.length > 1 && (
          <div className="ap-branch-bar" role="group" aria-label={copy.roster.allBranches}>
            <button
              type="button"
              className={`ap-chip ${selectedBranch === "__all__" ? "is-active" : ""}`}
              onClick={() => setSelectedBranch("__all__")}
            >
              {copy.roster.allBranches}
            </button>
            {availableBranches.map(({ branch, count }) => (
              <button
                key={branch}
                type="button"
                className={`ap-chip ${selectedBranch === branch ? "is-active" : ""}`}
                onClick={() => setSelectedBranch(branch)}
              >
                <span>{branch}</span>
                <span className="ap-chip__count ap-mono">{count}</span>
              </button>
            ))}
          </div>
        )}

        <div className="ap-roster-meta-row">
          <span className="ap-roster-count">{showingLabel}</span>
          <span className="ap-roster-hint">{copy.roster.inspectHint}</span>
        </div>

        {/* Roster grid */}
        {isShardLoading ? (
          <div className="ap-roster-empty" role="status">
            {copy.roster.loadingShard}
          </div>
        ) : pageRoles.length === 0 ? (
          <div className="ap-roster-empty" role="status">
            {copy.roster.emptyResult}
          </div>
        ) : (
          <div className="ap-roster-grid">
            {pageRoles.map((role, cardIdx) => {
              const detail = detailByRoleNum.get(role.roleNum);
              const primaryName = formatRoleDisplayName(role.names, locale);
              const secondaryName = formatRoleSecondaryName(role.names, locale);
              const isHighlighted = highlightedRoleId === role.id;
              const outfits = detail?.dna.outfits ?? [];
              const deferClass = cardIdx >= 4 ? "ap-role-card--deferred" : "";

              return (
                <article
                  key={role.id}
                  className={`ap-role-card ${deferClass} ${isHighlighted ? "is-highlighted" : ""}`}
                >
                  <header className="ap-role-card__head">
                    <div className="ap-role-card__identity">
                      <span className="ap-role-card__num ap-mono">
                        #{String(role.roleNum).padStart(3, "0")}
                      </span>
                      <div>
                        <h3 className="ap-role-card__name">{primaryName}</h3>
                        {secondaryName && <p className="ap-role-card__sub">{secondaryName}</p>}
                      </div>
                    </div>
                    <div className="ap-role-card__badges">
                      {role.branches[0] && <span className="ap-badge">{role.branches[0]}</span>}
                      <span className="ap-badge ap-badge--mono ap-mono">
                        {role.outfitCount} {copy.roster.outfitsUnit}
                      </span>
                    </div>
                  </header>

                  {/* Neutral Streamer Mode notice ONLY — never expose sensitive reasons */}
                  {role.isSensitive && !streamerMode && (
                    <p className="ap-streamer-note">{copy.roster.streamerHiddenNote}</p>
                  )}

                  {/* Chronological outfit strip with transparent background-less pixel sprites */}
                  <div className="ap-outfit-strip" role="list">
                    {detail && outfits.length > 0 ? (
                      outfits.map((outfit, idx) => {
                        const outfitLabel = getOutfitName(role.roleNum, outfit.id, outfit.name);
                        return (
                          <button
                            key={outfit.id}
                            type="button"
                            role="listitem"
                            className="ap-outfit-cell"
                            onClick={() =>
                              onInspectRole({
                                entry: role,
                                detail,
                                initialOutfitId: outfit.id,
                              })
                            }
                            title={`${primaryName} — ${outfitLabel}`}
                          >
                            <span className="ap-outfit-cell__order ap-mono">{idx + 1}</span>
                            <div className="ap-outfit-cell__canvas-wrap">
                              <PixelSprite
                                role={detail.dna}
                                outfitId={outfit.id}
                                size={76}
                                eager={cardIdx < 6}
                                label={`${primaryName} — ${outfitLabel}`}
                              />
                            </div>
                            <span className="ap-outfit-cell__label">{outfitLabel}</span>
                          </button>
                        );
                      })
                    ) : (
                      <div className="ap-outfit-cell ap-outfit-cell--loading" aria-hidden="true" />
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <nav className="ap-pagination" aria-label={pageLabel}>
            <button
              type="button"
              className="ap-btn ap-btn--secondary ap-btn--sm"
              disabled={safePage <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                document.getElementById("roster")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              ← {copy.roster.prevPage}
            </button>
            <span className="ap-pagination__status ap-mono">{pageLabel}</span>
            <button
              type="button"
              className="ap-btn ap-btn--secondary ap-btn--sm"
              disabled={safePage >= totalPages}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                document.getElementById("roster")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              {copy.roster.nextPage} →
            </button>
          </nav>
        )}
      </div>

      {/* Native <dialog> Pixel Zoom Inspector (Modern Web Guidance compliant) */}
      <dialog
        ref={dialogRef}
        className="ap-dialog ap-dialog--zoom"
        aria-labelledby="zoom-dialog-title"
        closedby="any"
        onClose={() => onInspectRole(null)}
        onPointerDown={handleDialogPointerDown}
        onPointerUp={handleDialogPointerUp}
      >
        {inspectRequest && (
          <div className="ap-dialog__inner">
            <header className="ap-dialog__head">
              <div>
                <p className="ap-dialog__eyebrow ap-mono">
                  {copy.roster.zoomTitle} · #{String(inspectRequest.entry.roleNum).padStart(3, "0")}
                </p>
                <h3 id="zoom-dialog-title" className="ap-dialog__title">
                  {formatRoleDisplayName(inspectRequest.entry.names, locale)}
                </h3>
                {formatRoleSecondaryName(inspectRequest.entry.names, locale) && (
                  <p className="ap-dialog__subtitle">
                    {formatRoleSecondaryName(inspectRequest.entry.names, locale)}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="ap-icon-close"
                onClick={() => dialogRef.current?.close()}
                aria-label={copy.roster.close}
              >
                ✕
              </button>
            </header>

            <div className="ap-zoom-stage">
              <PixelSprite
                role={inspectRequest.detail.dna}
                outfitId={zoomOutfitId}
                poseId={zoomPoseId}
                size={216}
                eager
                label={formatRoleDisplayName(inspectRequest.entry.names, locale)}
              />
            </div>

            {inspectRequest.entry.isSensitive && (
              <p className="ap-streamer-note">{copy.roster.streamerHiddenNote}</p>
            )}

            <div className="ap-zoom-controls">
              <div className="ap-zoom-group">
                <span className="ap-zoom-group__label">{copy.roster.poseLabel}</span>
                <div className="ap-chip-row">
                  {copy.roster.poses.map((pose) => (
                    <button
                      key={pose.id}
                      type="button"
                      className={`ap-chip ${zoomPoseId === pose.id ? "is-active" : ""}`}
                      onClick={() => setZoomPoseId(pose.id)}
                    >
                      {pose.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ap-zoom-group">
                <span className="ap-zoom-group__label">
                  {inspectRequest.detail.dna.outfits.length} {copy.roster.outfitsUnit}
                </span>
                <div className="ap-zoom-outfits">
                  {inspectRequest.detail.dna.outfits.map((outfit, idx) => {
                    const label = getOutfitName(inspectRequest.entry.roleNum, outfit.id, outfit.name);
                    const active = outfit.id === zoomOutfitId;
                    return (
                      <button
                        key={outfit.id}
                        type="button"
                        className={`ap-outfit-cell ap-outfit-cell--compact ${active ? "is-active" : ""}`}
                        onClick={() => setZoomOutfitId(outfit.id)}
                      >
                        <span className="ap-outfit-cell__order ap-mono">{idx + 1}</span>
                        <PixelSprite
                          role={inspectRequest.detail.dna}
                          outfitId={outfit.id}
                          poseId={0}
                          size={56}
                          eager
                        />
                        <span className="ap-outfit-cell__label">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
