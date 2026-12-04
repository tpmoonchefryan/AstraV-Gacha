import { useEffect, useMemo, useRef, useState } from "react";
import type { PortalCopy, PortalLocale } from "../i18n/portal-copy";
import {
  findDuplicateMatch,
  formatProposalIssueBody,
  formatProposalIssueTitle,
  splitAliases,
  VALID_FACTIONS,
  VALID_PLATFORMS,
  validateProposalInput,
  type DuplicateMatch,
  type ProposalFactionOption,
  type ProposalPlatformId,
  type ProposalSummary,
  type RosterMatchCandidate,
} from "../lib/proposal-normalization";
import { formatRoleDisplayName, PORTAL_LINKS } from "../lib/role-display";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          action?: string;
          theme?: "light" | "dark" | "auto";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

export interface PortalRuntimeConfig {
  repoUrl: string;
  turnstileSiteKey: string;
  proposalsWriteEnabled: boolean;
}

export interface ProposalModalProps {
  open: boolean;
  copy: PortalCopy;
  locale: PortalLocale;
  theme: "light" | "dark";
  config: PortalRuntimeConfig;
  rosterCandidates: readonly RosterMatchCandidate[];
  proposals: readonly ProposalSummary[];
  onClose: () => void;
  onCreated: (proposal: ProposalSummary) => void;
  onJumpToRosterRole: (roleId: string) => void;
}

type FieldErrorKey = "name" | "faction" | "platforms" | "channelUrl" | "wikiUrl" | "notes";

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  const existing = document.getElementById("cf-turnstile-script") as HTMLScriptElement | null;
  if (existing) {
    return new Promise((resolve) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => resolve(), { once: true });
    });
  }
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.id = "cf-turnstile-script";
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
}

