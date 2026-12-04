import drawStudioImg from "../../../screenshots/draw-studio.png";
import cardRevealImg from "../../../screenshots/card-reveal.png";
import collectionImg from "../../../screenshots/collection.png";
import shopImg from "../../../screenshots/shop.png";
import type { PortalCopy } from "../i18n/portal-copy";

const MODULE_IMAGES = {
  draw: drawStudioImg,
  reveal: cardRevealImg,
  collection: collectionImg,
  shop: shopImg,
} as const;

export interface GameplaySectionProps {
  copy: PortalCopy;
}

export function GameplaySection({ copy }: GameplaySectionProps) {
  return (
    <section id="gameplay" className="ap-section" aria-labelledby="gameplay-heading">
      <div className="ap-container">
        <div className="ap-section-head">
          <span className="ap-eyebrow">{copy.gameplay.eyebrow}</span>
          <h2 id="gameplay-heading" className="ap-section-title">
            {copy.gameplay.heading}
          </h2>
          <p className="ap-section-lead">{copy.gameplay.lead}</p>
        </div>

        <ol className="ap-steps-grid">
          {copy.gameplay.steps.map((step) => (
            <li key={step.num} className="ap-step-card">
              <span className="ap-step-card__num ap-mono">{step.num}</span>
              <h3 className="ap-step-card__title">{step.title}</h3>
              <p className="ap-step-card__desc">{step.desc}</p>
            </li>
          ))}
        </ol>

        <div className="ap-subsection-head">
          <h3 className="ap-subsection-title">{copy.gameplay.modulesHeading}</h3>
          <p className="ap-subsection-lead">{copy.gameplay.modulesLead}</p>
        </div>

        <div className="ap-modules-grid">
          {copy.gameplay.modules.map((mod) => (
            <article key={mod.id} className="ap-module-card">
              <div className="ap-module-card__frame">
                <img
                  src={MODULE_IMAGES[mod.imgKey]}
                  alt={mod.title}
                  loading="lazy"
                  decoding="async"
                  width={1280}
                  height={800}
                />
              </div>
              <div className="ap-module-card__body">
                <span className="ap-badge ap-badge--accent">{mod.tag}</span>
                <h4 className="ap-module-card__title">{mod.title}</h4>
                <p className="ap-module-card__desc">{mod.desc}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="ap-highlights-grid">
          {copy.gameplay.highlights.map((item) => (
            <div key={item.title} className="ap-highlight-card">
              <h4 className="ap-highlight-card__title">{item.title}</h4>
              <p className="ap-highlight-card__desc">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
