import { SupplyCountdown } from "../components/SupplyCountdown";
import { PackThumbnail, TearablePack } from "../components/PackArtwork";
import { useGyroPreference } from "../shell/GyroContext";
import { useSound } from "../shell/SoundContext";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Dialog,
  FilterChip,
  Heading,
  InlineAlert,
  NumberInput,
  Select,
  Text,
  Toast,
  type CollectibleRarity,
} from "@tcrn/ui-react/approved";
import {
  FIFTEEN_MINUTES_MS,
  FIVE_MINUTES_MS,
  shopPackPrice,
  type PackScopeKind,
  type PackTier,
} from "../engine";
import {
  formatBranchLabel,
  formatPackDisplay,
  resolveCharacterName,
  useI18n,
  type AppPageId,
} from "../i18n";
import { resolvePackVisual } from "../lib";
import type { FactionWalletId, StardustLangCode } from "../lib/content-types";
import { OshiPickDialog } from "../components/OshiPickDialog";
import { useGame } from "../state/GameContext";

const WALLETS: readonly { id: FactionWalletId; dotClass: string }[] = [
  { id: "NIJISANJI", dotClass: "av-bal-dot--nijisanji" },
  { id: "hololive", dotClass: "av-bal-dot--hololive" },
  { id: "VSPO!", dotClass: "av-bal-dot--vspo" },
  { id: "psplive", dotClass: "av-bal-dot--psplive" },
  { id: "繁星", dotClass: "av-bal-dot--stardust" },
];

const PACK_TIERS: readonly PackTier[] = [
  "base",
  "advanced",
  "rare",
  "featured",
  "special",
];

const TIER_PREVIEW_RARITY: Record<PackTier, CollectibleRarity> = {
  base: "n",
  advanced: "r",
  rare: "sr",
  featured: "ssr",
  special: "ur",
};

type MallSubScope =
  | { kind: "faction" }
  | { kind: "branch"; branch: string }
  | { kind: "stardustLang"; lang: StardustLangCode }
  | { kind: "oshi" };

