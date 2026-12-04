import { RoleAlbumCover } from "../components/RoleAlbumCover";
import { useGyroPreference } from "../shell/GyroContext";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Card,
  EmptyState,
  FilterChip,
  Heading,
  InlineAlert,
  RarityBadge,
  SearchInput,
  Select,
  Text,
} from "@tcrn/ui-react/approved";
import type { FrozenCardRecord, Rarity } from "../engine";
import { resolveCharacterName, useI18n, type AppPageId } from "../i18n";
import type {
  CharacterSex,
  FactionWalletId,
  RoleIndexEntry,
} from "../lib/content-types";
import { CardDetailDialog } from "../components/CardDetailDialog";
import { ShareCardDialog } from "../components/ShareCardDialog";
import { toCollectibleRarity, VtuberCard } from "../components/VtuberCard";
import { useGame } from "../state/GameContext";

const RARITY_RANK: Record<Rarity, number> = {
  N: 0,
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 4,
};

const WALLETS: readonly FactionWalletId[] = [
  "NIJISANJI",
  "hololive",
  "VSPO!",
  "psplive",
  "繁星",
];

const RARITIES: readonly Rarity[] = ["UR", "SSR", "SR", "R", "N"];

const firstPages = { roles: 1, cards: 1, album: 1 };
const pageSizes = [10, 20, 50].map(value => ({ value: String(value), label: String(value) }));

interface OwnedRoleGroup {
  role: RoleIndexEntry;
  cards: FrozenCardRecord[];
  maxTier: Rarity;
  maxOverall: number;
  ownedOutfits: Set<number>;
  hasFavorite: boolean;
}

export interface CollectionPageProps {
  onNavigate?: (page: AppPageId) => void;
}

