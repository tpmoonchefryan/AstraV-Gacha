import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  BrandIcon,
  Button,
  Card,
  EmptyState,
  FilterChip,
  Heading,
  Icon,
  LinkButton,
  Text,
  type Tone,
} from "@tcrn/ui-react/approved";
import type { PortalCopy } from "../i18n/portal-copy";
import type {
  ProposalFactionOption,
  ProposalStatus,
  ProposalSummary,
} from "../lib/proposal-normalization";

const PROPOSALS_PAGE_SIZE = 12;

export interface ProposalsSectionProps {
  copy: PortalCopy;
  proposals: readonly ProposalSummary[];
  loading: boolean;
  error: boolean;
  onRefresh: () => void;
  onOpenProposalModal: () => void;
}

const STATUS_FILTERS: readonly ("all" | ProposalStatus)[] = [
  "all",
  "pending",
  "accepted",
  "implemented",
  "declined",
];

const STATUS_TONE: Record<ProposalStatus, Tone> = {
  pending: "warning",
  accepted: "accent",
  implemented: "positive",
  declined: "danger",
};

export function ProposalsSection({
  copy,
  proposals,
  loading,
  error,
  onRefresh,
  onOpenProposalModal,
}: ProposalsSectionProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | ProposalStatus>("all");
  const [page, setPage] = useState(1);

  const statusCounts = useMemo(() => {
    const counts: Record<"all" | ProposalStatus, number> = {
      all: proposals.length,
      pending: 0,
      accepted: 0,
      implemented: 0,
      declined: 0,
    };
    for (const p of proposals) {
      counts[p.status] = (counts[p.status] ?? 0) + 1;
    }
    return counts;
  }, [proposals]);

  const visibleProposals = useMemo(() => {
    if (statusFilter === "all") return proposals;
    return proposals.filter((p) => p.status === statusFilter);
  }, [proposals, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter]);

  const totalPages = Math.max(1, Math.ceil(visibleProposals.length / PROPOSALS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageProposals = useMemo(() => {
    const start = (safePage - 1) * PROPOSALS_PAGE_SIZE;
    return visibleProposals.slice(start, start + PROPOSALS_PAGE_SIZE);
  }, [visibleProposals, safePage]);

  const pageLabel = copy.roster.pageStatus
    .replace("{page}", String(safePage))
    .replace("{totalPages}", String(totalPages));

  return (
    <section id="proposals" className="ap-section" aria-labelledby="proposals-heading">
      <div className="ap-container ap-section-stack">
        <div className="ap-section-head ap-section-head--split">
          <div className="ap-section-head__copy">
            <Text variant="caps">{copy.proposals.eyebrow}</Text>
            <h1 id="proposals-heading" className="ap-section-title">
              {copy.proposals.heading}
            </h1>
            <Text size="reading">{copy.proposals.lead}</Text>
          </div>
          <div className="ap-action-row">
            <Button type="button" variant="primary" size="md" onClick={onOpenProposalModal}>
              <Icon name="plus" size="sm" decorative />
              {copy.proposals.proposeBtn}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              loading={loading}
              onClick={onRefresh}
            >
              <Icon name="history" size="sm" decorative />
              {copy.proposals.refreshBtn}
            </Button>
          </div>
        </div>

        <div className="ap-chip-row" role="group" aria-label={copy.proposals.heading}>
          {STATUS_FILTERS.map((status) => {
            const label =
              status === "all" ? copy.proposals.filterAll : copy.proposals.statuses[status];
            return (
              <FilterChip
                key={status}
                variant="subtle"
                selected={statusFilter === status}
                onClick={() => setStatusFilter(status)}
              >
                <span>{label}</span>
                <span className="ap-mono">({statusCounts[status]})</span>
              </FilterChip>
            );
          })}
        </div>

        {loading && proposals.length === 0 ? (
          <EmptyState title={copy.proposals.heading} description={copy.proposals.loading} />
        ) : error && proposals.length === 0 ? (
          <EmptyState
            tone="warning"
            title={copy.proposals.heading}
            description={copy.proposals.errorLoad}
          />
        ) : pageProposals.length === 0 ? (
          <EmptyState
            title={copy.proposals.heading}
            description={copy.proposals.empty}
            action={
              <Button type="button" variant="primary" size="md" onClick={onOpenProposalModal}>
                <Icon name="plus" size="sm" decorative />
                {copy.proposals.proposeBtn}
              </Button>
            }
          />
        ) : (
          <div className="ap-proposal-grid">
            {pageProposals.map((item) => (
              <Card key={item.issueNumber} tone="raised" className="ap-proposal-card">
                <div className="ap-proposal-card__head">
                  <div className="ap-proposal-card__title-block">
                    <div className="ap-proposal-card__title-row">
                      <Heading level={2} visualLevel={4}>
                        {item.name}
                      </Heading>
                      <Badge tone={STATUS_TONE[item.status]}>
                        {copy.proposals.statuses[item.status]}
                      </Badge>
                    </div>
                    {item.aliases.length > 0 && (
                      <Text size="caption">{item.aliases.join(" · ")}</Text>
                    )}
                  </div>
                  <Text size="caption" className="ap-mono">
                    #{item.issueNumber}
                  </Text>
                </div>

                <div className="ap-chip-row">
                  <Badge tone="neutral">
                    {copy.proposals.factions[item.faction as ProposalFactionOption] ?? item.faction}
                  </Badge>
                  {item.platforms.map((platform) => (
                    <Badge key={platform} tone="neutral">
                      {copy.proposals.platforms[platform]}
                    </Badge>
                  ))}
                  {item.hasWiki && (
                    <Badge tone="positive">★ {copy.proposals.wikiProvided}</Badge>
                  )}
                </div>

                <div className="ap-proposal-card__foot">
                  <div className="ap-proposal-card__links">
                    {item.channelUrl && (
                      <LinkButton
                        href={item.channelUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="quiet"
                        size="sm"
                      >
                        {copy.proposals.channelLink}
                        <Icon name="external-link" size="sm" decorative />
                      </LinkButton>
                    )}
                    {item.wikiUrl && (
                      <LinkButton
                        href={item.wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="quiet"
                        size="sm"
                      >
                        Wiki
                        <Icon name="external-link" size="sm" decorative />
                      </LinkButton>
                    )}
                    <LinkButton
                      href={item.issueUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="quiet"
                      size="sm"
                    >
                      <BrandIcon name="github" size="sm" decorative />
                      {copy.proposals.viewOnGithub}
                    </LinkButton>
                  </div>

                  <LinkButton
                    href={item.issueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="secondary"
                    size="sm"
                    title={copy.proposals.votesLabel}
                    className="ap-mono"
                  >
                    👍 {item.votes}
                  </LinkButton>
                </div>
              </Card>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="ap-pagination" aria-label={pageLabel}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <Icon name="chevron-left" size="sm" decorative />
              {copy.roster.prevPage}
            </Button>
            <Text size="meta" tone="strong" className="ap-mono">
              {pageLabel}
            </Text>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              {copy.roster.nextPage}
              <Icon name="chevron-right" size="sm" decorative />
            </Button>
          </nav>
        )}
      </div>
    </section>
  );
}
