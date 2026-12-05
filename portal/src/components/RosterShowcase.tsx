import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  FilterChip,
  Heading,
  Icon,
  InlineAlert,
  SearchInput,
  Switch,
  Tabs,
  Text,
  type TabItem,
} from "@tcrn/ui-react/approved";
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

  const [zoomOutfitId, setZoomOutfitId] = useState<string>("orig");
  const [zoomPoseId, setZoomPoseId] = useState<number>(0);

  const activeWallet: FactionWalletId = useMemo(
    () => FACTION_TABS.find((t) => t.shard === activeShard)?.wallet ?? "NIJISANJI",
    [activeShard],
  );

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

  const factionTabItems = useMemo<TabItem[]>(
    () =>
      FACTION_TABS.map(({ wallet, shard }) => ({
        id: shard,
        label: (
          <span className="ap-tab-label">
            <span>{copy.roster.factions[wallet]}</span>
            <Badge tone={shard === activeShard ? "accent" : "neutral"} className="ap-mono">
              {factionCounts[wallet]}
            </Badge>
          </span>
        ),
      })),
    [activeShard, copy.roster.factions, factionCounts],
  );

  const factionRoles = useMemo(() => {
    if (!indexManifest) return [];
    return indexManifest.roles.filter((r) => r.primaryWallet === activeWallet);
  }, [indexManifest, activeWallet]);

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

  const detailByRoleNum = useMemo(() => {
    const map = new Map<number, RoleDetailEntry>();
    const pack = shardCache[activeShard];
    if (!pack) return map;
    for (const entry of pack.roles) {
      map.set(entry.roleNum, entry);
    }
    return map;
  }, [shardCache, activeShard]);

  useEffect(() => {
    setSelectedBranch("__all__");
    setPage(1);
  }, [activeShard]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedBranch, multiOutfitOnly, streamerMode]);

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

  useEffect(() => {
    if (!inspectRequest) return;
    setZoomOutfitId(inspectRequest.initialOutfitId ?? inspectRequest.detail.dna.outfits[0]?.id ?? "orig");
    setZoomPoseId(0);
  }, [inspectRequest]);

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

  const showingLabel = copy.roster.showingCount
    .replace("{shown}", String(filteredRoles.length))
    .replace("{total}", String(factionRoles.length));
  const pageLabel = copy.roster.pageStatus
    .replace("{page}", String(safePage))
    .replace("{totalPages}", String(totalPages));

  const isShardLoading = loadingShard === activeShard && !shardCache[activeShard];

  return (
    <section id="roster" className="ap-section ap-section--band" aria-labelledby="roster-heading">
      <div className="ap-container ap-section-stack">
        <div className="ap-section-head">
          <Text variant="caps">{copy.roster.eyebrow}</Text>
          <h2 id="roster-heading" className="ap-section-title">
            {copy.roster.heading}
          </h2>
          <Text size="reading">{copy.roster.lead}</Text>
          <Text size="meta" tone="strong">
            {copy.roster.orderNote}
          </Text>
        </div>

        <div className="ap-tabs-wrap">
          <Tabs
            items={factionTabItems}
            selectedId={activeShard}
            onSelect={(id) => onSelectShard(id as FactionShardId)}
            label={copy.roster.heading}
          >
          <div className="ap-roster-panel">
            <Card tone="quiet" className="ap-roster-controls">
              <div className="ap-roster-toolbar">
                <search className="ap-roster-search">
                  <SearchInput
                    id="roster-search"
                    fill
                    shortcut={false}
                    aria-label={copy.roster.searchLabel}
                    placeholder={copy.roster.searchPlaceholder}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setHighlightedRoleId(null);
                    }}
                  />
                </search>

                <div className="ap-roster-switches">
                  <Switch
                    checked={multiOutfitOnly}
                    label={copy.roster.multiOutfitOnly}
                    onChange={(e) => setMultiOutfitOnly(e.target.checked)}
                  />
                  <Switch
                    checked={streamerMode}
                    label={copy.roster.streamerModeLabel}
                    onChange={(e) => setStreamerMode(e.target.checked)}
                  />
                </div>
              </div>

              {availableBranches.length > 1 && (
                <div className="ap-chip-row" role="group" aria-label={copy.roster.allBranches}>
                  <FilterChip
                    variant="subtle"
                    selected={selectedBranch === "__all__"}
                    onClick={() => setSelectedBranch("__all__")}
                  >
                    {copy.roster.allBranches}
                  </FilterChip>
                  {availableBranches.map(({ branch, count }) => (
                    <FilterChip
                      key={branch}
                      variant="subtle"
                      selected={selectedBranch === branch}
                      onClick={() => setSelectedBranch(branch)}
                    >
                      <span>{branch}</span>
                      <span className="ap-mono">({count})</span>
                    </FilterChip>
                  ))}
                </div>
              )}

              <div className="ap-roster-meta-row">
                <Text size="meta" tone="strong">
                  {showingLabel}
                </Text>
                <Text size="meta">{copy.roster.inspectHint}</Text>
              </div>
            </Card>

            {isShardLoading ? (
              <EmptyState title={copy.roster.loadingShard} />
            ) : pageRoles.length === 0 ? (
              <EmptyState title={copy.roster.emptyResult} />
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
                    <Card
                      key={role.id}
                      tone="raised"
                      className={`ap-role-card ${deferClass} ${isHighlighted ? "is-highlighted" : ""}`}
                    >
                      <div className="ap-role-card__head">
                        <div className="ap-role-card__identity">
                          <Text size="caption" className="ap-mono">
                            #{String(role.roleNum).padStart(3, "0")}
                          </Text>
                          <div className="ap-role-card__names">
                            <Heading level={3} visualLevel={4}>
                              {primaryName}
                            </Heading>
                            {secondaryName && <Text size="caption">{secondaryName}</Text>}
                          </div>
                        </div>

                        <div className="ap-role-card__badges">
                          {role.branches[0] && <Badge tone="neutral">{role.branches[0]}</Badge>}
                          <Badge tone="accent" className="ap-mono">
                            {role.outfitCount} {copy.roster.outfitsUnit}
                          </Badge>
                        </div>
                      </div>

                      {/* Neutral Streamer Mode notice ONLY — never expose sensitive reasons */}
                      {role.isSensitive && !streamerMode && (
                        <InlineAlert tone="warning">{copy.roster.streamerHiddenNote}</InlineAlert>
                      )}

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
                    </Card>
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <nav className="ap-pagination" aria-label={pageLabel}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    document.getElementById("roster")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  <Icon name="chevron-left" size="sm" decorative />
                  {copy.roster.prevPage}
                </Button>
                <Text size="meta" tone="strong" className="ap-mono ap-pagination__status">
                  {pageLabel}
                </Text>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    document.getElementById("roster")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  {copy.roster.nextPage}
                  <Icon name="chevron-right" size="sm" decorative />
                </Button>
              </nav>
            )}
          </div>
        </Tabs>
        </div>
      </div>

      {/* DS Stage Dialog for Pixel Zoom Inspector */}
      <Dialog
        open={Boolean(inspectRequest)}
        onOpenChange={(open) => {
          if (!open) onInspectRole(null);
        }}
        surface="stage"
        size="md"
        title={
          inspectRequest
            ? formatRoleDisplayName(inspectRequest.entry.names, locale)
            : copy.roster.zoomTitle
        }
        subtitle={
          inspectRequest
            ? [
                `${copy.roster.zoomTitle} · #${String(inspectRequest.entry.roleNum).padStart(3, "0")}`,
                formatRoleSecondaryName(inspectRequest.entry.names, locale),
              ]
                .filter(Boolean)
                .join(" · ")
            : undefined
        }
        closeLabel={copy.roster.close}
      >
        {inspectRequest && (
          <div className="ap-zoom-body" data-testid="portal-zoom-dialog">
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
              <InlineAlert tone="warning">{copy.roster.streamerHiddenNote}</InlineAlert>
            )}

            <div className="ap-zoom-group">
              <Text size="caption">{copy.roster.poseLabel}</Text>
              <div className="ap-chip-row">
                {copy.roster.poses.map((pose) => (
                  <FilterChip
                    key={pose.id}
                    variant="subtle"
                    selected={zoomPoseId === pose.id}
                    onClick={() => setZoomPoseId(pose.id)}
                  >
                    {pose.label}
                  </FilterChip>
                ))}
              </div>
            </div>

            <div className="ap-zoom-group">
              <Text size="caption">
                {inspectRequest.detail.dna.outfits.length} {copy.roster.outfitsUnit}
              </Text>
              <div className="ap-zoom-outfits">
                {inspectRequest.detail.dna.outfits.map((outfit, idx) => {
                  const label = getOutfitName(inspectRequest.entry.roleNum, outfit.id, outfit.name);
                  const active = outfit.id === zoomOutfitId;
                  return (
                    <button
                      key={outfit.id}
                      type="button"
                      className={`ap-outfit-cell ap-outfit-cell--stage ${active ? "is-active" : ""}`}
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
        )}
      </Dialog>
    </section>
  );
}
