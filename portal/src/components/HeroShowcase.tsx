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

const RARITY_TIERS = ["N", "R", "SR", "SSR", "UR"] as const;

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
    <section id="overview" className="ap-hero" aria-labelledby="hero-title">
      <div className="ap-container ap-hero__grid">
        <div className="ap-hero__copy">
          <div className="ap-eyebrow-row">
            <span className="ap-eyebrow">{copy.hero.eyebrow}</span>
            <div className="ap-rarity-strip" aria-hidden="true">
              {RARITY_TIERS.map((tier) => (
                <span key={tier} className={`ap-rarity-pip ap-rarity-pip--${tier.toLowerCase()}`}>
                  {tier}
                </span>
              ))}
            </div>
          </div>

          <h1 id="hero-title" className="ap-hero__title">
            {copy.hero.title}
          </h1>

          <p className="ap-hero__subtitle">{copy.hero.subtitle}</p>

          <p className="ap-llm-banner">
            <span className="ap-llm-banner__dot" aria-hidden="true" />
            <span>
              {copy.hero.llmBadgePrefix}
              <a href={PORTAL_LINKS.einzbern} target="_blank" rel="noopener noreferrer">
                Einzbern
              </a>
              {" + "}
              <a href={PORTAL_LINKS.manaOrchestrate} target="_blank" rel="noopener noreferrer">
                Mana Orchestrate
              </a>
              {copy.hero.llmBadgeSuffix}
            </span>
          </p>

          <div className="ap-hero__actions">
            <a
              className="ap-btn ap-btn--primary"
              href={PORTAL_LINKS.game}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{copy.hero.ctaPlay}</span>
              <span aria-hidden="true">↗</span>
            </a>
            <a className="ap-btn ap-btn--secondary" href="#roster">
              {copy.hero.ctaRoster}
            </a>
            <button type="button" className="ap-btn ap-btn--ghost" onClick={onOpenProposal}>
              + {copy.hero.ctaPropose}
            </button>
            <a
              className="ap-btn ap-btn--subtle"
              href={PORTAL_LINKS.github}
              target="_blank"
              rel="noopener noreferrer"
            >
              {copy.hero.ctaGithub} ↗
            </a>
          </div>

          <dl className="ap-stats-bar">
            <div className="ap-stat">
              <dt>{copy.hero.statRoles}</dt>
              <dd className="ap-mono">{roleCount.toLocaleString()}</dd>
            </div>
            <div className="ap-stat">
              <dt>{copy.hero.statOutfits}</dt>
              <dd className="ap-mono">{outfitCount.toLocaleString()}</dd>
            </div>
            <div className="ap-stat">
              <dt>{copy.hero.statFactions}</dt>
              <dd className="ap-mono">5</dd>
            </div>
            <div className="ap-stat">
              <dt>{copy.hero.statOffline}</dt>
              <dd className="ap-mono">{copy.hero.statOfflineValue}</dd>
            </div>
          </dl>
        </div>

        <div className="ap-hero__stage">
          <div className="ap-stage-card">
            <div className="ap-stage-card__bar">
              <span className="ap-stage-card__tag">FOIL STUDIO · 48×48 PIXEL ENGINE</span>
              <span className="ap-stage-card__pill ap-mono">ALPHA PNG / CANVAS</span>
            </div>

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

            <p className="ap-stage-card__caption">{copy.hero.paradeCaption}</p>
          </div>
          <p className="ap-hero__disclaimer">{copy.hero.disclaimer}</p>
        </div>
      </div>
    </section>
  );
}
