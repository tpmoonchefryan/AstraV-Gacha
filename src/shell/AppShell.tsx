import { LevelRewardClaim } from "../components/LevelRewardClaim";
import { SupplyCountdown } from "../components/SupplyCountdown";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Badge,
  BottomTabBar,
  Icon,
  IconButton,
  Menu,
  Progress,
  SegmentedNav,
  Toast,
  type IconName,
  type MenuItemDescriptor,
} from "@tcrn/ui-react/approved";
import { FIVE_MINUTES_MS, xpNeededForLevel } from "../engine";
import { useI18n, type AppPageId, type LocaleCode } from "../i18n";
import { useGame } from "../state/GameContext";
import { BrandMark } from "./BrandMark";
import { useSound } from "./SoundContext";
import { useAppTheme } from "./ThemeContext";

const PAGE_ICONS: Record<AppPageId, IconName> = {
  draw: "package",
  shop: "layers",
  collection: "book-open",
  achievements: "shield-check",
  profile: "users",
};

const PAGE_ORDER: readonly AppPageId[] = [
  "draw",
  "shop",
  "collection",
  "achievements",
  "profile",
];

const LOCALE_CHOICES: readonly { locale: LocaleCode; label: string }[] = [
  { locale: "zh", label: "简体中文" },
  { locale: "en", label: "English" },
  { locale: "ja", label: "日本語" },
  { locale: "ko", label: "한국어" },
];

export interface AppShellProps {
  activePage: AppPageId;
  revealing: boolean;
  onSelectPage: (page: AppPageId) => void;
  children: ReactNode;
}

