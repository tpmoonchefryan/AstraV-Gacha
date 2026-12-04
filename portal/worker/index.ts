import type { ContentIndexManifest } from "../../src/lib/content-types";
import {
  findDuplicateMatch,
  formatProposalIssueBody,
  formatProposalIssueTitle,
  parseProposalIssue,
  validateProposalInput,
  type GitHubIssueLike,
  type ProposalSubmissionInput,
  type ProposalSummary,
  type RosterMatchCandidate,
} from "../src/lib/proposal-normalization";

export interface AssetsFetcher {
  fetch(input: Request | URL | string, init?: RequestInit): Promise<Response>;
}

export interface MinimalKVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface MinimalExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface PortalWorkerEnv {
  ASSETS: AssetsFetcher;
  GITHUB_REPO?: string;
  GITHUB_TOKEN?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_HOSTNAMES?: string;
  PROPOSALS_KV?: MinimalKVNamespace;
}

const DEFAULT_REPO = "tpmoonchefryan/AstraV-Gacha";
const PROPOSALS_CACHE_KEY = "astrav:proposals:v1";
const PROPOSALS_CACHE_TTL_SEC = 180;
const RATE_LIMIT_WINDOW_SEC = 3600;
const RATE_LIMIT_MAX_PER_HOUR = 5;
const MAX_POST_BODY_BYTES = 16_384;
const UPSTREAM_TIMEOUT_MS = 10_000;
const TURNSTILE_ACTION = "propose_vtuber";

interface CachedProposalsPayload {
  proposals: ProposalSummary[];
  cachedAt: string;
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function githubHeaders(env: PortalWorkerEnv, hasJsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "AstraV-Gacha-Portal/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (hasJsonBody) {
    headers["Content-Type"] = "application/json; charset=utf-8";
  }
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }
  return headers;
}

export async function fetchGitHubProposals(
  env: PortalWorkerEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<ProposalSummary[]> {
  const repo = (env.GITHUB_REPO || DEFAULT_REPO).trim();
  const url = `https://api.github.com/repos/${repo}/issues?labels=vtuber-proposal&state=all&per_page=100&sort=created&direction=desc`;
  const res = await fetchImpl(url, {
    method: "GET",
    headers: githubHeaders(env),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`GitHub issues list failed with HTTP ${res.status}`);
  }
  const raw = (await res.json()) as unknown;
  if (!Array.isArray(raw)) return [];
  const proposals: ProposalSummary[] = [];
  for (const item of raw) {
    const parsed = parseProposalIssue(item as GitHubIssueLike);
    if (parsed) proposals.push(parsed);
  }
  return proposals;
}

async function loadRosterCandidates(
  request: Request,
  env: PortalWorkerEnv,
): Promise<RosterMatchCandidate[]> {
  const indexUrl = new URL("/content/index.json", request.url);
  const res = await env.ASSETS.fetch(new Request(indexUrl.toString(), { method: "GET" }));
  if (!res.ok) {
    throw new Error(`Failed to read roster index from ASSETS (HTTP ${res.status})`);
  }
  const manifest = (await res.json()) as ContentIndexManifest;
  return (manifest.roles ?? []).map((role) => ({
    id: role.id,
    roleNum: role.roleNum,
    primaryWallet: role.primaryWallet,
    names: role.names,
  }));
}

async function verifyTurnstileToken(
  token: string,
  remoteIp: string | null,
  env: PortalWorkerEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; reason?: string }> {
  if (!token || token.length > 2048) {
    return { ok: false, reason: "missing_token" };
  }
  if (!env.TURNSTILE_SECRET) {
    return { ok: false, reason: "missing_secret" };
  }

  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET);
  form.append("response", token);
  if (remoteIp) form.append("remoteip", remoteIp);

  const res = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!res.ok) {
    return { ok: false, reason: `siteverify_http_${res.status}` };
  }

  const outcome = (await res.json()) as {
    success?: boolean;
    action?: string;
    hostname?: string;
    "error-codes"?: string[];
  };

  if (outcome.success !== true) {
    return { ok: false, reason: (outcome["error-codes"] ?? []).join(",") || "failed" };
  }

  if (outcome.action !== TURNSTILE_ACTION) {
    return { ok: false, reason: "action_mismatch" };
  }

  const allowedHostnames = new Set(
    (env.TURNSTILE_HOSTNAMES || "index.vgacha.tcrn-platform.com")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
  if (!outcome.hostname || !allowedHostnames.has(outcome.hostname.toLowerCase())) {
    return { ok: false, reason: "hostname_mismatch" };
  }

  return { ok: true };
}

