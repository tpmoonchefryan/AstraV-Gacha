import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, webkit } from "playwright-core";
import { preview } from "vite";

const gameOrigin = new URL(process.argv[2]).origin;
const readContent = async (path) => JSON.parse(await readFile("dist-portal/content/" + path, "utf8"));
const index = await readContent("index.json");
const shard = index.shards.nijisanji;
const pack = await readContent(shard.path);
const firstRole = index.roles.find(role => role.shard === "nijisanji" && !role.isSensitive);
const outfit = pack.roles.find(role => role.id === firstRole.id).dna.outfits[0];
const translations = await readContent(shard.localized.en.path);
const translatedName = translations["outfit." + firstRole.roleNum + "." + outfit.id];
assert.ok(translatedName && translatedName !== outfit.name);

// Use a smaller content pack so compiled-in totals cannot pass the UI checks.
const removedRole = index.roles.at(-1);
const fixture = {
  ...index,
  roles: index.roles.slice(0, -1),
  roleCount: index.roleCount - 1,
  outfitCount: index.outfitCount - removedRole.outfitCount,
};
const removedShard = index.shards[removedRole.shard];
fixture.shards = {
  ...index.shards,
  [removedRole.shard]: { ...removedShard, roleCount: removedShard.roleCount - 1, outfitCount: removedShard.outfitCount - removedRole.outfitCount },
};
const roleCount = fixture.roleCount.toLocaleString("en");
const outfitCount = fixture.outfitCount.toLocaleString("en");

async function checkPortal(browserType, portalOrigin) {
  const browser = await browserType.launch();
  try {
    const context = await browser.newContext({
      locale: "zh-CN", viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: "block",
    });
    await context.addInitScript(({ gameOrigin, portalOrigin }) => {
      if (location.origin === gameOrigin) localStorage.setItem("astrav-gacha.locale", "en");
      if (location.origin === portalOrigin) localStorage.setItem("astrav-portal.lang", "ja");
    }, { gameOrigin, portalOrigin });
    await context.route(portalOrigin + "/api/config", route => route.fulfill({ json: { proposalsWriteEnabled: false } }));
    await context.route(portalOrigin + "/api/proposals*", route => route.fulfill({ json: { proposals: [] } }));
    await context.route(portalOrigin + "/content/index.json", route => route.fulfill({ json: fixture }));
    const game = await context.newPage();
    await game.goto(gameOrigin);
    await game.locator(".av-mobile-nav button").last().click();
    const link = game.getByTestId("profile-propose-btn");
    const target = new URL(await link.getAttribute("href"));
    assert.equal(target.origin, "https://index.vgacha.tcrn-platform.com");
    assert.equal(target.searchParams.get("lang"), "en");
    // Follow the game's link against the portal built from the same checkout.
    const page = await context.newPage();
    await page.goto(portalOrigin + target.pathname + target.search);
    const dialog = page.getByRole("dialog");
    await dialog.getByText("Propose a VTuber", { exact: true }).waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), "en");

    await page.goto(portalOrigin + "/?lang=en");
    const hero = page.getByTestId("hero-info-card");
    await hero.getByText("Browse " + roleCount + " VTubers", { exact: true }).waitFor();
    await hero.getByText(outfitCount, { exact: true }).waitFor();
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    assert.ok(description.includes(roleCount) && description.includes(outfitCount), description);

    const gate = Promise.withResolvers();
    let requests = 0;
    await page.route(portalOrigin + "/content/" + shard.localized.en.path, async route => {
      requests++;
      if (requests === 1) return route.fulfill({ status: 503, body: "temporarily unavailable" });
      await gate.promise;
      return route.fulfill({ json: translations });
    });
    const failedTranslation = page.waitForResponse(res => res.url().endsWith(shard.localized.en.path) && res.status() === 503);
    await page.goto(portalOrigin + "/roster?lang=en", { waitUntil: "domcontentloaded" });
    await failedTranslation;
    const firstCell = page.locator(".ap-outfit-strip .ap-outfit-cell").first();
    await firstCell.getByText(outfit.name, { exact: true }).waitFor();

    // Reconnect after the shard has rendered. Both gallery and open viewer must update.
    await firstCell.click();
    const zoom = page.getByTestId("portal-zoom-dialog");
    await zoom.getByText(outfit.name, { exact: true }).first().waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    gate.resolve();
    await zoom.getByText(translatedName, { exact: true }).first().waitFor();
    await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).first().click();
    await firstCell.getByText(translatedName, { exact: true }).waitFor();
    assert.equal(requests, 2);

    // Also exercise the original first-load race with a successful, delayed response.
    const late = Promise.withResolvers();
    await page.route(portalOrigin + "/content/" + shard.localized.en.path, async route => {
      await late.promise;
      return route.fulfill({ json: translations });
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    await firstCell.getByText(outfit.name, { exact: true }).waitFor();
    late.resolve();
    await firstCell.getByText(translatedName, { exact: true }).waitFor();
    console.log(browserType.name() + ": mobile portal proposal language, content counts and outfit translations passed");
  } finally {
    await browser.close();
  }
}

const server = await preview({
  configFile: "portal/vite.portal.config.ts", preview: { host: "127.0.0.1", port: 0, strictPort: true },
});
try {
  const portalOrigin = new URL(server.resolvedUrls.local[0]).origin;
  const html = await (await fetch(portalOrigin)).text();
  assert.ok(html.includes(index.roleCount.toLocaleString("en") + " VTubers and " + index.outfitCount.toLocaleString("en") + " pixel-art outfits"));
  for (const browser of [webkit, chromium]) await checkPortal(browser, portalOrigin);
} finally {
  await server.close();
}
