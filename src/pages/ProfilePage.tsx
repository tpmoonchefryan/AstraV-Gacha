import { omitEmptyCutInCaption, visualOnlyCutIn } from "../components/reveal-effects";
import { useGyroPreference } from "../shell/GyroContext";
import { useSound } from "../shell/SoundContext";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  ClipboardCopyButton,
  CollectibleStage,
  FilterChip,
  FoilPack,
  Heading,
  InlineAlert,
  Progress,
  Switch,
  Text,
  Textarea,
  Toast,
  type CollectibleRarity,
  type CollectibleStageHandle,
} from "@tcrn/ui-react/approved";
import type { FrozenCardRecord } from "../engine";
import { formatEnvelopeCopy, useI18n } from "../i18n";
import type {
  FactionShardId,
  FactionWalletId,
  LocaleCode,
  RoleDetailEntry,
  RoleIndexEntry,
} from "../lib/content-types";
import { toCollectibleRarity, VtuberCard } from "../components/VtuberCard";
import {
  GAME_COMMUNITY_LINKS,
  getActiveRoleChannelUrl,
  getPortalProposalUrl,
} from "../lib/role-channels";
import { useAppTheme } from "../shell/ThemeContext";
import { useGame } from "../state/GameContext";

const SHARD_ROWS: readonly { shard: FactionShardId; wallet: FactionWalletId }[] =
  [
    { shard: "nijisanji", wallet: "NIJISANJI" },
    { shard: "hololive", wallet: "hololive" },
    { shard: "vspo", wallet: "VSPO!" },
    { shard: "psplive", wallet: "psplive" },
    { shard: "stardust", wallet: "繁星" },
  ];

