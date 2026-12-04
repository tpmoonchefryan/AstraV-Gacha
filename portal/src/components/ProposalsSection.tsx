import { useMemo, useState } from "react";
import type { PortalCopy } from "../i18n/portal-copy";
import type {
  ProposalFactionOption,
  ProposalStatus,
  ProposalSummary,
} from "../lib/proposal-normalization";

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

export function ProposalsSection({
  copy,
  proposals,
  loading,
  error,
  onRefresh,
  onOpenProposalModal,
}: ProposalsSectionProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | ProposalStatus>("all");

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

  return (
    <section id="proposals" className="ap-section" aria-labelledby="proposals-heading">
      <div className="ap-container">
        <div className="ap-section-head ap-section-head--split">
          <div>
            <span className="ap-eyebrow">{copy.proposals.eyebrow}</span>
            <h2 id="proposals-heading" className="ap-section-title">
              {copy.proposals.heading}
            </h2>
            <p className="ap-section-lead">{copy.proposals.lead}</p>
          </div>
          <div className="ap-section-actions">
            <button
              type="button"
              className="ap-btn ap-btn--primary"
              onClick={onOpenProposalModal}
            >
              + {copy.proposals.proposeBtn}
            </button>
            <button
              type="button"
              className="ap-btn ap-btn--secondary"
              onClick={onRefresh}
              disabled={loading}
            >
              ↻ {copy.proposals.refreshBtn}
            </button>
          </div>
        </div>

        <div className="ap-filter-row" role="group" aria-label={copy.proposals.heading}>
          {STATUS_FILTERS.map((status) => {
            const label =
              status === "all" ? copy.proposals.filterAll : copy.proposals.statuses[status];
            return (
              <button
                key={status}
                type="button"
                className={`ap-chip ${statusFilter === status ? "is-active" : ""}`}
                onClick={() => setStatusFilter(status)}
              >
                <span>{label}</span>
                <span className="ap-chip__count ap-mono">{statusCounts[status]}</span>
              </button>
            );
          })}
        </div>

        {loading && proposals.length === 0 ? (
          <div className="ap-roster-empty" role="status">
            {copy.proposals.loading}
          </div>
        ) : error && proposals.length === 0 ? (
          <div className="ap-roster-empty" role="status">
            {copy.proposals.errorLoad}
          </div>
        ) : visibleProposals.length === 0 ? (
          <div className="ap-proposal-empty">
            <p>{copy.proposals.empty}</p>
            <button
              type="button"
              className="ap-btn ap-btn--primary ap-btn--sm"
              onClick={onOpenProposalModal}
            >
              + {copy.proposals.proposeBtn}
            </button>
          </div>
        ) : (
          <div className="ap-proposal-grid">
            {visibleProposals.map((item) => (
              <article key={item.issueNumber} className="ap-proposal-card">
                <header className="ap-proposal-card__head">
                  <div>
                    <div className="ap-proposal-card__title-row">
                      <h3 className="ap-proposal-card__name">{item.name}</h3>
                      <span className={`ap-status-badge ap-status-badge--${item.status}`}>
                        {copy.proposals.statuses[item.status]}
                      </span>
                    </div>
                    {item.aliases.length > 0 && (
                      <p className="ap-proposal-card__aliases">{item.aliases.join(" · ")}</p>
                    )}
                  </div>
                  <span className="ap-proposal-card__issue ap-mono">#{item.issueNumber}</span>
                </header>

                <div className="ap-proposal-card__tags">
                  <span className="ap-badge">
                    {copy.proposals.factions[item.faction as ProposalFactionOption] ?? item.faction}
                  </span>
                  {item.platforms.map((platform) => (
                    <span key={platform} className="ap-badge ap-badge--platform">
                      {copy.proposals.platforms[platform]}
                    </span>
                  ))}
                  {item.hasWiki && (
                    <span className="ap-badge ap-badge--wiki">★ {copy.proposals.wikiProvided}</span>
                  )}
                </div>

                <footer className="ap-proposal-card__foot">
                  <div className="ap-proposal-card__links">
                    {item.channelUrl && (
                      <a
                        href={item.channelUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ap-text-link"
                      >
                        {copy.proposals.channelLink} ↗
                      </a>
                    )}
                    {item.wikiUrl && (
                      <a
                        href={item.wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ap-text-link"
                      >
                        Wiki ↗
                      </a>
                    )}
                    <a
                      href={item.issueUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ap-text-link"
                    >
                      {copy.proposals.viewOnGithub} ↗
                    </a>
                  </div>
                  <a
                    href={item.issueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ap-vote-pill ap-mono"
                    title={copy.proposals.votesLabel}
                  >
                    👍 {item.votes}
                  </a>
                </footer>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
