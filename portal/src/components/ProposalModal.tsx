import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  BrandIcon,
  Button,
  Card,
  Checkbox,
  Dialog,
  Heading,
  Icon,
  InlineAlert,
  Input,
  LinkButton,
  Select,
  Text,
  Textarea,
  type SelectOption,
} from "@tcrn/ui-react/approved";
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

  const factionOptions = useMemo<SelectOption[]>(
    () =>
      VALID_FACTIONS.map((opt) => ({
        value: opt,
        label: copy.proposals.factions[opt],
      })),
    [copy.proposals.factions],
  );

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
    const code = serverErrors[key] ?? (touched[key] || submittedOnce ? validation.errors[key] : undefined);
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

  function togglePlatform(p: ProposalPlatformId) {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p],
    );
    setTouched((prev) => ({ ...prev, platforms: true }));
    setServerErrors((prev) => ({ ...prev, platforms: undefined }));
  }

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
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      surface="panel"
      size="lg"
      title={copy.proposals.modalTitle}
      subtitle={copy.proposals.modalLead}
      closeLabel={copy.roster.close}
    >
      <div className="ap-proposal-modal-body" data-testid="proposal-modal-dialog">
        <div className="ap-sr-only" aria-live="polite" aria-atomic="true">
          {liveStatus}
        </div>

        {createdProposal ? (
          <InlineAlert tone="positive">
            <div className="ap-alert-stack">
              <Heading level={4} visualLevel={4}>
                {copy.proposals.successTitle}
              </Heading>
              <Text size="body">
                {copy.proposals.successDesc.replace("{number}", String(createdProposal.issueNumber))}
              </Text>
              <div className="ap-action-row">
                <LinkButton
                  href={createdProposal.issueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="primary"
                  size="sm"
                >
                  <BrandIcon name="github" size="sm" decorative />
                  {copy.proposals.successViewIssue} (#{createdProposal.issueNumber})
                </LinkButton>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    resetForm();
                    onClose();
                  }}
                >
                  {copy.roster.close}
                </Button>
              </div>
            </div>
          </InlineAlert>
        ) : (
          <form className="ap-form" onSubmit={handleSubmit} noValidate>
            {activeDuplicate && (
              <div id="proposal-duplicate-alert" tabIndex={-1}>
                <InlineAlert tone="warning" role="alert">
                  <div className="ap-alert-stack">
                    {activeDuplicate.kind === "roster" ? (
                      <>
                        <Text size="body" tone="strong">
                          {copy.proposals.duplicateRosterTitle}
                        </Text>
                        <Text size="meta">
                          {copy.proposals.duplicateRosterDesc
                            .replace("{name}", formatRoleDisplayName(activeDuplicate.role.names, locale))
                            .replace("{faction}", activeDuplicate.role.primaryWallet)}
                        </Text>
                        <div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              onJumpToRosterRole(activeDuplicate.role.id);
                              onClose();
                            }}
                          >
                            {copy.proposals.duplicateRosterAction}
                            <Icon name="arrow-right" size="sm" decorative />
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <Text size="body" tone="strong">
                          {copy.proposals.duplicateProposalTitle.replace(
                            "{number}",
                            String(activeDuplicate.proposal.issueNumber),
                          )}
                        </Text>
                        <Text size="meta">
                          {copy.proposals.duplicateProposalDesc
                            .replace("{name}", activeDuplicate.proposal.name)
                            .replace("{number}", String(activeDuplicate.proposal.issueNumber))}
                        </Text>
                        <div>
                          <LinkButton
                            href={activeDuplicate.proposal.issueUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            variant="secondary"
                            size="sm"
                          >
                            <BrandIcon name="github" size="sm" decorative />
                            {copy.proposals.duplicateProposalAction.replace(
                              "{number}",
                              String(activeDuplicate.proposal.issueNumber),
                            )}
                          </LinkButton>
                        </div>
                      </>
                    )}
                  </div>
                </InlineAlert>
              </div>
            )}

            {submitBannerError && (
              <InlineAlert tone="danger" role="alert">
                <div className="ap-alert-stack">
                  <Text size="body">{submitBannerError}</Text>
                  {validation.ok && (
                    <div>
                      <LinkButton
                        href={fallbackGithubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="secondary"
                        size="sm"
                      >
                        <BrandIcon name="github" size="sm" decorative />
                        {copy.proposals.openGithubIssue}
                      </LinkButton>
                    </div>
                  )}
                </div>
              </InlineAlert>
            )}

            <div className="ap-field" data-tcrn-field-column="">
              <label htmlFor="prop-name" className="ap-field__label">
                {copy.proposals.fieldName}{" "}
                <span className="ap-required" aria-hidden="true">
                  *
                </span>
              </label>
              <Text size="caption">{copy.proposals.fieldNameHint}</Text>
              <Input
                id="prop-name"
                name="name"
                type="text"
                required
                maxLength={80}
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
                <Text id="prop-name-err" size="caption" className="ap-field__error">
                  {nameError}
                </Text>
              )}
            </div>

            <div className="ap-field" data-tcrn-field-column="">
              <label htmlFor="prop-aliases" className="ap-field__label">
                {copy.proposals.fieldAliases}
              </label>
              <Text size="caption">{copy.proposals.fieldAliasesHint}</Text>
              <Input
                id="prop-aliases"
                name="aliases"
                type="text"
                maxLength={240}
                value={aliasesInput}
                onChange={(e) => {
                  setAliasesInput(e.target.value);
                  setServerDuplicate(null);
                }}
              />
            </div>

            <div className="ap-field" data-tcrn-field-column="">
              <label htmlFor="prop-faction" className="ap-field__label">
                {copy.proposals.fieldFaction}{" "}
                <span className="ap-required" aria-hidden="true">
                  *
                </span>
              </label>
              <Select
                id="prop-faction"
                name="faction"
                required
                options={factionOptions}
                value={faction}
                aria-invalid={Boolean(factionError)}
                aria-describedby={factionError ? "prop-faction-err" : undefined}
                onChange={(e) => {
                  setFaction(e.target.value as ProposalFactionOption);
                  setTouched((prev) => ({ ...prev, faction: true }));
                }}
              />
              {factionError && (
                <Text id="prop-faction-err" size="caption" className="ap-field__error">
                  {factionError}
                </Text>
              )}
            </div>

            <fieldset
              className="ap-fieldset"
              aria-describedby={platformsError ? "prop-platforms-err" : undefined}
            >
              <legend className="ap-field__label">
                {copy.proposals.fieldPlatforms}{" "}
                <span className="ap-required" aria-hidden="true">
                  *
                </span>
              </legend>
              <div className="ap-checkbox-row">
                {VALID_PLATFORMS.map((platform) => {
                  const checked = platforms.includes(platform);
                  return (
                    <label key={platform} className="ap-checkbox-item">
                      <Checkbox
                        id={`prop-platform-${platform}`}
                        checked={checked}
                        onChange={() => togglePlatform(platform)}
                      />
                      <span>{copy.proposals.platforms[platform]}</span>
                    </label>
                  );
                })}
              </div>
              {platformsError && (
                <Text id="prop-platforms-err" size="caption" className="ap-field__error">
                  {platformsError}
                </Text>
              )}
            </fieldset>

            <div className="ap-field" data-tcrn-field-column="">
              <label htmlFor="prop-channel" className="ap-field__label">
                {copy.proposals.fieldChannelUrl}{" "}
                <span className="ap-required" aria-hidden="true">
                  *
                </span>
              </label>
              <Text size="caption">{copy.proposals.fieldChannelUrlHint}</Text>
              <Input
                id="prop-channel"
                name="channelUrl"
                type="url"
                inputMode="url"
                required
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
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
                <Text id="prop-channel-err" size="caption" className="ap-field__error">
                  {channelError}
                </Text>
              )}
            </div>

            <Card tone="quiet" className="ap-wiki-field-card">
              <div className="ap-field" data-tcrn-field-column="">
                <div className="ap-field__label-row">
                  <label htmlFor="prop-wiki" className="ap-field__label">
                    {copy.proposals.fieldWikiUrl}
                  </label>
                  <Badge tone="positive">★ {copy.proposals.fieldWikiBadge}</Badge>
                </div>
                <Text size="caption">{copy.proposals.fieldWikiHint}</Text>
                <Input
                  id="prop-wiki"
                  name="wikiUrl"
                  type="url"
                  inputMode="url"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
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
                  <Text id="prop-wiki-err" size="caption" className="ap-field__error">
                    {wikiError}
                  </Text>
                )}
              </div>
            </Card>

            <div className="ap-field" data-tcrn-field-column="">
              <label htmlFor="prop-notes" className="ap-field__label">
                {copy.proposals.fieldNotes}
              </label>
              <Text size="caption">{copy.proposals.fieldNotesHint}</Text>
              <Textarea
                id="prop-notes"
                name="notes"
                rows={3}
                maxLength={500}
                value={notes}
                aria-invalid={Boolean(notesError)}
                aria-describedby={notesError ? "prop-notes-err" : undefined}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, notes: true }))}
              />
              {notesError && (
                <Text id="prop-notes-err" size="caption" className="ap-field__error">
                  {notesError}
                </Text>
              )}
            </div>

            {config.proposalsWriteEnabled && config.turnstileSiteKey && (
              <div className="ap-field">
                <span className="ap-field__label">{copy.proposals.turnstileLabel}</span>
                <div ref={turnstileHostRef} className="ap-turnstile-slot" />
                {turnstileError && (
                  <Text size="caption" className="ap-field__error">
                    {turnstileError}
                  </Text>
                )}
              </div>
            )}

            {!config.proposalsWriteEnabled && (
              <InlineAlert tone="neutral">{copy.proposals.submitFallbackHint}</InlineAlert>
            )}

            <div className="ap-form__actions">
              <Button type="button" variant="secondary" size="md" onClick={onClose}>
                {copy.proposals.cancelBtn}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={submitting}
                aria-disabled={Boolean(activeDuplicate) || undefined}
              >
                {submitting
                  ? copy.proposals.submittingBtn
                  : config.proposalsWriteEnabled
                    ? copy.proposals.submitBtn
                    : copy.proposals.openGithubIssue}
                {!config.proposalsWriteEnabled && <Icon name="external-link" size="sm" decorative />}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Dialog>
  );
}