const LOCALES: readonly { code: LocaleCode; label: string }[] = [
  { code: "zh", label: "中文" },
  { code: "en", label: "English" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
];

interface GiftEnvelopeSession {
  code: string;
  draft: Omit<FrozenCardRecord, "serialSeq">;
  roleIndex: RoleIndexEntry;
  detail: RoleDetailEntry;
  claimedCard: FrozenCardRecord | null;
}

export function ProfilePage() {
  const { locale, bcp47, setLocale, dict } = useI18n();
  const { theme, setTheme } = useAppTheme();
  const {
    ready,
    index,
    shared,
    save,
    hasBackup,
    offlineReadiness,
    setStreamerMode,
    exportJson,
    exportCompressed,
    importSave,
    restoreBackup,
    previewGiftCode,
    claimGiftCard,
    refreshOfflineReadiness,
    downloadOfflineScope,
    toggleFavorite,
  } = useGame();

  useEffect(() => {
    if (ready) {
      void refreshOfflineReadiness();
    }
  }, [ready, refreshOfflineReadiness]);

  const stageRef = useRef<CollectibleStageHandle | null>(null);
  const envelopeRef = useRef<{ triggerAutoTear: () => void } | null>(null);
  const { controller: gyroController, preferred, setPreferred, supported, denied } = useGyroPreference();
  const { enabled: soundEnabled, setEnabled: setSoundEnabled, sfx } = useSound();

  const [giftCodeInput, setGiftCodeInput] = useState("");
  const [giftError, setGiftError] = useState<string | null>(null);
  const [giftSession, setGiftSession] = useState<GiftEnvelopeSession | null>(
    null,
  );

  const [exportPayload, setExportPayload] = useState("");
  const [exportState, setExportState] = useState<"idle" | "generating" | "error">("idle");
  const [importInput, setImportInput] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);

  const [busyOfflineKey, setBusyOfflineKey] = useState<string | null>(null);
  const [offlineMsg, setOfflineMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const envCopy = useMemo(() => formatEnvelopeCopy(locale), [locale]);

  async function handleExport(format: "json" | "compressed") {
    setExportPayload("");
    setExportState(format === "compressed" ? "generating" : "idle");
    try {
      setExportPayload(format === "compressed" ? await exportCompressed() : exportJson());
      setExportState("idle");
    } catch {
      setExportState("error");
    }
  }

  useEffect(() => {
    if (!giftSession) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setGiftSession(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [giftSession]);

  const handlePrepareGift = async () => {
    setGiftError(null);
    const res = await previewGiftCode(giftCodeInput);
    if (!res.ok) {
      if (res.reason === "DAILY_LIMIT") {
        setGiftError(dict.profile.giftDailyLimitError);
      } else if (res.reason === "ALREADY_CLAIMED") {
        setGiftError(dict.profile.giftDuplicateError);
      } else if (res.reason === "NETWORK_ERROR") {
        setGiftError(res.message ?? dict.profile.offlineErrorToast);
      } else {
        setGiftError(dict.profile.giftInvalidCodeError);
      }
      return;
    }
    setGiftSession({
      code: giftCodeInput.trim(),
      draft: res.draft,
      roleIndex: res.roleIndex,
      detail: res.detail,
      claimedCard: null,
    });
  };

  const handleTearEnvelopeComplete = useCallback(async () => {
    if (!giftSession || giftSession.claimedCard) return;
    const claimed = await claimGiftCard(giftSession.code, giftSession.draft);
    if (!claimed) return;
    const lower: CollectibleRarity = toCollectibleRarity(claimed.tier);
    sfx.playTearSnap(lower);
    sfx.playReveal(claimed.tier);
    stageRef.current?.triggerTearSlash(lower);
    stageRef.current?.fireParticles(lower, 0.38, "burst");
    if (
      claimed.tier === "SR" ||
      claimed.tier === "SSR" ||
      claimed.tier === "UR"
    ) {
      stageRef.current?.triggerBurst(lower);
      stageRef.current?.playCutIn(lower, visualOnlyCutIn);
    }
    setGiftSession((prev) => (prev ? { ...prev, claimedCard: claimed } : null));
    setGiftCodeInput("");
    setToastMsg(dict.profile.giftClaimedSuccess);
  }, [
    claimGiftCard,
    dict.profile.giftClaimedSuccess,
    giftSession,
    sfx,
  ]);

  if (!ready || !index || !shared || !save) {
    return (
      <Card tone="raised" className="av-section-card">
        <Text size="reading">{dict.pages.profile.subtitle}</Text>
      </Card>
    );
  }

  const todayKey = new Date().toISOString().slice(0, 10);
  const giftsToday =
    save.giftClaimsToday.dateKey === todayKey ? save.giftClaimsToday.count : 0;

  const allReadiness = offlineReadiness.all;
  const allLoadedKb = Math.round((allReadiness?.bytesLoaded ?? 0) / 1024);
  const allTotalKb = Math.max(
    1,
    Math.round((allReadiness?.bytesTotal ?? 1) / 1024),
  );

  const liveGiftCard = giftSession?.claimedCard
    ? save.cards.find((c) => c.serialSeq === giftSession.claimedCard!.serialSeq) ??
      giftSession.claimedCard
    : null;
  const giftChannelUrl = giftSession
    ? getActiveRoleChannelUrl(giftSession.roleIndex.id, giftSession.detail.dna.status)
    : null;

  return (
    <div className="av-profile-layout">
      {toastMsg && (
        <div className="av-floating-toast">
          <Toast
            tone="positive"
            dismissLabel={dict.drawStudio.closeDialog}
            onDismiss={() => setToastMsg(null)}
          >
            {toastMsg}
          </Toast>
        </div>
      )}

      {/* 1. Preferences & Streamer Mode (Topmost per acceptance workbench) */}
      <Card
        tone="raised"
        className="av-section-card"
        data-testid="profile-preferences"
      >
        <div className="av-sec-head">
          <Heading level={2} visualLevel={3}>
            {dict.profile.preferencesTitle}
          </Heading>
        </div>

        <div className="av-toggle-row">
          <Switch
            checked={save.streamerMode}
            label={dict.streamerMode.title}
            description={dict.streamerMode.description}
            onChange={(e) => void setStreamerMode(e.target.checked)}
          />
        </div>

        <div className="av-toggle-row" data-testid="gyro-preference">
          <Switch
            checked={preferred}
            label={dict.drawStudio.gyroPreference}
            description={preferred && !supported ? dict.drawStudio.gyroUnsupported : preferred && denied ? dict.drawStudio.gyroDenied : undefined}
            onChange={(event) => setPreferred(event.target.checked)}
          />
        </div>

        <div className="av-toggle-row" data-testid="sound-preference">
          <Switch
            checked={soundEnabled}
            label={dict.profile.soundPreference}
            onChange={(event) => setSoundEnabled(event.target.checked)}
          />
        </div>

        <div className="av-pref-subrow">
          <div className="av-chip-row">
            <Text size="meta">{dict.profile.languageSectionLabel}</Text>
            {LOCALES.map((item) => (
              <FilterChip
                key={item.code}
                variant="subtle"
                selected={locale === item.code}
                onClick={() => setLocale(item.code)}
              >
                {item.label}
              </FilterChip>
            ))}
          </div>

          <div className="av-chip-row">
            <Text size="meta">{dict.profile.themeSectionLabel}</Text>
            <FilterChip
              variant="subtle"
              selected={theme === "light"}
              onClick={() => setTheme("light")}
            >
              {dict.profile.themeLightBtn}
            </FilterChip>
            <FilterChip
              variant="subtle"
              selected={theme === "dark"}
              onClick={() => setTheme("dark")}
            >
              {dict.profile.themeDarkBtn}
            </FilterChip>
          </div>
        </div>
      </Card>

      {/* Open Source Repository & Community VTuber Proposal */}
      <Card
        tone="raised"
        className="av-section-card"
        data-testid="profile-community"
      >
        <div className="av-sec-head">
          <div>
            <Heading level={2} visualLevel={3}>
              {dict.profile.communityTitle}
            </Heading>
            <p className="av-sec-sub">{dict.profile.communityDesc}</p>
          </div>
        </div>

        <div className="av-community-actions">
          <a
            href={GAME_COMMUNITY_LINKS.githubRepo}
            target="_blank"
            rel="noopener noreferrer"
            className="av-community-github-badge"
            data-testid="profile-github-badge"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11.02 11.02 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.07.79 2.16 0 1.56-.01 2.82-.01 3.2 0 .31.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
            </svg>
            <span>{dict.profile.githubRepoBtn}</span>
            <span className="av-community-badge-tag av-mono">AstraV-Gacha</span>
            <span aria-hidden="true">↗</span>
          </a>

          <a
            href={getPortalProposalUrl(locale)}
            target="_blank"
            rel="noopener noreferrer"
            className="av-community-propose-btn"
            data-testid="profile-propose-btn"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>{dict.profile.proposeVtuberBtn}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </Card>

      {/* 2. Two-Column Row: Friend Gift Envelope + Local Save Migration */}
      <div className="av-two-col">
        <Card tone="raised" className="av-section-card">
          <div className="av-sec-head">
            <div>
              <Heading level={2} visualLevel={3}>
                {dict.profile.giftSectionTitle}
              </Heading>
              <p className="av-sec-sub">{dict.profile.giftSectionDesc}</p>
            </div>
            <Badge tone="accent">
              {dict.profile.giftDailyLimitLabel}: {giftsToday}/5
            </Badge>
          </div>

          <div className="av-field-col" data-tcrn-field-column="">
            <Textarea
              aria-label={dict.profile.giftInputLabel}
              placeholder={dict.profile.giftInputPlaceholder}
              rows={2}
              value={giftCodeInput}
              onChange={(e) => setGiftCodeInput(e.target.value)}
            />
          </div>

          {giftError && <InlineAlert tone="warning">{giftError}</InlineAlert>}

          <div className="av-chip-row">
            <Button
              variant="primary"
              disabled={!giftCodeInput.trim() || giftsToday >= 5}
              onClick={() => void handlePrepareGift()}
            >
              {dict.profile.giftOpenStageBtn}
            </Button>
          </div>
        </Card>

        <Card tone="raised" className="av-section-card">
          <div className="av-sec-head">
            <div>
              <Heading level={2} visualLevel={3}>
                {dict.profile.migrationSectionTitle}
              </Heading>
              <p className="av-sec-sub">{dict.profile.migrationSectionDesc}</p>
            </div>
            {hasBackup ? (
              <Badge tone="positive">{dict.profile.backupReadyBadge}</Badge>
            ) : (
              <Text size="meta">{dict.profile.backupEmptyHint}</Text>
            )}
          </div>

          <div className="av-chip-row">
            <Button
              size="sm"
              variant="secondary"
              disabled={exportState === "generating"}
              onClick={() => handleExport("json")}
            >
              {dict.profile.exportJsonBtn}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={exportState === "generating"}
              disabled={exportState === "generating"}
              onClick={() => handleExport("compressed")}
            >
              {exportState === "generating" ? dict.profile.exportGenerating : dict.profile.exportCompressedBtn}
            </Button>
            {exportPayload && (
              <ClipboardCopyButton
                text={exportPayload}
                locale={bcp47}
                ariaLabel={dict.profile.copySaveAria}
                variant="secondary"
              />
            )}
          </div>

          {exportState === "error" && <InlineAlert tone="danger">{dict.profile.exportError}</InlineAlert>}
          {exportPayload && (
            <div className="av-field-col" data-tcrn-field-column="">
              <Textarea
                readOnly
                aria-label={dict.profile.migrationSectionTitle}
                rows={3}
                value={exportPayload}
              />
            </div>
          )}

          <div className="av-field-col" data-tcrn-field-column="">
            <Text size="meta">{dict.profile.importInputLabel}</Text>
            <Textarea
              aria-label={dict.profile.importInputLabel}
              placeholder={dict.profile.importPlaceholder}
              rows={3}
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
            />
          </div>

          {saveError && <InlineAlert tone="danger">{saveError}</InlineAlert>}

          <div className="av-chip-row">
            <Button
              size="sm"
              variant="primary"
              disabled={!importInput.trim()}
              onClick={async () => {
                setSaveError(null);
                try {
                  await importSave(importInput);
                  setImportInput("");
                  setToastMsg(dict.profile.importSuccessToast);
                } catch (err) {
                  setSaveError(
                    `${dict.profile.importErrorPrefix}${(err as Error).message}`,
                  );
                }
              }}
            >
              {dict.profile.importOverwriteBtn}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!hasBackup}
              onClick={async () => {
                setSaveError(null);
                try {
                  await restoreBackup();
                  setToastMsg(dict.profile.restoreSuccessToast);
                } catch (err) {
                  setSaveError(
                    `${dict.profile.importErrorPrefix}${(err as Error).message}`,
                  );
                }
              }}
            >
              {dict.profile.restoreBackupBtn}
            </Button>
          </div>
        </Card>
      </div>

      {/* 3. Offline Content Packs Management */}
      <Card
        tone="raised"
        className="av-section-card"
        data-testid="offline-packs-panel"
      >
        <div className="av-sec-head">
          <div>
            <Heading level={2} visualLevel={3}>
              {dict.offline.panelTitle}
            </Heading>
            <p className="av-sec-sub">
              {dict.profile.offlineAllLabel}: {allLoadedKb} / {allTotalKb}{" "}
              {dict.profile.offlineSizeUnit}
            </p>
          </div>
          <div className="av-chip-row">
            <Badge tone={allReadiness?.ready ? "positive" : "neutral"}>
              {allReadiness?.ready
                ? dict.offline.readyBadge
                : dict.offline.missingBadge}
            </Badge>
            <Button
              size="sm"
              variant="primary"
              loading={busyOfflineKey === "all"}
              onClick={async () => {
                setOfflineMsg(null);
                setBusyOfflineKey("all");
                const res = await downloadOfflineScope({ kind: "all" });
                setBusyOfflineKey(null);
                if (!res.ok) {
                  setOfflineMsg(
                    `${dict.profile.offlineErrorToast}: ${res.message}`,
                  );
                } else {
                  setToastMsg(dict.offline.readyBadge);
                }
              }}
            >
              {dict.offline.downloadAll}
            </Button>
          </div>
        </div>

        <Progress
          value={allLoadedKb}
          max={allTotalKb}
          label={dict.offline.panelTitle}
        />

        {offlineMsg && <InlineAlert tone="warning">{offlineMsg}</InlineAlert>}

        <div className="av-offline-shard-list">
          {SHARD_ROWS.map(({ shard, wallet }) => {
            const info = index.shards[shard];
            const rd = offlineReadiness[shard];
            const kb = Math.round(info.bytes / 1024);
            const isReady = Boolean(rd?.ready);
            return (
              <div key={shard} className="av-offline-shard-row">
                <div className="av-chip-row">
                  <Text size="reading" tone="strong">
                    {dict.packLabels.factions[wallet]}
                  </Text>
                  <Text size="meta">
                    {kb} {dict.profile.offlineSizeUnit}
                  </Text>
                  <Badge tone={isReady ? "positive" : "neutral"}>
                    {isReady
                      ? dict.offline.readyBadge
                      : dict.offline.missingBadge}
                  </Badge>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busyOfflineKey === shard}
                  onClick={async () => {
                    setOfflineMsg(null);
                    setBusyOfflineKey(shard);
                    const res = await downloadOfflineScope({
                      kind: "shard",
                      shard,
                    });
                    setBusyOfflineKey(null);
                    if (!res.ok) {
                      setOfflineMsg(
                        `${dict.profile.offlineErrorToast}: ${res.message}`,
                      );
                    } else {
                      setToastMsg(dict.offline.readyBadge);
                    }
                  }}
                >
                  {dict.profile.offlineShardDownloadBtn}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Fullscreen Wax-Sealed Star Envelope Stage */}
      {giftSession && (
        <CollectibleStage
          ref={stageRef}
          onAnimationStart={omitEmptyCutInCaption}
          presentation="fullscreen"
          eyebrow={envCopy.eyebrow}
          title={envCopy.title}
          ambientRarity={
            liveGiftCard ? toCollectibleRarity(liveGiftCard.tier) : "sr"
          }
          actions={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setGiftSession(null)}
            >
              {dict.drawStudio.backBtn}
            </Button>
          }
        >
          {!liveGiftCard ? (
            <div className="av-pack-stage-body" data-testid="gift-envelope-stage">
              <FoilPack
                ref={envelopeRef}
                variant="envelope"
                size="md"
                rarity="sr"
                crest="crown"
                eyebrow={envCopy.eyebrow}
                title={envCopy.title}
                countLabel={dict.drawStudio.packCountSingle}
                hintText={dict.profile.giftStageHint}
                tearLabel={envCopy.tearLabel}
                tearable
                onTearSpark={(p) => {
                  sfx.playTearTick(p);
                  stageRef.current?.emitTearSpark(p, "sr");
                }}
                onTearComplete={() => void handleTearEnvelopeComplete()}
                gyroController={gyroController}
              />
              <Button
                variant="primary"
                size="lg"
                onClick={() => envelopeRef.current?.triggerAutoTear()}
              >
                {dict.profile.giftTearBtn}
              </Button>
            </div>
          ) : (
            <div className="av-single-reveal" data-testid="gift-revealed-card">
              <VtuberCard
                card={liveGiftCard}
                roleIndex={giftSession.roleIndex}
                detail={giftSession.detail}
                shared={shared}
                size="lg"
                flippable
                urSpin={liveGiftCard.tier === "UR"}
                showSweep
                gyroController={gyroController}
                onToggleFavorite={(seq) => {
                  sfx.playFavorite(!liveGiftCard.favorite);
                  void toggleFavorite(seq);
                }}
              />
              <div className="av-reveal-actions">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setGiftSession(null)}
                >
                  {dict.drawStudio.collectDoneBtn}
                </Button>
                {giftChannelUrl && (
                  <a
                    href={giftChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="av-stage-link-btn av-stage-link-btn--sm"
                    data-testid="go-to-channel-link"
                  >
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                    <span>{dict.collection.goToChannelBtn}</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </CollectibleStage>
      )}
    </div>
  );
}