export function AppShell({ activePage, revealing, onSelectPage, children }: AppShellProps) {
  const { locale, bcp47, setLocale, dict } = useI18n();
  const { theme, setTheme } = useAppTheme();
  const { enabled: soundEnabled, toggle: toggleSound, sfx } = useSound();
  const { save, claimTimedFree, markAchievementsSeen } = useGame();
  const [localeOpen, setLocaleOpen] = useState(false);
  const [supplyToast, setSupplyToast] = useState<string | null>(null);
  const localeAnchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!supplyToast) return;
    const t = window.setTimeout(() => setSupplyToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [supplyToast]);

  const totalStock = useMemo(
    () => (save?.inventory ?? []).reduce((sum, item) => sum + item.quantity, 0),
    [save?.inventory],
  );
  const unclaimedFreeSlots = useMemo(
    () => (save?.market.slots ?? []).filter((s) => !s.claimed).length,
    [save?.market.slots],
  );
  const unlocked = save?.achievements.claimedIds.length ?? 0;
  const unread = Math.max(0, unlocked - (save?.achievements.seenCount ?? 0));
  useEffect(() => {
    if (activePage === "achievements" && unread > 0) void markAchievementsSeen(unlocked);
  }, [activePage, unread, unlocked, markAchievementsSeen]);

  const navItems = useMemo(
    () =>
      PAGE_ORDER.map((id) => {
        const count =
          id === "draw"
            ? totalStock
            : id === "shop"
              ? unclaimedFreeSlots
              : id === "achievements" && activePage !== "achievements"
                ? unread
                : 0;
        return {
          id,
          label: dict.nav[id],
          selected: id === activePage,
          icon: <Icon name={PAGE_ICONS[id]} size="sm" decorative />,
          badge: count > 0 ? String(count) : undefined,
        };
      }),
    [
      activePage,
      dict.nav,
      unread,
      totalStock,
      unclaimedFreeSlots,
    ],
  );

  const localeMenuItems = useMemo<MenuItemDescriptor[]>(
    () =>
      LOCALE_CHOICES.map((opt) => ({
        id: opt.locale,
        label: opt.locale === locale ? `✓ ${opt.label}` : opt.label,
        onSelect: () => {
          setLocale(opt.locale);
          setLocaleOpen(false);
        },
      })),
    [locale, setLocale],
  );

  const nextTheme = theme === "dark" ? "light" : "dark";
  const themeLabel =
    theme === "dark" ? dict.header.themeDark : dict.header.themeLight;

  const level = save?.level ?? 1;
  const xp = save?.xp ?? 0;
  const xpNext = xpNeededForLevel(level);
  const drawsToday = save?.daily.drawsToday ?? 0;
  const pendingBase = save?.timedBase.pendingBasePacks ?? 0;
  const luckBonusPct = (((Math.max(1, level) - 1) / 1000) * 0.1).toFixed(3);

  return (
    <div className="av-shell" data-tcrn-theme={theme} data-revealing={revealing}>
      <header className="av-masthead" inert={revealing}>
        <div className="av-masthead__inner">
          <div className="av-masthead__top">
            <div className="av-brand">
              <BrandMark size={26} />
              <span className="av-brand__title">{dict.appName}</span>
            </div>

            <div className="av-hud-strip">
              {save?.streamerMode && (
                <Badge tone="danger" data-testid="hud-streamer-badge">
                  {dict.header.streamerBadge}
                </Badge>
              )}

              <div className="av-hud-chip" data-testid="hud-level-chip">
                <strong className="av-mono">Lv.{level}</strong>
                <div className="av-hud-xp">
                  <span className="av-mono">{dict.header.xpLabel} {xp}/{xpNext}</span>
                  <Progress value={xp} max={xpNext} label={dict.achievements.xpProgressLabel} />
                </div>
              </div>

              <LevelRewardClaim onGoDraw={() => onSelectPage("draw")} />

              {pendingBase > 0 ? (
                <button
                  type="button"
                  className="av-hud-chip av-hud-chip--acc av-hud-chip--btn av-hud-chip--ready"
                  onClick={async () => {
                    const n = await claimTimedFree();
                    if (n > 0) {
                      sfx.playPackAcquire("base", n);
                      setSupplyToast(`${dict.shop.claimedToast} (+${n})`);
                    }
                  }}
                >
                  <span>{dict.header.pendingSupplyBadge}</span>
                  <strong className="av-mono">+{pendingBase}</strong>
                </button>
              ) : (
                <div className="av-hud-chip av-hud-chip--acc">
                  <span>{dict.header.nextSupply}</span>
                  <strong className="av-mono">
                    <SupplyCountdown until={(save?.timedBase.lastTickAtMs ?? Date.now()) + FIVE_MINUTES_MS} />
                  </strong>
                </div>
              )}

            </div>

            <div className="av-header-actions">
              <div ref={localeAnchorRef} className="av-locale-anchor">
                <IconButton
                  ariaLabel={dict.header.localeLabel}
                  aria-expanded={localeOpen}
                  aria-haspopup="menu"
                  iconName="globe-2"
                  variant="quiet"
                  size="sm"
                  onClick={() => setLocaleOpen((prev) => !prev)}
                />
                <Menu
                  items={localeMenuItems}
                  open={localeOpen}
                  label={dict.header.localeLabel}
                  placement="bottom-end"
                  triggerRef={localeAnchorRef}
                  onOpenChange={setLocaleOpen}
                />
              </div>
              <IconButton
                ariaLabel={soundEnabled ? dict.header.soundOn : dict.header.soundOff}
                aria-pressed={soundEnabled}
                icon={
                  <span
                    className={`av-sound-glyph ${soundEnabled ? "" : "av-sound-glyph--off"}`}
                    aria-hidden="true"
                  >
                    ♪
                  </span>
                }
                variant="quiet"
                size="sm"
                data-testid="header-sound-toggle"
                onClick={toggleSound}
              />
              <IconButton
                ariaLabel={themeLabel}
                iconName={theme === "dark" ? "sun" : "moon"}
                variant="quiet"
                size="sm"
                onClick={() => setTheme(nextTheme)}
              />
            </div>
          </div>

          <div className="av-masthead__nav">
            <div className="av-desktop-nav">
              <SegmentedNav
                items={navItems}
                label={dict.navLandmark}
                locale={bcp47}
                onSelect={(id) => onSelectPage(id as AppPageId)}
              />
            </div>

            <div className="av-masthead__stats">
              <span className="av-masthead__daily">
                {dict.header.dailyOpens}{" "}
                <strong className="av-mono">{drawsToday} / 300</strong>
              </span>
              <Badge tone="accent">
                {dict.header.urLuck} +{luckBonusPct}%
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <main className="av-main" id="main-content">
        <div className="av-container">{children}</div>
      </main>

      {supplyToast && (
        <div className="av-floating-toast">
          <Toast
            tone="positive"
            dismissLabel={dict.drawStudio.closeDialog}
            onDismiss={() => setSupplyToast(null)}
          >
            {supplyToast}
          </Toast>
        </div>
      )}

      <div className="av-mobile-nav" inert={revealing}>
        <BottomTabBar
          items={navItems}
          activeId={activePage}
          label={dict.navLandmark}
          sticky={false}
          onSelect={(id) => onSelectPage(id as AppPageId)}
        />
      </div>
    </div>
  );
}
