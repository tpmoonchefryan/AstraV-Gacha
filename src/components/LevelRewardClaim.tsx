import { useState } from "react";
import {
  Button,
  Dialog,
  InlineAlert,
  RarityBadge,
  type CollectibleRarity,
} from "@tcrn/ui-react/approved";
import { LEVEL_REWARD_TIERS, type LevelRewardCounts, type PackTier } from "../engine";
import { useI18n } from "../i18n";
import { useSound } from "../shell/SoundContext";
import { useGame } from "../state/GameContext";

const TIER_TO_RARITY: Record<PackTier, CollectibleRarity> = {
  base: "n",
  advanced: "r",
  rare: "sr",
  featured: "ssr",
  special: "ur",
};

export function LevelRewardClaim({ onGoDraw }: { onGoDraw?: () => void }) {
  const { dict } = useI18n();
  const { sfx } = useSound();
  const { save, claimLevelRewards } = useGame();
  const [received, setReceived] = useState<LevelRewardCounts | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const count = LEVEL_REWARD_TIERS.reduce(
    (sum, tier) => sum + (save?.pendingLevelRewards?.[tier] ?? 0),
    0,
  );

  async function claim() {
    if (!count || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const result = await claimLevelRewards();
      const tiers = LEVEL_REWARD_TIERS.filter((tier) => result[tier]);
      if (tiers.length > 0) {
        const total = tiers.reduce((sum, t) => sum + (result[t] ?? 0), 0);
        const topTier = tiers[tiers.length - 1];
        sfx.playPackAcquire(topTier, total);
        setReceived(result);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant={count > 0 ? "primary" : "secondary"}
        className={count > 0 ? "av-reward-ready" : undefined}
        disabled={!count}
        loading={busy}
        disabledReason={dict.header.noLevelPacks}
        aria-haspopup="dialog"
        data-testid="claim-level-packs"
        onClick={() => void claim()}
      >
        {dict.header.claimLevelPacks.replace("{count}", String(count))}
      </Button>
      <Dialog
        open={Boolean(received) || failed}
        onOpenChange={(open) => {
          if (!open) {
            setReceived(null);
            setFailed(false);
          }
        }}
        title={failed ? dict.header.levelRewardError : dict.header.levelRewardsReceived}
        closeLabel={dict.drawStudio.closeDialog}
        size="sm"
      >
        {failed ? (
          <InlineAlert tone="warning">{dict.header.levelRewardRetry}</InlineAlert>
        ) : (
          <div className="av-dialog-stack">
            <ul className="av-level-receipt" data-testid="level-reward-receipt">
              {LEVEL_REWARD_TIERS.filter((tier) => received?.[tier]).map((tier) => (
                <li key={tier}>
                  <span className="av-level-receipt__tier">
                    <RarityBadge rarity={TIER_TO_RARITY[tier]} size="sm" />
                    <span>{dict.packLabels.tierNames[tier]}</span>
                  </span>
                  <strong className="av-mono">×{received?.[tier]}</strong>
                </li>
              ))}
            </ul>
            {onGoDraw && (
              <div className="av-dialog-actions">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    sfx.playUiTap();
                    setReceived(null);
                    onGoDraw();
                  }}
                >
                  {dict.drawStudio.goOpenNowBtn}
                </Button>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </>
  );
}
