import { describe, expect, it } from "vitest";
import {
  handlePortalRequest,
  type MinimalExecutionContext,
  type MinimalKVNamespace,
  type PortalWorkerEnv,
} from "./index";

function createMemoryKv(): MinimalKVNamespace & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    async get(key) {
      return store.get(key) ?? null;
    },
    async put(key, value) {
      store.set(key, value);
    },
  };
}

function createMockCtx(): MinimalExecutionContext & { tasks: Promise<unknown>[] } {
  const tasks: Promise<unknown>[] = [];
  return {
    tasks,
    waitUntil(p) {
      tasks.push(p);
    },
  };
}

function createMockAssets(roles = [
  {
    id: "vt-0001",
    roleNum: 1,
    primaryWallet: "NIJISANJI",
    names: { native: "月ノ美兎", zh: "月之美兔", en: "Tsukino Mito" },
  },
]) {
  return {
    async fetch(input: Request | URL | string) {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url);
      if (url.pathname === "/content/index.json") {
        return new Response(JSON.stringify({ roles }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("STATIC OK", { status: 200 });
    },
  };
}

describe("portal worker API", () => {
  it("serves public runtime config on GET /api/config", async () => {
    const env: PortalWorkerEnv = {
      ASSETS: createMockAssets(),
      GITHUB_REPO: "tpmoonchefryan/AstraV-Gacha",
      GITHUB_TOKEN: "test-token",
      TURNSTILE_SITE_KEY: "0x4AAA_SITE",
      TURNSTILE_SECRET: "0x4AAA_SECRET",
    };
    const res = await handlePortalRequest(
      new Request("https://index.vgacha.tcrn-platform.com/api/config"),
      env,
      createMockCtx(),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as Record<string, unknown>;
    expect(data.turnstileSiteKey).toBe("0x4AAA_SITE");
    expect(data.proposalsWriteEnabled).toBe(true);
    expect(data).not.toHaveProperty("GITHUB_TOKEN");
    expect(data).not.toHaveProperty("TURNSTILE_SECRET");
  });

  it("lists proposals from GitHub and caches in KV", async () => {
    const kv = createMemoryKv();
    const ctx = createMockCtx();
    let githubCalls = 0;
    const mockFetch: typeof fetch = async () => {
      githubCalls++;
      return new Response(
        JSON.stringify([
          {
            number: 11,
            html_url: "https://github.com/tpmoonchefryan/AstraV-Gacha/issues/11",
            title: "[VTuber Proposal] Nova (Independent)",
            body: `<!-- astrav-proposal:v1 ${JSON.stringify({
              name: "Nova",
              aliases: [],
              faction: "Independent",
              platforms: ["youtube"],
              channelUrl: "https://www.youtube.com/@NovaVt",
              channelKey: "yt:@novavt",
              nameKeys: ["nova"],
              wikiUrl: null,
            })} -->`,
            state: "open",
            created_at: "2026-12-05T00:00:00Z",
            labels: [{ name: "vtuber-proposal" }],
            reactions: { "+1": 3 },
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const env: PortalWorkerEnv = { ASSETS: createMockAssets(), PROPOSALS_KV: kv };

    const res1 = await handlePortalRequest(
      new Request("https://index.vgacha.tcrn-platform.com/api/proposals"),
      env,
      ctx,
      mockFetch,
    );
    expect(res1.status).toBe(200);
    await Promise.all(ctx.tasks);
    const body1 = (await res1.json()) as { proposals: unknown[]; source: string };
    expect(body1.source).toBe("github");
    expect(body1.proposals).toHaveLength(1);
    expect(githubCalls).toBe(1);

    // Second request hits KV cache
    const res2 = await handlePortalRequest(
      new Request("https://index.vgacha.tcrn-platform.com/api/proposals"),
      env,
      ctx,
      mockFetch,
    );
    const body2 = (await res2.json()) as { proposals: unknown[]; source: string };
    expect(body2.source).toBe("kv-cache");
    expect(githubCalls).toBe(1);
  });

  it("enforces Turnstile fail-closed with action and hostname checks", async () => {
    const env: PortalWorkerEnv = {
      ASSETS: createMockAssets(),
      GITHUB_TOKEN: "tok",
      TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "index.vgacha.tcrn-platform.com",
    };

    const mockFetchBadHost: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("turnstile/v0/siteverify")) {
        return new Response(
          JSON.stringify({ success: true, action: "propose_vtuber", hostname: "evil.example.com" }),
          { status: 200 },
        );
      }
      throw new Error("Should not reach GitHub when Turnstile hostname mismatches");
    };

    const res = await handlePortalRequest(
      new Request("https://index.vgacha.tcrn-platform.com/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Fresh VTuber",
          faction: "Independent",
          platforms: ["youtube"],
          channelUrl: "https://www.youtube.com/@FreshVT",
          turnstileToken: "valid-looking-token",
        }),
      }),
      env,
      createMockCtx(),
      mockFetchBadHost,
    );
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("turnstile_failed");
  });

  it("blocks duplicate VTubers already in the current roster with 409 Conflict", async () => {
    const env: PortalWorkerEnv = {
      ASSETS: createMockAssets(),
      GITHUB_TOKEN: "tok",
    };
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify([]), { status: 200 });

    const res = await handlePortalRequest(
      new Request("https://index.vgacha.tcrn-platform.com/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "月之美兔",
          faction: "NIJISANJI",
          platforms: ["youtube"],
          channelUrl: "https://www.youtube.com/@TsukinoMito",
        }),
      }),
      env,
      createMockCtx(),
      mockFetch,
    );

    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: string; match: { kind: string; role: { id: string } } };
    expect(body.error).toBe("duplicate");
    expect(body.match.kind).toBe("roster");
    expect(body.match.role.id).toBe("vt-0001");
  });

  it("creates a GitHub Issue on valid non-duplicate submission and returns 201", async () => {
    const kv = createMemoryKv();
    const ctx = createMockCtx();
    const env: PortalWorkerEnv = {
      ASSETS: createMockAssets(),
      GITHUB_TOKEN: "tok",
      TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "index.vgacha.tcrn-platform.com",
      PROPOSALS_KV: kv,
    };

    const createdIssues: Array<Record<string, unknown>> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("turnstile/v0/siteverify")) {
        return new Response(
          JSON.stringify({
            success: true,
            action: "propose_vtuber",
            hostname: "index.vgacha.tcrn-platform.com",
          }),
          { status: 200 },
        );
      }
      if (url.includes("/issues?") && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.endsWith("/issues") && init?.method === "POST") {
        const parsedPayload = JSON.parse(String(init.body)) as Record<string, unknown>;
        createdIssues.push(parsedPayload);
        return new Response(
          JSON.stringify({
            number: 99,
            html_url: "https://github.com/tpmoonchefryan/AstraV-Gacha/issues/99",
            title: parsedPayload.title,
            body: parsedPayload.body,
            state: "open",
            created_at: "2026-12-05T06:00:00Z",
            labels: [{ name: "vtuber-proposal" }, { name: "status:pending" }],
            reactions: { "+1": 0 },
          }),
          { status: 201 },
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    };

    const res = await handlePortalRequest(
      new Request("https://index.vgacha.tcrn-platform.com/api/proposals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "CF-Connecting-IP": "203.0.113.10",
        },
        body: JSON.stringify({
          name: "Comet Aria",
          aliases: ["彗星艾莉亚"],
          faction: "Independent",
          platforms: ["bilibili", "youtube"],
          channelUrl: "https://space.bilibili.com/556677",
          wikiUrl: "https://zh.moegirl.org.cn/Comet_Aria",
          notes: "Debuted 2025",
          turnstileToken: "ok-token",
        }),
      }),
      env,
      ctx,
      mockFetch,
    );

    expect(res.status).toBe(201);
    await Promise.all(ctx.tasks);
    const body = (await res.json()) as { proposal: { issueNumber: number; hasWiki: boolean; channelKey: string } };
    expect(body.proposal.issueNumber).toBe(99);
    expect(body.proposal.hasWiki).toBe(true);
    expect(body.proposal.channelKey).toBe("bili:556677");
    expect(createdIssues[0]?.labels).toEqual(["vtuber-proposal", "status:pending"]);
    expect(kv.store.get("rl:prop:203.0.113.10")).toBe("1");
  });

  it("passes non-API requests including sitemap, robots, and page routes through to ASSETS", async () => {
    const env: PortalWorkerEnv = { ASSETS: createMockAssets() };
    for (const pathname of ["/", "/roster", "/gameplay", "/proposals", "/sitemap.xml", "/robots.txt"]) {
      const res = await handlePortalRequest(
        new Request(`https://index.vgacha.tcrn-platform.com${pathname}`),
        env,
        createMockCtx(),
      );
      expect(res.status).toBe(200);
      expect(await res.text()).toBe("STATIC OK");
    }
  });
});