export function ProposalModal({
  open,
  copy,
  locale,
  theme,
  config,
  rosterCandidates,
  proposals,
  onClose,
  onCreated,
  onJumpToRosterRole,
}: ProposalModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pointerDownOutsideRef = useRef(false);
  const turnstileHostRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  const [name, setName] = useState("");
  const [aliasesInput, setAliasesInput] = useState("");
  const [faction, setFaction] = useState<ProposalFactionOption>("NIJISANJI");
  const [platforms, setPlatforms] = useState<ProposalPlatformId[]>([]);
  const [channelUrl, setChannelUrl] = useState("");
  const [wikiUrl, setWikiUrl] = useState("");
  const [notes, setNotes] = useState("");

  const [touched, setTouched] = useState<Partial<Record<FieldErrorKey, boolean>>>({});
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [serverErrors, setServerErrors] = useState<Partial<Record<FieldErrorKey, string>>>({});
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitBannerError, setSubmitBannerError] = useState<string | null>(null);
  const [serverDuplicate, setServerDuplicate] = useState<DuplicateMatch | null>(null);
  const [createdProposal, setCreatedProposal] = useState<ProposalSummary | null>(null);
  const [liveStatus, setLiveStatus] = useState("");

  // Sync native <dialog>
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Mount explicit Turnstile widget when modal opens and sitekey is active
  useEffect(() => {
    if (!open || !config.turnstileSiteKey || !config.proposalsWriteEnabled) return;
    let cancelled = false;
    void loadTurnstileScript().then(() => {
      if (cancelled || !turnstileHostRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // ignore
        }
        turnstileWidgetIdRef.current = null;
      }
      turnstileWidgetIdRef.current = window.turnstile.render(turnstileHostRef.current, {
        sitekey: config.turnstileSiteKey,
        action: "propose_vtuber",
        theme,
        callback: (token) => {
          setTurnstileToken(token);
          setTurnstileError(null);
        },
        "expired-callback": () => {
          setTurnstileToken("");
        },
        "error-callback": () => {
          setTurnstileToken("");
          setTurnstileError(copy.proposals.errors.turnstile_failed);
        },
      });
    });
    return () => {
      cancelled = true;
      if (turnstileWidgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // ignore
        }
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [open, config.turnstileSiteKey, config.proposalsWriteEnabled, theme, copy.proposals.errors.turnstile_failed]);

  const parsedAliases = useMemo(() => splitAliases(aliasesInput), [aliasesInput]);

  // Real-time 3-layer duplicate check (649 included VTubers + existing GitHub proposals)
  const liveDuplicate = useMemo<DuplicateMatch | null>(() => {
    if (!name.trim() && !channelUrl.trim() && parsedAliases.length === 0) return null;
    return findDuplicateMatch(
      { name, aliases: parsedAliases, channelUrl },
      rosterCandidates,
      proposals,
    );
  }, [name, parsedAliases, channelUrl, rosterCandidates, proposals]);

  const activeDuplicate = serverDuplicate ?? liveDuplicate;

  // Live validation (shown ONLY after field blur/interaction or submit attempt)
  const validation = useMemo(
    () =>
      validateProposalInput({
        name,
        aliases: parsedAliases,
        faction,
        platforms,
        channelUrl,
        wikiUrl,
        notes,
      }),
    [name, parsedAliases, faction, platforms, channelUrl, wikiUrl, notes],
  );

  function fieldErrorText(key: FieldErrorKey): string | null {
    const code = serverErrors[key] ?? ((touched[key] || submittedOnce) ? validation.errors[key] : undefined);
    if (!code) return null;
    return copy.proposals.errors[code as keyof PortalCopy["proposals"]["errors"]] ?? code;
  }

  const nameError = fieldErrorText("name");
  const factionError = fieldErrorText("faction");
  const platformsError = fieldErrorText("platforms");
  const channelError = fieldErrorText("channelUrl");
  const wikiError = fieldErrorText("wikiUrl");
  const notesError = fieldErrorText("notes");

  function resetForm() {
    setName("");
    setAliasesInput("");
    setFaction("NIJISANJI");
    setPlatforms([]);
    setChannelUrl("");
    setWikiUrl("");
    setNotes("");
    setTouched({});
    setSubmittedOnce(false);
    setServerErrors({});
    setTurnstileError(null);
    setSubmitBannerError(null);
    setServerDuplicate(null);
    setCreatedProposal(null);
    setLiveStatus("");
    setTurnstileToken("");
  }

  function handleDialogClose() {
    onClose();
  }

  function handleDialogPointerDown(e: React.PointerEvent<HTMLDialogElement>) {
    const dialog = dialogRef.current;
    if (!dialog || e.target !== dialog) {
      pointerDownOutsideRef.current = false;
      return;
    }
    const rect = dialog.getBoundingClientRect();
    pointerDownOutsideRef.current =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
  }

  function handleDialogPointerUp(e: React.PointerEvent<HTMLDialogElement>) {
    const dialog = dialogRef.current;
    if (!dialog || !pointerDownOutsideRef.current || e.target !== dialog) {
      pointerDownOutsideRef.current = false;
      return;
    }
    const rect = dialog.getBoundingClientRect();
    const outside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
    pointerDownOutsideRef.current = false;
    if (outside) dialog.close();
  }

  function togglePlatform(p: ProposalPlatformId) {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p],
    );
    setTouched((prev) => ({ ...prev, platforms: true }));
    setServerErrors((prev) => ({ ...prev, platforms: undefined }));
  }

  // Fallback pre-filled GitHub Issue URL when running in static preview without Worker API
  const fallbackGithubUrl = useMemo(() => {
    if (!validation.ok || !validation.normalized) return PORTAL_LINKS.githubNewIssue;
    const params = new URLSearchParams({
      labels: "vtuber-proposal,status:pending",
      title: formatProposalIssueTitle(validation.normalized.name, validation.normalized.faction),
      body: formatProposalIssueBody(validation.normalized),
    });
    return `${config.repoUrl || PORTAL_LINKS.github}/issues/new?${params.toString()}`;
  }, [validation, config.repoUrl]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmittedOnce(true);
    setSubmitBannerError(null);
    setServerDuplicate(null);
    setTurnstileError(null);

    if (activeDuplicate) {
      setLiveStatus(
        activeDuplicate.kind === "roster"
          ? copy.proposals.duplicateRosterTitle
          : copy.proposals.duplicateProposalTitle,
      );
      document.getElementById("proposal-duplicate-alert")?.focus();
      return;
    }

    if (!validation.ok) {
      const firstInvalidId = validation.errors.name
        ? "prop-name"
        : validation.errors.faction
          ? "prop-faction"
          : validation.errors.platforms
            ? "prop-platform-bilibili"
            : validation.errors.channelUrl
              ? "prop-channel"
              : validation.errors.wikiUrl
                ? "prop-wiki"
                : "prop-notes";
      document.getElementById(firstInvalidId)?.focus();
      setLiveStatus(copy.proposals.errors.invalid_name);
      return;
    }

    // If Worker API write is unavailable (e.g. local static preview), open pre-filled GitHub Issue
    if (!config.proposalsWriteEnabled) {
      window.open(fallbackGithubUrl, "_blank", "noopener,noreferrer");
      return;
    }

    if (config.turnstileSiteKey && !turnstileToken) {
      setTurnstileError(copy.proposals.turnstileRequired);
      setLiveStatus(copy.proposals.turnstileRequired);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          aliases: parsedAliases,
          faction,
          platforms,
          channelUrl: channelUrl.trim(),
          wikiUrl: wikiUrl.trim(),
          notes: notes.trim(),
          turnstileToken,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        proposal?: ProposalSummary;
        error?: string;
        fields?: Partial<Record<FieldErrorKey, string>>;
        match?: DuplicateMatch;
      };

      if (res.status === 201 && data.proposal) {
        setCreatedProposal(data.proposal);
        setLiveStatus(copy.proposals.successTitle);
        onCreated(data.proposal);
        return;
      }

      if (res.status === 409 && data.match) {
        setServerDuplicate(data.match);
        setLiveStatus(
          data.match.kind === "roster"
            ? copy.proposals.duplicateRosterTitle
            : copy.proposals.duplicateProposalTitle,
        );
        return;
      }

      if (res.status === 400 && data.fields) {
        setServerErrors(data.fields);
        return;
      }

      if (res.status === 429) {
        setSubmitBannerError(copy.proposals.errors.rate_limited);
        setLiveStatus(copy.proposals.errors.rate_limited);
        return;
      }

      if (res.status === 403 && data.error === "turnstile_failed") {
        setTurnstileError(copy.proposals.errors.turnstile_failed);
        setTurnstileToken("");
        if (turnstileWidgetIdRef.current && window.turnstile) {
          window.turnstile.reset(turnstileWidgetIdRef.current);
        }
        return;
      }

      setSubmitBannerError(copy.proposals.errors.server_unavailable);
      setLiveStatus(copy.proposals.errors.server_unavailable);
    } catch {
      setSubmitBannerError(copy.proposals.errors.server_unavailable);
      setLiveStatus(copy.proposals.errors.server_unavailable);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="ap-dialog ap-dialog--proposal"
      aria-labelledby="proposal-modal-title"
      closedby="any"
      onClose={handleDialogClose}
      onPointerDown={handleDialogPointerDown}
      onPointerUp={handleDialogPointerUp}
    >
      <div className="ap-dialog__inner">
        <header className="ap-dialog__head">
          <div>
            <p className="ap-dialog__eyebrow">{copy.proposals.eyebrow}</p>
            <h3 id="proposal-modal-title" className="ap-dialog__title">
              {copy.proposals.modalTitle}
            </h3>
            <p className="ap-dialog__subtitle">{copy.proposals.modalLead}</p>
          </div>
          <button
            type="button"
            className="ap-icon-close"
            onClick={() => dialogRef.current?.close()}
            aria-label={copy.roster.close}
          >
            ✕
          </button>
        </header>

        <div className="ap-sr-only" aria-live="polite" aria-atomic="true">
          {liveStatus}
        </div>

        {createdProposal ? (
          <div className="ap-proposal-success">
            <h4>{copy.proposals.successTitle}</h4>
            <p>
              {copy.proposals.successDesc.replace("{number}", String(createdProposal.issueNumber))}
            </p>
            <div className="ap-proposal-success__actions">
              <a
                href={createdProposal.issueUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ap-btn ap-btn--primary"
              >
                {copy.proposals.successViewIssue} (#{createdProposal.issueNumber}) ↗
              </a>
              <button
                type="button"
                className="ap-btn ap-btn--secondary"
                onClick={() => {
                  resetForm();
                  dialogRef.current?.close();
                }}
              >
                {copy.roster.close}
              </button>
            </div>
          </div>
        ) : (
          <form className="ap-form" onSubmit={handleSubmit} noValidate>
            {/* Duplicate Alert Banner (3-layer dedup: Roster OR Existing Proposal) */}
            {activeDuplicate && (
              <div id="proposal-duplicate-alert" tabIndex={-1} className="ap-alert ap-alert--warn" role="alert">
                {activeDuplicate.kind === "roster" ? (
                  <>
                    <strong>{copy.proposals.duplicateRosterTitle}</strong>
                    <p>
                      {copy.proposals.duplicateRosterDesc
                        .replace("{name}", formatRoleDisplayName(activeDuplicate.role.names, locale))
                        .replace("{faction}", activeDuplicate.role.primaryWallet)}
                    </p>
                    <button
                      type="button"
                      className="ap-btn ap-btn--secondary ap-btn--sm"
                      onClick={() => {
                        onJumpToRosterRole(activeDuplicate.role.id);
                        dialogRef.current?.close();
                      }}
                    >
                      {copy.proposals.duplicateRosterAction} →
                    </button>
                  </>
                ) : (
                  <>
                    <strong>
                      {copy.proposals.duplicateProposalTitle.replace(
                        "{number}",
                        String(activeDuplicate.proposal.issueNumber),
                      )}
                    </strong>
                    <p>
                      {copy.proposals.duplicateProposalDesc
                        .replace("{name}", activeDuplicate.proposal.name)
                        .replace("{number}", String(activeDuplicate.proposal.issueNumber))}
                    </p>
                    <a
                      href={activeDuplicate.proposal.issueUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ap-btn ap-btn--secondary ap-btn--sm"
                    >
                      {copy.proposals.duplicateProposalAction.replace(
                        "{number}",
                        String(activeDuplicate.proposal.issueNumber),
                      )}{" "}
                      ↗
                    </a>
                  </>
                )}
              </div>
            )}

            {submitBannerError && (
              <div className="ap-alert ap-alert--error" role="alert">
                <p>{submitBannerError}</p>
                {validation.ok && (
                  <a
                    href={fallbackGithubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ap-text-link"
                  >
                    {copy.proposals.openGithubIssue} ↗
                  </a>
                )}
              </div>
            )}

            {/* VTuber Name */}
            <div className="ap-field">
              <label htmlFor="prop-name" className="ap-field__label">
                {copy.proposals.fieldName} <span className="ap-required" aria-hidden="true">*</span>
              </label>
              <p className="ap-field__hint">{copy.proposals.fieldNameHint}</p>
              <input
                id="prop-name"
                name="name"
                type="text"
                required
                maxLength={80}
                className="ap-input"
                value={name}
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? "prop-name-err" : undefined}
                onChange={(e) => {
                  setName(e.target.value);
                  setServerDuplicate(null);
                  setServerErrors((prev) => ({ ...prev, name: undefined }));
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
              />
              {nameError && (
                <p id="prop-name-err" className="ap-field__error">
                  {nameError}
                </p>
              )}
            </div>

            {/* Aliases */}
            <div className="ap-field">
              <label htmlFor="prop-aliases" className="ap-field__label">
                {copy.proposals.fieldAliases}
              </label>
              <p className="ap-field__hint">{copy.proposals.fieldAliasesHint}</p>
              <input
                id="prop-aliases"
                name="aliases"
                type="text"
                maxLength={240}
                className="ap-input"
                value={aliasesInput}
                onChange={(e) => {
                  setAliasesInput(e.target.value);
                  setServerDuplicate(null);
                }}
              />
            </div>

            {/* Faction / Affiliation */}
            <div className="ap-field">
              <label htmlFor="prop-faction" className="ap-field__label">
                {copy.proposals.fieldFaction} <span className="ap-required" aria-hidden="true">*</span>
              </label>
              <select
                id="prop-faction"
                name="faction"
                required
                className="ap-input"
                value={faction}
                aria-invalid={Boolean(factionError)}
                aria-describedby={factionError ? "prop-faction-err" : undefined}
                onChange={(e) => {
                  setFaction(e.target.value as ProposalFactionOption);
                  setTouched((prev) => ({ ...prev, faction: true }));
                }}
              >
                {VALID_FACTIONS.map((option) => (
                  <option key={option} value={option}>
                    {copy.proposals.factions[option]}
                  </option>
                ))}
              </select>
              {factionError && (
                <p id="prop-faction-err" className="ap-field__error">
                  {factionError}
                </p>
              )}
            </div>

            {/* Active Platforms (<fieldset><legend>) */}
            <fieldset className="ap-fieldset" aria-describedby={platformsError ? "prop-platforms-err" : undefined}>
              <legend className="ap-field__label">
                {copy.proposals.fieldPlatforms} <span className="ap-required" aria-hidden="true">*</span>
              </legend>
              <div className="ap-checkbox-row">
                {VALID_PLATFORMS.map((platform) => {
                  const checked = platforms.includes(platform);
                  return (
                    <label
                      key={platform}
                      className={`ap-check-pill ${checked ? "is-checked" : ""}`}
                    >
                      <input
                        id={`prop-platform-${platform}`}
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePlatform(platform)}
                      />
                      <span>{copy.proposals.platforms[platform]}</span>
                    </label>
                  );
                })}
              </div>
              {platformsError && (
                <p id="prop-platforms-err" className="ap-field__error">
                  {platformsError}
                </p>
              )}
            </fieldset>

            {/* Official Channel URL */}
            <div className="ap-field">
              <label htmlFor="prop-channel" className="ap-field__label">
                {copy.proposals.fieldChannelUrl} <span className="ap-required" aria-hidden="true">*</span>
              </label>
              <p className="ap-field__hint">{copy.proposals.fieldChannelUrlHint}</p>
              <input
                id="prop-channel"
                name="channelUrl"
                type="url"
                inputMode="url"
                required
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="ap-input"
                value={channelUrl}
                aria-invalid={Boolean(channelError)}
                aria-describedby={channelError ? "prop-channel-err" : undefined}
                onChange={(e) => {
                  setChannelUrl(e.target.value);
                  setServerDuplicate(null);
                  setServerErrors((prev) => ({ ...prev, channelUrl: undefined }));
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, channelUrl: true }))}
              />
              {channelError && (
                <p id="prop-channel-err" className="ap-field__error">
                  {channelError}
                </p>
              )}
            </div>

            {/* Wiki Page URL (optional — prominently highlighted as faster adoption) */}
            <div className="ap-field ap-field--wiki">
              <div className="ap-field__label-row">
                <label htmlFor="prop-wiki" className="ap-field__label">
                  {copy.proposals.fieldWikiUrl}
                </label>
                <span className="ap-badge ap-badge--wiki">★ {copy.proposals.fieldWikiBadge}</span>
              </div>
              <p className="ap-field__hint">{copy.proposals.fieldWikiHint}</p>
              <input
                id="prop-wiki"
                name="wikiUrl"
                type="url"
                inputMode="url"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="ap-input"
                value={wikiUrl}
                aria-invalid={Boolean(wikiError)}
                aria-describedby={wikiError ? "prop-wiki-err" : undefined}
                onChange={(e) => {
                  setWikiUrl(e.target.value);
                  setServerErrors((prev) => ({ ...prev, wikiUrl: undefined }));
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, wikiUrl: true }))}
              />
              {wikiError && (
                <p id="prop-wiki-err" className="ap-field__error">
                  {wikiError}
                </p>
              )}
            </div>

            {/* Notes */}
            <div className="ap-field">
              <label htmlFor="prop-notes" className="ap-field__label">
                {copy.proposals.fieldNotes}
              </label>
              <p className="ap-field__hint">{copy.proposals.fieldNotesHint}</p>
              <textarea
                id="prop-notes"
                name="notes"
                rows={3}
                maxLength={500}
                className="ap-input ap-textarea"
                value={notes}
                aria-invalid={Boolean(notesError)}
                aria-describedby={notesError ? "prop-notes-err" : undefined}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, notes: true }))}
              />
              {notesError && (
                <p id="prop-notes-err" className="ap-field__error">
                  {notesError}
                </p>
              )}
            </div>

            {/* Cloudflare Turnstile Widget */}
            {config.proposalsWriteEnabled && config.turnstileSiteKey && (
              <div className="ap-field">
                <span className="ap-field__label">{copy.proposals.turnstileLabel}</span>
                <div ref={turnstileHostRef} className="ap-turnstile-slot" />
                {turnstileError && <p className="ap-field__error">{turnstileError}</p>}
              </div>
            )}

            {/* Static-preview fallback notice */}
            {!config.proposalsWriteEnabled && (
              <p className="ap-field__hint">{copy.proposals.submitFallbackHint}</p>
            )}

            <div className="ap-form__actions">
              <button
                type="button"
                className="ap-btn ap-btn--secondary"
                onClick={() => dialogRef.current?.close()}
              >
                {copy.proposals.cancelBtn}
              </button>
              <button
                type="submit"
                className={`ap-btn ap-btn--primary ${activeDuplicate ? "is-blocked" : ""}`}
                disabled={submitting}
                aria-disabled={Boolean(activeDuplicate) || undefined}
              >
                {submitting
                  ? copy.proposals.submittingBtn
                  : config.proposalsWriteEnabled
                    ? copy.proposals.submitBtn
                    : `${copy.proposals.openGithubIssue} ↗`}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