async function checkRateLimit(
  env: PortalWorkerEnv,
  remoteIp: string | null,
): Promise<{ allowed: boolean; count: number; key: string | null }> {
  if (!env.PROPOSALS_KV || !remoteIp) {
    return { allowed: true, count: 0, key: null };
  }
  const key = `rl:prop:${remoteIp}`;
  const raw = await env.PROPOSALS_KV.get(key);
  const count = raw ? Number.parseInt(raw, 10) || 0 : 0;
  return { allowed: count < RATE_LIMIT_MAX_PER_HOUR, count, key };
}

export async function handlePortalRequest(
  request: Request,
  env: PortalWorkerEnv,
  ctx: MinimalExecutionContext,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const url = new URL(request.url);
  const repo = (env.GITHUB_REPO || DEFAULT_REPO).trim();

  // 1. Public runtime config
  if (url.pathname === "/api/config") {
    if (request.method !== "GET") {
      return jsonResponse({ error: "method_not_allowed" }, 405, { Allow: "GET" });
    }
    const turnstileEnabled = Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET);
    return jsonResponse(
      {
        repo,
        repoUrl: `https://github.com/${repo}`,
        turnstileSiteKey: turnstileEnabled ? env.TURNSTILE_SITE_KEY : "",
        proposalsWriteEnabled: Boolean(env.GITHUB_TOKEN),
      },
      200,
      { "Cache-Control": "public, max-age=60" },
    );
  }

  // 2. Proposals list & creation
  if (url.pathname === "/api/proposals") {
    if (request.method === "GET") {
      const forceRefresh = url.searchParams.get("refresh") === "1";
      if (!forceRefresh && env.PROPOSALS_KV) {
        try {
          const cachedRaw = await env.PROPOSALS_KV.get(PROPOSALS_CACHE_KEY);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw) as CachedProposalsPayload;
            return jsonResponse(
              {
                proposals: cached.proposals,
                cachedAt: cached.cachedAt,
                source: "kv-cache",
              },
              200,
              { "Cache-Control": "public, max-age=60, stale-while-revalidate=120" },
            );
          }
        } catch {
          // Fall through to live GitHub fetch
        }
      }

      try {
        const proposals = await fetchGitHubProposals(env, fetchImpl);
        const cachedAt = new Date().toISOString();
        if (env.PROPOSALS_KV) {
          ctx.waitUntil(
            env.PROPOSALS_KV.put(
              PROPOSALS_CACHE_KEY,
              JSON.stringify({ proposals, cachedAt }),
              { expirationTtl: PROPOSALS_CACHE_TTL_SEC },
            ).catch(() => undefined),
          );
        }
        return jsonResponse(
          { proposals, cachedAt, source: "github" },
          200,
          { "Cache-Control": "public, max-age=60, stale-while-revalidate=120" },
        );
      } catch {
        return jsonResponse(
          { error: "server_unavailable" },
          502,
          { "Cache-Control": "no-store" },
        );
      }
    }

    if (request.method === "POST") {
      if (!env.GITHUB_TOKEN) {
        return jsonResponse(
          { error: "server_unavailable" },
          503,
          { "Cache-Control": "no-store" },
        );
      }

      const contentLengthHeader = request.headers.get("Content-Length");
      if (contentLengthHeader && Number.parseInt(contentLengthHeader, 10) > MAX_POST_BODY_BYTES) {
        return jsonResponse({ error: "payload_too_large" }, 413, { "Cache-Control": "no-store" });
      }

      const rawText = await request.text();
      if (new TextEncoder().encode(rawText).byteLength > MAX_POST_BODY_BYTES) {
        return jsonResponse({ error: "payload_too_large" }, 413, { "Cache-Control": "no-store" });
      }

      let payload: (ProposalSubmissionInput & { turnstileToken?: string }) | null = null;
      try {
        payload = JSON.parse(rawText) as ProposalSubmissionInput & { turnstileToken?: string };
      } catch {
        return jsonResponse({ error: "invalid_json" }, 400, { "Cache-Control": "no-store" });
      }

      if (!payload || typeof payload !== "object") {
        return jsonResponse({ error: "invalid_json" }, 400, { "Cache-Control": "no-store" });
      }

      const validation = validateProposalInput(payload);
      if (!validation.ok || !validation.normalized) {
        return jsonResponse(
          { error: "validation_failed", fields: validation.errors },
          400,
          { "Cache-Control": "no-store" },
        );
      }

      const remoteIp = request.headers.get("CF-Connecting-IP");

      // Rate limit check (when KV is bound)
      const rate = await checkRateLimit(env, remoteIp);
      if (!rate.allowed) {
        return jsonResponse(
          { error: "rate_limited" },
          429,
          { "Cache-Control": "no-store", "Retry-After": String(RATE_LIMIT_WINDOW_SEC) },
        );
      }

      // Turnstile enforcement (fail-closed whenever TURNSTILE_SECRET or TURNSTILE_SITE_KEY is set)
      if (env.TURNSTILE_SECRET || env.TURNSTILE_SITE_KEY) {
        const verification = await verifyTurnstileToken(
          typeof payload.turnstileToken === "string" ? payload.turnstileToken.trim() : "",
          remoteIp,
          env,
          fetchImpl,
        );
        if (!verification.ok) {
          return jsonResponse(
            { error: "turnstile_failed" },
            403,
            { "Cache-Control": "no-store" },
          );
        }
      }

      // Authoritative 3-layer deduplication against the 649 included VTubers + live GitHub proposals
      let rosterCandidates: RosterMatchCandidate[];
      let liveProposals: ProposalSummary[];
      try {
        [rosterCandidates, liveProposals] = await Promise.all([
          loadRosterCandidates(request, env),
          fetchGitHubProposals(env, fetchImpl),
        ]);
      } catch {
        return jsonResponse(
          { error: "server_unavailable" },
          502,
          { "Cache-Control": "no-store" },
        );
      }

      const duplicate = findDuplicateMatch(
        {
          name: validation.normalized.name,
          aliases: validation.normalized.aliases,
          channelUrl: validation.normalized.channelUrl,
        },
        rosterCandidates,
        liveProposals,
      );

      if (duplicate) {
        return jsonResponse(
          { error: "duplicate", match: duplicate },
          409,
          { "Cache-Control": "no-store" },
        );
      }

      // Create GitHub Issue
      const createRes = await fetchImpl(`https://api.github.com/repos/${repo}/issues`, {
        method: "POST",
        headers: githubHeaders(env, true),
        body: JSON.stringify({
          title: formatProposalIssueTitle(validation.normalized.name, validation.normalized.faction),
          body: formatProposalIssueBody(validation.normalized),
          labels: ["vtuber-proposal", "status:pending"],
        }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });

      if (!createRes.ok) {
        return jsonResponse(
          { error: "server_unavailable" },
          502,
          { "Cache-Control": "no-store" },
        );
      }

      const createdIssue = (await createRes.json()) as GitHubIssueLike;
      const createdProposal = parseProposalIssue(createdIssue);
      if (!createdProposal) {
        return jsonResponse(
          { error: "server_unavailable" },
          502,
          { "Cache-Control": "no-store" },
        );
      }

      // Update rate limit & refresh KV cache asynchronously
      if (env.PROPOSALS_KV) {
        const updatedList = [createdProposal, ...liveProposals];
        ctx.waitUntil(
          Promise.all([
            env.PROPOSALS_KV.put(
              PROPOSALS_CACHE_KEY,
              JSON.stringify({ proposals: updatedList, cachedAt: new Date().toISOString() }),
              { expirationTtl: PROPOSALS_CACHE_TTL_SEC },
            ),
            rate.key
              ? env.PROPOSALS_KV.put(rate.key, String(rate.count + 1), {
                  expirationTtl: RATE_LIMIT_WINDOW_SEC,
                })
              : Promise.resolve(),
          ]).catch(() => undefined),
        );
      }

      return jsonResponse(
        { proposal: createdProposal },
        201,
        { "Cache-Control": "no-store" },
      );
    }

    return jsonResponse({ error: "method_not_allowed" }, 405, { Allow: "GET, POST" });
  }

  // 3. Static asset serving via Cloudflare Workers Assets binding
  return env.ASSETS.fetch(request);
}

export default {
  fetch(request: Request, env: PortalWorkerEnv, ctx: MinimalExecutionContext): Promise<Response> {
    return handlePortalRequest(request, env, ctx);
  },
};
