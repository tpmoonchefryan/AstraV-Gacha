import {
  Badge,
  BrandIcon,
  Button,
  Card,
  EditorialNote,
  Heading,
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

export type PortalPageId = "overview" | "gameplay" | "roster" | "proposals";

export interface HeroShowcaseProps {
  copy: PortalCopy;
  locale: PortalLocale;
  roleCount: number;
  outfitCount: number;
  paradeItems: readonly { entry: RoleIndexEntry; detail: RoleDetailEntry }[];
  onInspectRole: (entry: RoleIndexEntry, detail: RoleDetailEntry) => void;
  onNavigatePage: (page: PortalPageId) => void;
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
  onNavigatePage,
  onOpenProposal,
}: HeroShowcaseProps) {
  return (
    <section className="ap-section ap-hero-section" aria-labelledby="hero-title">
      <div className="ap-container ap-section-stack">
        {/* Equal-height Twin DS Surface Hero Cards */}
        <div className="ap-hero-grid">
          <Surface className="ap-hero-surface" data-testid="hero-info-card">
            <div className="ap-hero-surface__top">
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
                {copy.hero.llmBadgePrefix}{" "}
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
                </a>{" "}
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

                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={() => onNavigatePage("roster")}
                >
                  <Icon name="book-open" size="sm" decorative />
                  {copy.hero.ctaRoster}
                </Button>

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
            </div>

            <div className="ap-kpi-grid">
              <StatCard
                label={copy.hero.statRoles}
                value={roleCount.toLocaleString(locale)}
                tone="accent"
              />
              <StatCard label={copy.hero.statOutfits} value={outfitCount.toLocaleString(locale)} />
              <StatCard label={copy.hero.statFactions} value="5" />
              <StatCard
                label={copy.hero.statOffline}
                value={copy.hero.statOfflineValue}
                tone="positive"
              />
            </div>
          </Surface>

          <Surface className="ap-hero-surface ap-hero-stage-surface" data-testid="hero-stage-card">
            <div className="ap-stage-header">
              <div>
                <Text variant="caps">FOIL STUDIO · 48×48 PIXEL ENGINE</Text>
                <Heading level={2} visualLevel={3}>
                  AstraV Gacha
                </Heading>
              </div>
              <Badge tone="accent">ALPHA CANVAS</Badge>
            </div>

            <div className="ap-stage-viewport">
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
            </div>

            <div className="ap-stage-foot">
              <Text size="meta">{copy.hero.paradeCaption}</Text>
              <Text size="caption">{copy.hero.disclaimer}</Text>
            </div>
          </Surface>
        </div>

        {/* Dedicated Page Entry Directory */}
        <div className="ap-directory-grid">
          <Card tone="raised" className="ap-directory-card">
            <div className="ap-directory-card__copy">
              <Text variant="caps">{copy.gameplay.eyebrow}</Text>
              <Heading level={2} visualLevel={4}>
                {copy.gameplay.heading}
              </Heading>
              <Text size="body">{copy.gameplay.lead}</Text>
            </div>
            <div>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => onNavigatePage("gameplay")}
              >
                {copy.nav.gameplay}
                <Icon name="arrow-right" size="sm" decorative />
              </Button>
            </div>
          </Card>

          <Card tone="raised" className="ap-directory-card">
            <div className="ap-directory-card__copy">
              <Text variant="caps">{copy.roster.eyebrow}</Text>
              <Heading level={2} visualLevel={4}>
                {copy.roster.heading}
              </Heading>
              <Text size="body">{copy.roster.lead}</Text>
            </div>
            <div>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => onNavigatePage("roster")}
              >
                {copy.nav.roster}
                <Icon name="arrow-right" size="sm" decorative />
              </Button>
            </div>
          </Card>

          <Card tone="raised" className="ap-directory-card">
            <div className="ap-directory-card__copy">
              <Text variant="caps">{copy.proposals.eyebrow}</Text>
              <Heading level={2} visualLevel={4}>
                {copy.proposals.heading}
              </Heading>
              <Text size="body">{copy.proposals.lead}</Text>
            </div>
            <div>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => onNavigatePage("proposals")}
              >
                {copy.nav.proposals}
                <Icon name="arrow-right" size="sm" decorative />
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
