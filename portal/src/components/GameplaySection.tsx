import { Badge, Card, Divider, Heading, Text } from "@tcrn/ui-react/approved";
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
      <div className="ap-container ap-section-stack">
        <div className="ap-section-head">
          <Text variant="caps">{copy.gameplay.eyebrow}</Text>
          <h2 id="gameplay-heading" className="ap-section-title">
            {copy.gameplay.heading}
          </h2>
          <Text size="reading">{copy.gameplay.lead}</Text>
        </div>

        <div className="ap-steps-grid">
          {copy.gameplay.steps.map((step) => (
            <Card key={step.num} tone="raised" className="ap-step-card">
              <div>
                <Badge tone="accent" className="ap-mono">
                  {step.num}
                </Badge>
              </div>
              <Heading level={3} visualLevel={4}>
                {step.title}
              </Heading>
              <Text size="body">{step.desc}</Text>
            </Card>
          ))}
        </div>

        <Divider />

        <div className="ap-section-head">
          <Heading level={3} visualLevel={3}>
            {copy.gameplay.modulesHeading}
          </Heading>
          <Text size="reading">{copy.gameplay.modulesLead}</Text>
        </div>

        <div className="ap-modules-grid">
          {copy.gameplay.modules.map((mod) => (
            <Card key={mod.id} tone="raised" className="ap-module-card">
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
                <div>
                  <Badge tone="accent">{mod.tag}</Badge>
                </div>
                <Heading level={4} visualLevel={4}>
                  {mod.title}
                </Heading>
                <Text size="body">{mod.desc}</Text>
              </div>
            </Card>
          ))}
        </div>

        <div className="ap-highlights-grid">
          {copy.gameplay.highlights.map((item) => (
            <Card key={item.title} tone="quiet" className="ap-highlight-card">
              <Heading level={4} visualLevel={4}>
                {item.title}
              </Heading>
              <Text size="meta">{item.desc}</Text>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
