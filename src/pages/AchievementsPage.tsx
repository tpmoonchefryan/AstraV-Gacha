import { useMemo, useState } from "react";
import {
  Badge,
  Card,
  FilterChip,
  Heading,
  Progress,
  Text,
} from "@tcrn/ui-react/approved";
import {
  buildAchievementCatalog,
  savedAchievementId,
  ACHIEVEMENT_XP_BY_TIER,
  type AchievementDefinition,
  type AchievementTier,
  type Rarity,
} from "../engine";
import { formatAchievementCopy, useI18n } from "../i18n";
import type { FactionWalletId } from "../lib/content-types";
import { useGame } from "../state/GameContext";

const TIERS: readonly AchievementTier[] = [
  "beginner",
  "intermediate",
  "master",
  "legend",
];

function computeCurrentMetric(
  def: AchievementDefinition,
  stats: {
    draws: number;
    uniqueRoles: number;
    factions: number;
    rarityCounts: Record<Rarity, number>;
    extraOutfits: number;
    statTriggers: number;
    perfectStat: number;
    level: number;
  },
): number {
  switch (def.category) {
    case "draws":
      return stats.draws;
    case "uniqueRoles":
      return stats.uniqueRoles;
    case "factions":
      return stats.factions;
    case "rarity":
      return stats.rarityCounts[def.rarityTarget ?? "N"];
    case "extraOutfits":
      return stats.extraOutfits;
    case "statTriggers":
      return stats.statTriggers;
    case "perfectStat":
      return stats.perfectStat;
    case "level":
      return stats.level;
  }
}

export function AchievementsPage() {
  const { locale, dict } = useI18n();
  const { ready, save, rolesByNum } = useGame();
  const [tierFilter, setTierFilter] = useState<AchievementTier | "all">("all");

  const catalog = useMemo(() => buildAchievementCatalog(rolesByNum.size), [rolesByNum]);
  const progressStats = useMemo(() => {
    const empty = {
      draws: 0,
      uniqueRoles: 0,
      factions: 0,
      rarityCounts: {
        N: 0,
        R: 0,
        SR: 0,
        SSR: 0,
        UR: 0,
      } as Record<Rarity, number>,
      extraOutfits: 0,
      statTriggers: 0,
      perfectStat: 0,
      level: 1,
    };
    if (!save) return empty;
    const roles = new Set<number>();
    const factions = new Set<FactionWalletId>();
    const triggered = new Set<number>();
    let extraOutfits = 0;
    let perfectStat = 0;

    for (const c of save.cards) {
      if (rolesByNum.has(c.roleNum)) roles.add(c.roleNum);
      const w = c.creditedWallet ?? rolesByNum.get(c.roleNum)?.primaryWallet;
      if (w) factions.add(w);
      empty.rarityCounts[c.tier] += 1;
      if (c.outfitIdx > 0) extraOutfits += 1;
      for (const tid of c.statTriggerTalentIds ?? []) triggered.add(tid);
      if (c.stats.some((v) => v === 100)) perfectStat += 1;
    }
    return {
      draws: save.cards.length,
      uniqueRoles: roles.size,
      factions: factions.size,
      rarityCounts: empty.rarityCounts,
      extraOutfits,
      statTriggers: triggered.size,
      perfectStat,
      level: save.level,
    };
  }, [rolesByNum, save]);

  if (!ready || !save) {
    return (
      <Card tone="raised" className="av-section-card">
        <Text size="reading">{dict.pages.achievements.subtitle}</Text>
      </Card>
    );
  }

  const claimedSet = new Set(save.achievements.claimedIds.map(savedAchievementId));
  const earnedXp = catalog.filter((d) =>
    claimedSet.has(d.id),
  ).reduce((sum, d) => sum + ACHIEVEMENT_XP_BY_TIER[d.tier], 0);
  const visibleCatalog = catalog.filter(
    (def) => tierFilter === "all" || def.tier === tierFilter,
  );

  return (
    <div className="av-achievements-layout">
      {/* 4-Card Summary Strip */}
      <div className="av-stats-strip" data-testid="achievements-stats-strip">
        <div className="av-stat-box">
          <div className="av-stat-lbl">{dict.achievements.doneStatLabel}</div>
          <div className="av-stat-val">
            {claimedSet.size}{" "}
            <span className="av-stat-sub">/ {catalog.length}</span>
          </div>
        </div>
        <div className="av-stat-box">
          <div className="av-stat-lbl">
            {dict.achievements.xpEarnedStatLabel}
          </div>
          <div className="av-stat-val av-stat-val--acc">+{earnedXp}</div>
        </div>
        <div className="av-stat-box">
          <div className="av-stat-lbl">{dict.achievements.dailyStatLabel}</div>
          <div className="av-stat-val">
            {save.daily.drawsToday}{" "}
            <span className="av-stat-sub">/ 300</span>
          </div>
        </div>
        <div className="av-stat-box">
          <div className="av-stat-lbl">
            {dict.achievements.claimModeStatLabel}
          </div>
          <div className="av-stat-val av-stat-val--compact">
            {dict.achievements.autoClaimModeValue}
          </div>
        </div>
      </div>

      {/* Achievements Grid Card */}
      <Card tone="raised" className="av-section-card">
        <div className="av-sec-head">
          <div>
            <Heading level={2} visualLevel={3}>
              {dict.achievements.listHeading}
            </Heading>
            <p className="av-sec-sub">{dict.achievements.autoRuleHint}</p>
          </div>
          <div className="av-chip-row" data-testid="achievements-tier-chips">
            <FilterChip
              variant="primary"
              selected={tierFilter === "all"}
              onClick={() => setTierFilter("all")}
            >
              {dict.achievements.allTiers}
            </FilterChip>
            {TIERS.map((tier) => (
              <FilterChip
                key={tier}
                variant="primary"
                selected={tierFilter === tier}
                onClick={() => setTierFilter(tier)}
              >
                {dict.achievements.tierNames[tier]} (+
                {ACHIEVEMENT_XP_BY_TIER[tier]})
              </FilterChip>
            ))}
          </div>
        </div>

        <div className="av-ach-grid" data-testid="achievements-list">
          {visibleCatalog.map((def) => {
            const unlocked = claimedSet.has(def.id);
            const curVal = computeCurrentMetric(def, progressStats);
            const capped = Math.min(curVal, def.threshold);
            const copy = formatAchievementCopy(def, locale);
            return (
              <article
                key={def.id}
                className={`av-ach-card ${unlocked ? "is-done" : ""}`}
              >
                <div className="av-ach-card__head">
                  <span
                    className={`av-diff-badge av-diff-badge--${def.tier}`}
                  >
                    {dict.achievements.tierNames[def.tier]} · +
                    {ACHIEVEMENT_XP_BY_TIER[def.tier]} EXP
                  </span>
                  {unlocked ? (
                    <Badge tone="accent">
                      {dict.achievements.autoGrantedCheck}
                    </Badge>
                  ) : (
                    <span className="av-mono av-stat-sub">
                      {capped} / {def.threshold}
                    </span>
                  )}
                </div>

                <div>
                  <div className="av-ach-card__title">{copy.title}</div>
                  <div className="av-ach-card__desc">{copy.desc}</div>
                </div>

                <Progress
                  value={capped}
                  max={def.threshold}
                  label={copy.title}
                />

                <div className="av-stat-lbl">
                  {dict.achievements.bonusRewardLabel}：{copy.bonus}
                </div>
              </article>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
