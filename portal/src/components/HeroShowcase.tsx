import {
  Badge,
  BrandIcon,
  Button,
  CollectibleStage,
  EditorialNote,
  Icon,
  LinkButton,
  RarityBadge,
  StatCard,
  Surface,
  Text,
  type CollectibleRarity,
} from "@tcrn/ui-react/approved";
import type { RoleDetailEntry, RoleIndexEntry } from "../../../src/lib/content-types";
import type { PortalCopy, PortalLocale } from "../i18n/portal-copy";
import { formatRoleDisplayName, PORTAL_LINKS } from "../lib/role-display";
import { PixelSprite } from "./PixelSprite";

export interface HeroShowcaseProps {
  copy: PortalCopy;
  locale: PortalLocale;
  roleCount: number;
  outfitCount: number;
  paradeItems: readonly { entry: RoleIndexEntry; detail: RoleDetailEntry }[];
  onInspectRole: (entry: RoleIndexEntry, detail: RoleDetailEntry) => void;
  onOpenProposal: () => void;
}

const RARITIES: readonly CollectibleRarity[] = ["n", "r", "sr", "ssr", "ur"];

export function HeroShowcase({
  copy,
  locale,
  roleCount,
  outfitCount,
  paradeItems,
  onInspectRole,
  onOpenProposal,
}: HeroShowcaseProps) {
  return (
    <section id="overview" className="ap-section ap-hero-section" aria-labelledby="hero-title">
      <div className="ap-container">
        <div className="ap-hero-grid">
          <Surface className="ap-hero-surface">
            <div className="ap-eyebrow-row">
              <Text variant="caps">{copy.hero.eyebrow}</Text>
              <div className="ap-rarity-row" aria-hidden="true">
                {RARITIES.map((rarity) => (
                  <RarityBadge key={rarity} rarity={rarity} size="sm" />
                ))}
              </div>
            </div>

            <h1 id="hero-title" className="ap-page-title">
              {copy.hero.title}
            </h1>

            <Text size="reading">{copy.hero.subtitle}</Text>

            <EditorialNote tone="accent">
              {copy.hero.llmBadgePrefix}
              {" "}
              <a
                className="ap-inline-link"
                href={PORTAL_LINKS.einzbern}
                target="_blank"
                rel="noopener noreferrer"
              >
                Einzbern
              </a>
              {" + "}
              <a
                className="ap-inline-link"
                href={PORTAL_LINKS.manaOrchestrate}
                target="_blank"
                rel="noopener noreferrer"
              >
                Mana Orchestrate
              </a>
              {" "}
              {copy.hero.llmBadgeSuffix}
            </EditorialNote>

            <div className="ap-action-row">
              <LinkButton
                href={PORTAL_LINKS.game}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                size="lg"
              >
                {copy.hero.ctaPlay}
                <Icon name="external-link" size="sm" decorative />
              </LinkButton>

              <LinkButton href="#roster" variant="secondary" size="lg">
                <Icon name="book-open" size="sm" decorative />
                {copy.hero.ctaRoster}
              </LinkButton>

              <Button type="button" variant="secondary" size="lg" onClick={onOpenProposal}>
                <Icon name="plus" size="sm" decorative />
                {copy.hero.ctaPropose}
              </Button>

              <LinkButton
                href={PORTAL_LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                variant="quiet"
                size="lg"
              >
                <BrandIcon name="github" size="sm" decorative />
                {copy.hero.ctaGithub}
              </LinkButton>
            </div>

            <div className="ap-kpi-grid">
              <StatCard label={copy.hero.statRoles} value={roleCount.toLocaleString()} tone="accent" />
              <StatCard label={copy.hero.statOutfits} value={outfitCount.toLocaleString()} />
              <StatCard label={copy.hero.statFactions} value="5" />
              <StatCard
                label={copy.hero.statOffline}
                value={copy.hero.statOfflineValue}
                tone="positive"
              />
            </div>
          </Surface>

          <div className="ap-hero-stage-col">
            <CollectibleStage
              presentation="inline"
              ambientRarity="ur"
              eyebrow="FOIL STUDIO · 48×48 PIXEL ENGINE"
              title="AstraV Gacha"
              actions={<Badge tone="accent">ALPHA CANVAS</Badge>}
              footer={<Text size="caption">{copy.hero.paradeCaption}</Text>}
            >
              <div className="ap-parade-grid">
                {paradeItems.length > 0
                  ? paradeItems.map(({ entry, detail }, idx) => {
                      const name = formatRoleDisplayName(entry.names, locale);
                      const outfit = detail.dna.outfits[0];
                      const poseId = idx % 2 === 0 ? 1 : 0;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          className="ap-parade-tile"
                          onClick={() => onInspectRole(entry, detail)}
                          title={name}
                        >
                          <div className="ap-parade-tile__sprite">
                            <PixelSprite
                              role={detail.dna}
                              outfitId={outfit?.id ?? "orig"}
                              poseId={poseId}
                              size={84}
                              eager
                              label={name}
                            />
                          </div>
                          <span className="ap-parade-tile__name">{name}</span>
                          <span className="ap-parade-tile__meta ap-mono">
                            {entry.outfitCount} {copy.roster.outfitsUnit}
                          </span>
                        </button>
                      );
                    })
                  : Array.from({ length: 6 }).map((_, idx) => (
                      <div key={idx} className="ap-parade-tile ap-parade-tile--skeleton" aria-hidden="true">
                        <div className="ap-parade-tile__sprite" />
                      </div>
                    ))}
              </div>
            </CollectibleStage>
            <Text size="caption" className="ap-hero-disclaimer">
              {copy.hero.disclaimer}
            </Text>
          </div>
        </div>
      </div>
    </section>
  );
}