export function CollectionPage({ onNavigate }: CollectionPageProps) {
  const { locale, dict } = useI18n();
  const {
    ready,
    index,
    shared,
    save,
    rolesByNum,
    detailsByRoleNum,
    ensureCardDetail,
    toggleFavorite,
  } = useGame();
  const { controller: gyroController } = useGyroPreference();

  const [viewMode, setViewMode] = useState<"roles" | "cards">("roles");
  const [search, setSearch] = useState("");
  const [walletFilter, setWalletFilter] = useState<string>("");
  const [sexFilter, setSexFilter] = useState<"all" | CharacterSex>("all");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "">("");
  const [multiOutfitOnly, setMultiOutfitOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [pageSize, setPageSize] = useState(20);
  const [pages, setPages] = useState(firstPages);
  const listStart = useRef<HTMLDivElement>(null);
  function updateFilter(change: () => void) {
    setPages(firstPages);
    change();
  }

  const [selectedRoleNum, setSelectedRoleNum] = useState<number | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [zoomSeq, setZoomSeq] = useState<number | null>(null);
  const [shareSeq, setShareSeq] = useState<number | null>(null);

  const ownedGroups = useMemo(() => {
    if (!save) return [];
    const byRole = new Map<number, OwnedRoleGroup>();

    for (const card of save.cards) {
      const role = rolesByNum.get(card.roleNum);
      if (!role) continue;
      let group = byRole.get(card.roleNum);
      if (!group) {
        group = {
          role,
          cards: [],
          maxTier: card.tier,
          maxOverall: card.overall,
          ownedOutfits: new Set<number>(),
          hasFavorite: false,
        };
        byRole.set(card.roleNum, group);
      }
      group.cards.push(card);
      if (RARITY_RANK[card.tier] > RARITY_RANK[group.maxTier]) {
        group.maxTier = card.tier;
      }
      if (card.overall > group.maxOverall) {
        group.maxOverall = card.overall;
      }
      group.ownedOutfits.add(card.outfitIdx);
      if (card.favorite) group.hasFavorite = true;
    }

    const list = [...byRole.values()];
    for (const g of list) {
      g.cards.sort(
        (a, b) =>
          RARITY_RANK[b.tier] - RARITY_RANK[a.tier] ||
          b.overall - a.overall ||
          b.serialSeq - a.serialSeq,
      );
    }

    list.sort(
      (a, b) =>
        RARITY_RANK[b.maxTier] - RARITY_RANK[a.maxTier] ||
        b.maxOverall - a.maxOverall ||
        a.role.roleNum - b.role.roleNum,
    );
    return list;
  }, [rolesByNum, save]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ownedGroups.filter((g) => {
      if (walletFilter && !g.role.wallets.includes(walletFilter as FactionWalletId)) {
        return false;
      }
      if (sexFilter !== "all" && g.role.sex !== sexFilter) {
        return false;
      }
      if (rarityFilter && !g.cards.some((c) => c.tier === rarityFilter)) {
        return false;
      }
      if (multiOutfitOnly && g.role.outfitCount <= 1 && g.ownedOutfits.size <= 1) {
        return false;
      }
      if (favoritesOnly && !g.hasFavorite) {
        return false;
      }
      if (!q) return true;
      return (
        Object.values(g.role.names).some(
          (n) => typeof n === "string" && n.toLowerCase().includes(q),
        ) || g.role.id.toLowerCase().includes(q)
      );
    });
  }, [
    favoritesOnly,
    multiOutfitOnly,
    ownedGroups,
    rarityFilter,
    search,
    sexFilter,
    walletFilter,
  ]);

  const filteredCards = useMemo(() => {
    if (!save) return [];
    const q = search.trim().toLowerCase();
    return save.cards
      .filter((c) => {
        const role = rolesByNum.get(c.roleNum);
        if (!role) return false;
        if (selectedRoleNum !== null && c.roleNum !== selectedRoleNum) {
          return false;
        }
        if (walletFilter && !role.wallets.includes(walletFilter as FactionWalletId)) {
          return false;
        }
        if (sexFilter !== "all" && role.sex !== sexFilter) {
          return false;
        }
        if (rarityFilter && c.tier !== rarityFilter) {
          return false;
        }
        if (favoritesOnly && !c.favorite) {
          return false;
        }
        if (multiOutfitOnly && role.outfitCount <= 1) {
          return false;
        }
        if (!q) return true;
        return (
          Object.values(role.names).some(
            (n) => typeof n === "string" && n.toLowerCase().includes(q),
          ) || role.id.toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          RARITY_RANK[b.tier] - RARITY_RANK[a.tier] ||
          b.overall - a.overall ||
          b.serialSeq - a.serialSeq,
      );
  }, [
    favoritesOnly,
    multiOutfitOnly,
    rarityFilter,
    rolesByNum,
    save,
    search,
    selectedRoleNum,
    sexFilter,
    walletFilter,
  ]);

  const activeGroup = selectedRoleNum === null ? null : ownedGroups.find(g => g.role.roleNum === selectedRoleNum) ?? null;
  const view = activeGroup ? "album" : viewMode;
  const showCardStream = view !== "roles";
  const total = showCardStream ? filteredCards.length : filteredGroups.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(pages[view], pageCount);
  const start = (currentPage - 1) * pageSize;
  const visibleCards = useMemo(() => showCardStream ? filteredCards.slice(start, start + pageSize) : [],
    [showCardStream, filteredCards, start, pageSize]);

  function changePage(page: number, fromBottom = false) {
    setPages(previous => ({ ...previous, [view]: Math.max(1, Math.min(pageCount, page)) }));
    if (fromBottom) {
      listStart.current?.focus({ preventScroll: true });
      listStart.current?.scrollIntoView({ block: "start" });
    }
  }

  useEffect(() => {
    let cancelled = false;
    setDetailError(null);
    const missing = [...new Set(visibleCards.map(c => c.roleNum))].filter(num => !detailsByRoleNum.has(num));
    if (missing.length === 0) return;
    void Promise.all(missing.map(num => ensureCardDetail(num))).catch(err => {
      if (!cancelled) setDetailError((err as Error).message || "Failed to load details");
    });
    return () => { cancelled = true; };
  }, [detailsByRoleNum, ensureCardDetail, visibleCards]);

  if (!ready || !index || !shared || !save) {
    return (
      <Card tone="raised" className="av-section-card">
        <Text size="reading">{dict.pages.collection.subtitle}</Text>
      </Card>
    );
  }

  const urCount = save.cards.filter((c) => c.tier === "UR").length;
  const ssrCount = save.cards.filter((c) => c.tier === "SSR").length;
  const preDebutCount = save.cards.filter((c) => c.debutStage === "pre").length;

  const zoomCard =
    zoomSeq !== null
      ? save.cards.find((c) => c.serialSeq === zoomSeq) ?? null
      : null;
  const zoomRole = zoomCard ? rolesByNum.get(zoomCard.roleNum) ?? null : null;
  const zoomDetail = zoomCard
    ? detailsByRoleNum.get(zoomCard.roleNum) ?? null
    : null;

  const shareCard =
    shareSeq !== null
      ? save.cards.find((c) => c.serialSeq === shareSeq) ?? null
      : null;
  const shareRole = shareCard ? rolesByNum.get(shareCard.roleNum) ?? null : null;
  const shareDetail = shareCard
    ? detailsByRoleNum.get(shareCard.roleNum) ?? null
    : null;

  function navigation(bottom: boolean) {
    return (
      <nav className="av-collection-nav" aria-label={dict.collection.pagination} data-testid={bottom ? "pages-bottom" : "pages-top"}>
        <Button size="sm" disabled={currentPage === 1} onClick={() => changePage(currentPage - 1, bottom)}>
          {dict.collection.previousPage}
        </Button>
        <span aria-live={bottom ? "off" : "polite"} aria-atomic="true">{currentPage} / {pageCount}</span>
        <Button size="sm" disabled={currentPage === pageCount} onClick={() => changePage(currentPage + 1, bottom)}>
          {dict.collection.nextPage}
        </Button>
      </nav>
    );
  }

  return (
    <div className="av-collection-layout">
      {/* 4-Card Summary Strip */}
      <div className="av-stats-strip" data-testid="collection-stats-strip">
        <div className="av-stat-box">
          <div className="av-stat-lbl">{dict.collection.ownedRolesStat}</div>
          <div className="av-stat-val">
            {ownedGroups.length}{" "}
            <span className="av-stat-sub">/ {index.roleCount}</span>
          </div>
        </div>
        <div className="av-stat-box">
          <div className="av-stat-lbl">{dict.collection.ownedCardsStat}</div>
          <div className="av-stat-val">{save.cards.length}</div>
        </div>
        <div className="av-stat-box">
          <div className="av-stat-lbl">{dict.collection.highRarityStat}</div>
          <div className="av-stat-val av-stat-val--warn">
            {urCount} UR · {ssrCount} SSR
          </div>
        </div>
        <div className="av-stat-box">
          <div className="av-stat-lbl">{dict.collection.preDebutStat}</div>
          <div className="av-stat-val">{preDebutCount}</div>
        </div>
      </div>

      {/* Main Collection Section */}
      <Card tone="raised" className="av-section-card">
        <div className="av-sec-head">
          <Heading level={2} visualLevel={3}>
            {activeGroup
              ? `${resolveCharacterName(activeGroup.role.names, locale)} · ${activeGroup.role.branches[0] || activeGroup.role.primaryWallet}`
              : dict.pages.collection.title}
          </Heading>
          <div className="av-chip-row">
            {activeGroup ? (
              <Button
                size="sm"
                variant="primary"
                onClick={() => setSelectedRoleNum(null)}
              >
                {dict.collection.backToRoster}
              </Button>
            ) : (
              <>
                <FilterChip
                  variant="primary"
                  selected={viewMode === "roles"}
                  onClick={() => setViewMode("roles")}
                >
                  {dict.collection.viewByRole}
                </FilterChip>
                <FilterChip
                  variant="primary"
                  selected={viewMode === "cards"}
                  onClick={() => setViewMode("cards")}
                >
                  {dict.collection.viewAllCards}
                </FilterChip>
              </>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="av-field-col" data-tcrn-field-column="">
          <SearchInput
            fill
            shortcut={false}
            value={search}
            aria-label={dict.collection.searchAria}
            placeholder={dict.collection.searchPlaceholder}
            onChange={(e) => updateFilter(() => setSearch(e.target.value))}
          />
        </div>

        <div className="av-chip-row" data-testid="collection-faction-chips">
          <FilterChip
            variant="primary"
            selected={walletFilter === ""}
            onClick={() => updateFilter(() => setWalletFilter(""))}
          >
            {dict.collection.filterAll}
          </FilterChip>
          {WALLETS.map((w) => (
            <FilterChip
              key={w}
              variant="primary"
              selected={walletFilter === w}
              onClick={() => updateFilter(() => setWalletFilter(w))}
            >
              {dict.packLabels.factions[w]}
            </FilterChip>
          ))}
        </div>

        <div className="av-chip-row" data-testid="collection-rarity-chips">
          {(["all", "f", "m"] as const).map((s) => (
            <FilterChip
              key={s}
              variant="subtle"
              selected={sexFilter === s}
              onClick={() => updateFilter(() => setSexFilter(s))}
            >
              {s === "all"
                ? dict.drawStudio.genderAll
                : s === "f"
                  ? dict.drawStudio.genderFemale
                  : dict.drawStudio.genderMale}
            </FilterChip>
          ))}
          {showCardStream && (
            <>
              <FilterChip
                variant="subtle"
                selected={rarityFilter === ""}
                onClick={() => updateFilter(() => setRarityFilter(""))}
              >
                {dict.collection.filterAll}
              </FilterChip>
              {RARITIES.map((r) => (
                <FilterChip
                  key={r}
                  variant="subtle"
                  selected={rarityFilter === r}
                  onClick={() => updateFilter(() => setRarityFilter(r))}
                >
                  {r}
                </FilterChip>
              ))}
            </>
          )}
          <FilterChip
            variant="subtle"
            selected={multiOutfitOnly}
            onClick={() => updateFilter(() => setMultiOutfitOnly((v) => !v))}
          >
            {dict.collection.filterMultiOutfit}
          </FilterChip>
          <FilterChip
            variant="subtle"
            selected={favoritesOnly}
            onClick={() => updateFilter(() => setFavoritesOnly((v) => !v))}
          >
            {dict.collection.filterFavorites}
          </FilterChip>
        </div>

        {detailError && <InlineAlert tone="warning">{detailError}</InlineAlert>}

        <div ref={listStart} tabIndex={-1} className="av-collection-list-start">
          {total > 10 && (
            <div className="av-collection-paging">
              <div className="av-field-col av-collection-size" data-tcrn-field-column="">
                <Text size="meta">{dict.collection.pageSize}</Text>
                <Select aria-label={dict.collection.pageSize} value={String(pageSize)} options={pageSizes}
                  onChange={e => updateFilter(() => setPageSize(Number(e.target.value)))} />
              </div>
              {pageCount > 1 && navigation(false)}
            </div>
          )}
        </div>
        {ownedGroups.length === 0 ? (
          <EmptyState
            title={dict.collection.emptyOwnedTitle}
            description={dict.collection.emptyOwnedDesc}
            action={
              onNavigate ? (
                <Button variant="primary" onClick={() => onNavigate("draw")}>
                  {dict.nav.draw}
                </Button>
              ) : undefined
            }
          />
        ) : showCardStream ? (
          <div className="av-card-stream-grid" data-testid="collection-role-detail">
            {filteredCards.length === 0 ? (
              <EmptyState title={dict.collection.emptyFilteredTitle} />
            ) : (
              visibleCards.map((card) => {
                const role = rolesByNum.get(card.roleNum);
                const detail = detailsByRoleNum.get(card.roleNum);
                if (!role) return null;
                return (
                  <button
                    key={card.serialSeq}
                    type="button"
                    className="av-card-slot-btn av-specimen-card"
                    onClick={() => setZoomSeq(card.serialSeq)}
                  >
                    {detail ? (
                      <VtuberCard
                        card={card}
                        roleIndex={role}
                        detail={detail}
                        shared={shared}
                        size="fluid"
                        flippable={false}
                        gyroController={gyroController}
                        onToggleFavorite={(seq) => void toggleFavorite(seq)}
                      />
                    ) : (
                      <div className="av-specimen-fallback-tile">
                        <RarityBadge
                          rarity={toCollectibleRarity(card.tier)}
                          size="sm"
                        />
                        <Text size="meta" tone="strong">
                          #{String(card.serialSeq).padStart(5, "0")}
                        </Text>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        ) : filteredGroups.length === 0 ? (
          <EmptyState title={dict.collection.emptyFilteredTitle} />
        ) : (
          <div className="av-role-dex-grid" data-testid="collection-roster-grid">
            {filteredGroups.slice(start, start + pageSize).map((group) => {
              const displayName = resolveCharacterName(
                group.role.names,
                locale,
              );
              const sexText =
                group.role.sex === "f"
                  ? dict.drawStudio.genderFemale
                  : dict.drawStudio.genderMale;
              return (
                <button
                  key={group.role.roleNum}
                  type="button"
                  className="av-role-box"
                  onClick={() => {
                    setPages(previous => ({ ...previous, album: 1 }));
                    setSelectedRoleNum(group.role.roleNum);
                  }}
                >
                  <div
                    className={`av-role-avatar av-role-avatar--${toCollectibleRarity(group.maxTier)}`}
                    aria-hidden="true"
                  >
                    <RoleAlbumCover roleNum={group.role.roleNum} ensureDetail={ensureCardDetail} />
                  </div>
                  <div className="av-role-box__body">
                    <div className="av-role-box__head">
                      <span className="av-role-box__name">{displayName}</span>
                      <RarityBadge
                        rarity={toCollectibleRarity(group.maxTier)}
                        size="sm"
                      />
                    </div>
                    <div className="av-role-box__meta">
                      {group.role.branches[0] || group.role.primaryWallet} ·{" "}
                      {sexText}
                    </div>
                    <div className="av-role-box__count">
                      {group.cards.length} {dict.collection.cardsCountUnit} ·{" "}
                      {group.ownedOutfits.size}/{group.role.outfitCount}{" "}
                      {dict.collection.outfitsUnlockedLabel} →
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
        {pageCount > 1 && navigation(true)}
      </Card>

      {/* Unified Darkroom Detail Dialog (270x540 Zoom + Talents + Share) */}
      <CardDetailDialog
        open={zoomSeq !== null}
        onOpenChange={(open) => {
          if (!open) setZoomSeq(null);
        }}
        card={zoomCard}
        roleIndex={zoomRole}
        detail={zoomDetail}
        shared={shared}
        gyroController={gyroController}
        onToggleFavorite={(seq) => void toggleFavorite(seq)}
        onRequestShare={(seq) => setShareSeq(seq)}
      />

      <ShareCardDialog
        open={shareSeq !== null && Boolean(shareCard)}
        onOpenChange={(open) => {
          if (!open) setShareSeq(null);
        }}
        card={shareCard}
        roleIndex={shareRole}
        detail={shareDetail}
        shared={shared}
      />
    </div>
  );
}
