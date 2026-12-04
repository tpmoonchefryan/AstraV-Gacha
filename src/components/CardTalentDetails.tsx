import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Badge, Dialog, RarityBadge, type CollectibleRarity } from "@tcrn/ui-react/approved";
import type { Rarity } from "../engine";
import { useI18n } from "../i18n";

export interface ResolvedTalentEntry {
  talentId: number;
  name: string;
  tier: Rarity;
  desc: string;
  isTrigger: boolean;
}

interface TalentDetails {
  subtitle: string;
  talents: readonly ResolvedTalentEntry[];
}

const OpenTalentDetails = createContext<(details: TalentDetails, trigger: HTMLElement) => void>(() => {});

export function CardTalentList({ talents }: Pick<TalentDetails, "talents">) {
  const { dict } = useI18n();
  return (
    <div className="av-talent-list">
      {talents.length === 0 && <div className="av-detail-box__muted">—</div>}
      {talents.map(talent => (
        <div key={talent.talentId} className="av-talent-row">
          <div className="av-talent-row__head">
            <RarityBadge rarity={talent.tier.toLowerCase() as CollectibleRarity} size="sm" />
            <span className="av-detail-box__strong">{talent.name}</span>
            {talent.isTrigger && <Badge tone="accent">{dict.drawStudio.triggerTalentBadge}</Badge>}
          </div>
          <div className="av-detail-box__muted">{talent.desc}</div>
        </div>
      ))}
    </div>
  );
}

export function CardTalentDetailsProvider({ children }: { children: ReactNode }) {
  const { dict } = useI18n();
  const [details, setDetails] = useState<TalentDetails | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const open = useCallback((next: TalentDetails, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    setDetails(next);
  }, []);
  return (
    <OpenTalentDetails.Provider value={open}>
      {children}
      <Dialog
        open={details !== null}
        onOpenChange={shown => { if (!shown) setDetails(null); }}
        triggerRef={triggerRef}
        className="av-card-dialog"
        surface="stage"
        size="sm"
        title={dict.drawStudio.allTalentsTitle}
        subtitle={details?.subtitle}
        closeLabel={dict.drawStudio.closeDialog}
      >
        {details && <CardTalentList talents={details.talents} />}
      </Dialog>
    </OpenTalentDetails.Provider>
  );
}

export function CardTalentButton({ label, thumbnail, ...details }: TalentDetails & {
  label: string;
  thumbnail: boolean;
}) {
  const open = useContext(OpenTalentDetails);
  const props = {
    className: "av-card-talents-more",
    "aria-label": label,
    "aria-haspopup": "dialog" as const,
    onPointerDown: (event: React.PointerEvent) => event.stopPropagation(),
    onPointerUp: (event: React.PointerEvent) => event.stopPropagation(),
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      event.stopPropagation();
      open(details, event.currentTarget);
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      if (![" ", "Enter"].includes(event.key)) return;
      event.stopPropagation();
      if (thumbnail) {
        event.preventDefault();
        if (!event.repeat) open(details, event.currentTarget);
      }
    },
  };
  // The design system's thumbnails are already native buttons for inspecting the card.
  return thumbnail ? <span role="button" tabIndex={0} {...props} /> : <button type="button" {...props} />;
}