export function ShopPage({ onNavigate }: { onNavigate?: (page: AppPageId) => void }) {
  const { locale, dict } = useI18n();
  const { sfx } = useSound();
  const {
    ready,
    index,
    save,
    rolesByNum,
    claimTimedFree,
    claimFreeSlot,
    redeemPack,
    exchangePoints,
  } = useGame();
  const { controller: gyroController } = useGyroPreference();

  const [selectedWallet, setSelectedWallet] =
    useState<FactionWalletId>("NIJISANJI");
  const [subScope, setSubScope] = useState<MallSubScope>({ kind: "faction" });
  const [oshiRoleNum, setOshiRoleNum] = useState<number | null>(null);
  const [oshiModalOpen, setOshiModalOpen] = useState(false);
  const [redeemTier, setRedeemTier] = useState<PackTier | null>(null);
  const [quantityText, setQuantityText] = useState("1");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemFailed, setRedeemFailed] = useState(false);
  const redeemTrigger = useRef<HTMLButtonElement>(null);
  const redeemInFlight = useRef(false);

  const [exchangeOpen, setExchangeOpen] = useState(false);
  const [exFrom, setExFrom] = useState<FactionWalletId>("NIJISANJI");
  const [exTo, setExTo] = useState<FactionWalletId>("hololive");
  const [exPairsText, setExPairsText] = useState("10");
  const [toastState, setToastState] = useState<{ msg: string; canOpen?: boolean } | null>(null);
  const [poppedKey, setPoppedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!toastState) return;
    const t = window.setTimeout(() => setToastState(null), 4200);
    return () => window.clearTimeout(t);
  }, [toastState]);

  useEffect(() => {
    if (!poppedKey) return;
    const t = window.setTimeout(() => setPoppedKey(null), 620);
    return () => window.clearTimeout(t);
  }, [poppedKey]);


  const branchesForWallet = useMemo(() => {
    if (!index) return [];
    if (selectedWallet === "繁星" || selectedWallet === "psplive") return [];
    const set = new Set<string>();
    for (const r of index.roles) {
      for (const aff of r.affiliations) {
        if (aff.wallet === selectedWallet && aff.branch) {
          set.add(aff.branch);
        }
      }
    }
    return [...set];
  }, [index, selectedWallet]);

  const handleSelectWallet = (wallet: FactionWalletId) => {
    sfx.playUiTap();
    setSelectedWallet(wallet);
    setSubScope({ kind: "faction" });
  };

  const oshiRole = useMemo(
    () => (oshiRoleNum !== null ? rolesByNum.get(oshiRoleNum) ?? null : null),
    [oshiRoleNum, rolesByNum],
  );
  const oshiDisplayName = oshiRole
    ? resolveCharacterName(oshiRole.names, locale)
    : undefined;

  if (!ready || !index || !save) {
    return (
      <Card tone="raised" className="av-section-card">
        <Text size="reading">{dict.pages.shop.subtitle}</Text>
      </Card>
    );
  }

  const walletBalance = save.wallets[selectedWallet];

  const activePackScope: PackScopeKind =
    subScope.kind === "branch"
      ? { type: "branch", wallet: selectedWallet, branch: subScope.branch }
      : subScope.kind === "stardustLang"
        ? { type: "stardustLang", lang: subScope.lang }
        : subScope.kind === "oshi"
          ? { type: "oshi", roleNum: oshiRoleNum ?? 0 }
          : { type: "faction", wallet: selectedWallet };

  const activeVisual = resolvePackVisual("rare", activePackScope, {
    isOshiPick: subScope.kind === "oshi",
    walletHint: selectedWallet,
  });

  const activeSubLabel =
    subScope.kind === "branch"
      ? formatBranchLabel(subScope.branch, locale)
      : subScope.kind === "stardustLang"
        ? dict.packLabels.stardustLangs[subScope.lang]
        : subScope.kind === "oshi"
          ? oshiDisplayName ?? dict.shop.scopeOshiOption
          : null;

  const walletSelectOptions = WALLETS.map((w) => ({
    value: w.id,
    label: `${dict.packLabels.factions[w.id]} (${save.wallets[w.id]})`,
  }));

  const parsedPairs = Math.floor(Number(exPairsText));
  const validPairs = Number.isInteger(parsedPairs) && parsedPairs > 0;
  const exCost = validPairs ? parsedPairs * 2 : 0;
  const sameWalletErr = exFrom === exTo;
  const insufficientExchange = !validPairs || save.wallets[exFrom] < exCost;

  const unitPrice = redeemTier ? shopPackPrice(redeemTier, activePackScope) : 0;
  const maxQuantity = unitPrice ? Math.floor(walletBalance / unitPrice) : 0;
  const quantity = Number(quantityText);
  const wholeQuantity = Number.isSafeInteger(quantity) && quantity > 0;
  const total = unitPrice * quantity;
  const canRedeem = wholeQuantity && Number.isSafeInteger(total) && quantity <= maxQuantity;
  const quantityError = wholeQuantity ? dict.shop.insufficientPoints : dict.shop.redeemWholeNumber;
  const showQuantityError = Boolean(quantityText) && !canRedeem;

  const beginRedeem = (tier: PackTier, trigger: HTMLButtonElement) => {
    if (subScope.kind === "oshi" && oshiRoleNum === null) {
      setOshiModalOpen(true);
      return;
    }
    redeemTrigger.current = trigger;
    setQuantityText("1");
    setRedeemFailed(false);
    setRedeemTier(tier);
  };

  const confirmRedeem = async () => {
    if (!redeemTier || !canRedeem || redeemInFlight.current) return;
    redeemInFlight.current = true;
    setRedeeming(true);
    setRedeemFailed(false);
    try {
      await redeemPack({ wallet: selectedWallet, tier: redeemTier, scope: activePackScope, quantity });
    } catch {
      setRedeemFailed(true);
      return;
    } finally {
      redeemInFlight.current = false;
      setRedeeming(false);
    }
    setRedeemTier(null);
    sfx.playPackAcquire(redeemTier, quantity);
    setPoppedKey(`tile:${redeemTier}`);
    setToastState({ msg: dict.shop.redeemedToast.replace("{count}", String(quantity)), canOpen: true });
  };

  return (
    <div className="av-shop-layout">
      {toastState && (
        <div className="av-floating-toast">
          <Toast
            tone="positive"
            dismissLabel={dict.drawStudio.closeDialog}
            onDismiss={() => setToastState(null)}
          >
            <span className="av-toast-row">
              <span>{toastState.msg}</span>
              {toastState.canOpen && onNavigate && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    sfx.playUiTap();
                    setToastState(null);
                    onNavigate("draw");
                  }}
                >
                  {dict.drawStudio.goOpenNowBtn}
                </Button>
              )}
            </span>
          </Toast>
        </div>
      )}

      {/* Compact Single-Row Points Balance Bar + 2:1 Exchange Modal Trigger */}
      <Card tone="raised">
        <div className="av-balance-bar">
          <div className="av-balance-chips" data-testid="shop-wallet-strip">
            <span className="av-balance-label">
              {dict.shop.balanceShortLabel}
            </span>
            {WALLETS.map((w) => (
              <span key={w.id} className="av-bal-chip">
                <span className={`av-bal-dot ${w.dotClass}`} />
                <span>{dict.packLabels.factions[w.id]}</span>
                <span className="av-bal-num">{save.wallets[w.id]}</span>
              </span>
            ))}
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setExchangeOpen(true)}
          >
            {dict.shop.exchangeModalBtn}
          </Button>
        </div>
      </Card>

      {/* Free Supply Section: 6-Slot FoilPack Grid + Compact Timed Base Refill */}
      <Card tone="raised" className="av-section-card">
        <div className="av-sec-head">
          <div>
            <Heading level={2} visualLevel={3}>
              {dict.shop.marketTitle}
            </Heading>
            <p className="av-sec-sub">
              {dict.shop.marketRefreshIn}{" "}
              <strong className="av-mono">
                <SupplyCountdown until={save.market.lastRefreshedAtMs + FIFTEEN_MINUTES_MS} />
              </strong>
            </p>
          </div>

          <div className="av-timed-bar">
            <Badge tone="neutral">
              {dict.shop.timedTitle} {save.timedBase.pendingBasePacks}/30 ·{" "}
              <SupplyCountdown until={save.timedBase.lastTickAtMs + FIVE_MINUTES_MS} />
            </Badge>
            <Button
              size="sm"
              variant={save.timedBase.pendingBasePacks > 0 ? "primary" : "secondary"}
              className={save.timedBase.pendingBasePacks > 0 ? "av-reward-ready" : undefined}
              disabled={save.timedBase.pendingBasePacks <= 0}
              onClick={async () => {
                const n = await claimTimedFree();
                if (n > 0) {
                  sfx.playPackAcquire("base", n);
                  setToastState({ msg: `${dict.shop.claimedToast} (+${n})`, canOpen: true });
                }
              }}
            >
              {save.timedBase.pendingBasePacks > 0
                ? `${dict.shop.timedClaimBtn} (+${save.timedBase.pendingBasePacks})`
                : dict.shop.timedEmptyBtn}
            </Button>
          </div>
        </div>

        <div className="av-free-slot-grid" data-testid="market-free-slots">
          {save.market.slots.map((slot) => {
            const info = formatPackDisplay(slot.tier, slot.scope, locale, 1);
            const visual = resolvePackVisual(slot.tier, slot.scope, {
              isFree: true,
              walletHint:
                slot.scope.type === "faction" || slot.scope.type === "branch"
                  ? slot.scope.wallet
                  : undefined,
            });
            return (
              <div
                key={slot.slotId}
                className={`av-free-slot ${slot.claimed ? "is-claimed" : ""} ${poppedKey === `slot:${slot.slotId}` ? "is-popped" : ""}`}
              >
                <div className="av-free-slot__thumb">
                  <PackThumbnail rarity={TIER_PREVIEW_RARITY[slot.tier]} visual={visual} display={info} />
                </div>
                <strong className="av-free-slot__title">
                  {info.title} · {info.tierPillLabel} ×1
                </strong>
                <Button
                  size="sm"
                  variant={slot.claimed ? "secondary" : "primary"}
                  disabled={slot.claimed}
                  onClick={async () => {
                    await claimFreeSlot(slot.slotId);
                    sfx.playPackAcquire(slot.tier, 1);
                    setPoppedKey(`slot:${slot.slotId}`);
                    setToastState({ msg: dict.shop.claimedToast, canOpen: true });
                  }}
                >
                  {slot.claimed
                    ? dict.shop.marketClaimedBadge
                    : dict.shop.marketClaimBtn}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 2-Level Faction & Branch Mall */}
      <Card tone="raised" className="av-section-card">
        <div className="av-sec-head">
          <div>
            <Heading level={2} visualLevel={3}>
              {dict.shop.factionMallHeading}
            </Heading>
            <p className="av-sec-sub">
              {dict.packLabels.factions[selectedWallet]}
              {activeSubLabel ? ` · ${activeSubLabel}` : ""} ·{" "}
              {dict.shop.availablePtsLabel}{" "}
              <strong className="av-mono">
                {walletBalance} {dict.shop.priceUnit}
              </strong>
            </p>
          </div>

          {/* Primary level: strictly 5 top-level factions */}
          <div className="av-chip-row" data-testid="shop-faction-primary">
            {WALLETS.map((w) => (
              <FilterChip
                key={w.id}
                variant="primary"
                selected={selectedWallet === w.id}
                onClick={() => handleSelectWallet(w.id)}
              >
                {dict.packLabels.factions[w.id]}
              </FilterChip>
            ))}
          </div>
        </div>

        {/* Secondary level: branches / Stardust ZH-JA-EN / Oshi Pick */}
        <div className="av-branch-subbar" data-testid="shop-faction-secondary">
          <span className="av-branch-subbar__label">
            {dict.shop.subMenuLabel}
          </span>
          <FilterChip
            variant="subtle"
            selected={subScope.kind === "faction"}
            onClick={() => setSubScope({ kind: "faction" })}
          >
            {dict.shop.scopeAllFaction}
          </FilterChip>
          {branchesForWallet.map((b) => (
            <FilterChip
              key={b}
              variant="subtle"
              selected={subScope.kind === "branch" && subScope.branch === b}
              onClick={() => setSubScope({ kind: "branch", branch: b })}
            >
              {formatBranchLabel(b, locale)}
            </FilterChip>
          ))}
          {selectedWallet === "繁星" &&
            (["ZH", "JA", "EN"] as const).map((lang) => (
              <FilterChip
                key={lang}
                variant="subtle"
                selected={
                  subScope.kind === "stardustLang" && subScope.lang === lang
                }
                onClick={() => setSubScope({ kind: "stardustLang", lang })}
              >
                {dict.packLabels.stardustLangs[lang]}
              </FilterChip>
            ))}
          <FilterChip
            variant="subtle"
            selected={subScope.kind === "oshi"}
            onClick={() => setSubScope({ kind: "oshi" })}
          >
            {dict.shop.scopeOshiOption}
          </FilterChip>
        </div>

        {subScope.kind === "oshi" && (
          <div className="av-oshi-bar">
            <Text size="meta">
              {dict.shop.oshiTargetLabel}:{" "}
              {oshiDisplayName ?? dict.drawStudio.selectOshiButton}
            </Text>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setOshiModalOpen(true)}
            >
              {dict.shop.oshiChooseBtn}
            </Button>
          </div>
        )}

        {/* 5-Tier Visual FoilPack Shelf */}
        <div className="av-pack-grid" data-testid="shop-packs-grid">
          {PACK_TIERS.map((tier) => {
            const price = shopPackPrice(tier, activePackScope);
            const packCopy = formatPackDisplay(
              tier,
              activePackScope,
              locale,
              1,
              oshiDisplayName,
            );
            const affordable = walletBalance >= price;
            return (
              <article
                key={tier}
                className={`av-pack-tile ${poppedKey === `tile:${tier}` ? "is-popped" : ""}`}
              >
                <div className="av-pack-tile__thumb">
                  <TearablePack
                    size="fluid"
                    tearable={false}
                    rarity={TIER_PREVIEW_RARITY[tier]}
                    visual={activeVisual}
                    display={packCopy}
                    gyroController={gyroController}
                  />
                </div>
                <div>
                  <strong className="av-pack-tile__name">
                    {packCopy.title} · {packCopy.tierPillLabel}
                  </strong>
                  <span className="av-pack-tile__desc">{packCopy.subtitle}</span>
                </div>
                <Button
                  size="sm"
                  variant={affordable ? "primary" : "secondary"}
                  disabled={!affordable}
                  disabledReason={
                    !affordable ? dict.shop.insufficientPoints : undefined
                  }
                  aria-haspopup="dialog"
                  onClick={(event) => beginRedeem(tier, event.currentTarget)}
                >
                  <span className="av-redeem-label">{price} {dict.shop.priceUnit} · {dict.shop.redeemBtn}</span>
                </Button>
              </article>
            );
          })}
        </div>
      </Card>

      <Dialog
        open={redeemTier !== null}
        onOpenChange={(open) => { if (!open && !redeeming) setRedeemTier(null); }}
        triggerRef={redeemTrigger}
        size="sm"
        className="av-pack-title-text"
        title={redeemTier ? formatPackDisplay(redeemTier, activePackScope, locale, 1, oshiDisplayName).heading : dict.shop.redeemBtn}
        subtitle={`${dict.packLabels.factions[selectedWallet]} · ${dict.shop.availablePtsLabel} ${walletBalance} ${dict.shop.priceUnit}`}
        closeLabel={dict.drawStudio.closeDialog}
      >
        <form className="av-dialog-stack" onSubmit={(event) => { event.preventDefault(); void confirmRedeem(); }}>
          <div className="av-field-col" data-tcrn-field-column="">
            <label htmlFor="shop-pack-quantity">{dict.shop.redeemQuantity}</label>
            <NumberInput
              id="shop-pack-quantity"
              inputMode="numeric"
              min={1}
              max={maxQuantity}
              step={1}
              required
              disabled={redeeming}
              disabledReason={dict.shop.redeemPending}
              aria-invalid={showQuantityError}
              aria-describedby={showQuantityError ? "shop-quantity-error" : undefined}
              value={quantityText}
              onChange={(event) => { setQuantityText(event.target.value); setRedeemFailed(false); }}
            />
          </div>
          <div className="av-balance-bar">
            <strong aria-live="polite">
              {dict.shop.redeemTotal.replace("{total}", wholeQuantity && Number.isSafeInteger(total) ? String(total) : "—")}
            </strong>
            <Button
              type="button" size="sm" variant="secondary" disabled={!maxQuantity || redeeming}
              disabledReason={redeeming ? dict.shop.redeemPending : dict.shop.insufficientPoints}
              onClick={() => { setQuantityText(String(maxQuantity)); setRedeemFailed(false); }}
            >
              {dict.shop.redeemMax.replace("{count}", String(maxQuantity))}
            </Button>
          </div>
          {showQuantityError
            ? <InlineAlert id="shop-quantity-error" tone="warning">{quantityError}</InlineAlert>
            : redeemFailed && <InlineAlert tone="warning">{dict.shop.redeemFailed}</InlineAlert>}
          <div className="av-dialog-actions">
            <Button
              type="submit" variant="primary" disabled={!canRedeem || redeeming}
              disabledReason={redeeming ? dict.shop.redeemPending : quantityError} loading={redeeming}
            >
              {dict.shop.redeemConfirm}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Cross-Faction 2:1 Point Exchange Dialog */}
      <Dialog
        open={exchangeOpen}
        onOpenChange={setExchangeOpen}
        surface="panel"
        size="sm"
        title={dict.shop.exchangeHeading}
        subtitle={dict.shop.exchangeHint}
        closeLabel={dict.drawStudio.closeDialog}
      >
        <div className="av-dialog-stack" data-testid="exchange-dialog-body">
          <div className="av-exchange-grid">
            <div className="av-field-col" data-tcrn-field-column="">
              <Text size="meta">{dict.shop.exchangeFromLabel}</Text>
              <Select
                aria-label={dict.shop.exchangeFromLabel}
                value={exFrom}
                options={walletSelectOptions}
                onChange={(e) =>
                  setExFrom(e.target.value as FactionWalletId)
                }
              />
            </div>
            <div className="av-field-col" data-tcrn-field-column="">
              <Text size="meta">{dict.shop.exchangeToLabel}</Text>
              <Select
                aria-label={dict.shop.exchangeToLabel}
                value={exTo}
                options={walletSelectOptions}
                onChange={(e) => setExTo(e.target.value as FactionWalletId)}
              />
            </div>
          </div>

          <div className="av-field-col" data-tcrn-field-column="">
            <Text size="meta">{dict.shop.exchangePairsLabel}</Text>
            <NumberInput
              aria-label={dict.shop.exchangePairsLabel}
              min={1}
              step={1}
              value={exPairsText}
              onChange={(e) => setExPairsText(e.target.value)}
            />
          </div>

          <div className="av-exchange-preview">
            {dict.shop.exchangePreview
              .replace("{cost}", String(exCost))
              .replace("{gain}", String(validPairs ? parsedPairs : 0))}
          </div>

          {sameWalletErr && (
            <InlineAlert tone="warning">
              {dict.shop.exchangeSameWalletError}
            </InlineAlert>
          )}
          {!sameWalletErr && insufficientExchange && (
            <InlineAlert tone="warning">
              {dict.shop.exchangeInsufficientError}
            </InlineAlert>
          )}

          <div className="av-dialog-actions">
            <Button
              variant="secondary"
              onClick={() => setExchangeOpen(false)}
            >
              {dict.drawStudio.closeDialog}
            </Button>
            <Button
              variant="primary"
              disabled={sameWalletErr || insufficientExchange}
              onClick={async () => {
                if (sameWalletErr || insufficientExchange) return;
                await exchangePoints({
                  from: exFrom,
                  to: exTo,
                  pairs: parsedPairs,
                });
                sfx.playExchange();
                setExchangeOpen(false);
                setToastState({ msg: dict.shop.exchangedToast });
              }}
            >
              {dict.shop.exchangeConfirmBtn}
            </Button>
          </div>
        </div>
      </Dialog>

      <OshiPickDialog
        open={oshiModalOpen}
        onOpenChange={setOshiModalOpen}
        roles={index.roles}
        streamerMode={save.streamerMode}
        initialRoleNum={oshiRoleNum}
        onSelect={(roleNum) => setOshiRoleNum(roleNum)}
      />
    </div>
  );
}
