import assert from "node:assert/strict";
import { chromium, webkit } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:4173/";
const engines = process.argv[3] ? [process.argv[3]] : ["webkit", "chromium"];
const paintedMore = 'g[transform="translate(13, 181)"] rect[x="239"][y="416"]';

async function currentSave(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open("astrav-gacha", 2);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const entry = db.transaction("saves").objectStore("saves").get("current");
      entry.onsuccess = () => { db.close(); resolve(entry.result); };
      entry.onerror = () => { db.close(); reject(entry.error); };
    };
  }));
}

async function visibleCenter(locator, hitSelector) {
  return locator.evaluate((element, selector) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const point = { x: x + width / 2, y: y + height / 2 };
    const hit = document.elementFromPoint(point.x, point.y);
    const target = selector ? element.closest("[data-tactile-card], .tcrn-card-deck__summary-slot")?.querySelector(selector) : element;
    return { ...point, hittable: Boolean(hit && target?.contains(hit)),
      hit: hit?.tagName + "." + (hit?.getAttribute("class") ?? ""),
      target: target?.getBoundingClientRect().toJSON(), viewport: [innerWidth, innerHeight] };

  }, hitSelector);
}

async function tapVisible(page, locator, hitSelector) {
  await locator.scrollIntoViewIfNeeded();
  const deadline = Date.now() + 5000;
  let point = await visibleCenter(locator, hitSelector);
  while (!point.hittable && Date.now() < deadline) {
    await page.evaluate(() => new Promise(requestAnimationFrame));
    point = await visibleCenter(locator, hitSelector);
  }
  assert.ok(point.hittable, "the painted centre must receive a native tap: " + JSON.stringify(point));
  await page.touchscreen.tap(point.x, point.y);
}

async function faceUp(card) {
  await card.locator('.tcrn-tactile-card__front[aria-hidden="false"]').waitFor();
  await card.locator(".tcrn-tactile-card__inner").evaluate(async inner => {
    await new Promise(requestAnimationFrame);
    await Promise.all(inner.getAnimations().map(a => a.finished.catch(() => {})));
  });
}

async function checkTalents(page, face, keyboard = false) {
  const trigger = face.locator(".av-card-talents-more");
  const label = await trigger.getAttribute("aria-label");
  const count = Number(label.match(/\d+/u)[0]) + 2;
  if (keyboard) { await trigger.focus(); await page.keyboard.press("Enter"); }
  else await tapVisible(page, face.locator(paintedMore), ".av-card-talents-more");
  const dialog = page.getByRole("dialog", { name: "全部天赋词条" });
  await dialog.waitFor();
  const entries = await dialog.locator(".av-talent-row").evaluateAll(rows => rows.map(row => ({
    name: row.querySelector(".av-detail-box__strong").textContent,
    desc: row.querySelector(".av-detail-box__muted").textContent,
    tier: row.querySelector("[data-rarity-badge]").textContent,
  })));
  assert.equal(entries.length, count);
  assert.ok(entries.every(t => t.name?.trim() && t.desc?.trim()));
  const ranks = entries.map(t => ["N", "R", "SR", "SSR", "UR"].indexOf(t.tier));
  assert.ok(ranks.every((r, i) => r >= 0 && (i === 0 || ranks[i - 1] >= r)));
  if (keyboard) await page.keyboard.press("Escape");
  else await dialog.getByRole("button", { name: "关闭" }).tap();
  await dialog.waitFor({ state: "detached" });
  assert.ok(await trigger.evaluate(e => document.activeElement === e));
  return count;
}

async function swipeUp(page, session) {
  const { width, height } = page.viewportSize();
  const x = Math.round(width / 2), start = Math.round(height * 0.83), end = Math.round(height * 0.25);
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: start }] });
  for (let part = 1; part <= 8; part++) {
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: start + (end - start) * part / 8 }] });
    await page.waitForTimeout(22);
  }
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function run(engine) {
  const browser = await ({ chromium, webkit }[engine]).launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 740 }, locale: "zh-CN", isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(10_000);
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(url, { waitUntil: "domcontentloaded" });
    const prep = page.getByTestId("draw-prep-stage"), tabs = page.locator(".av-mobile-nav button");
    await prep.waitFor();
    const version = await page.evaluate(() => fetch("/sw-manifest.json", { cache: "no-store" }).then(res => res.json()));
    assert.ok(version.shellAssets.includes(await page.locator('script[src^="/assets/index-"]').getAttribute("src")));
    const base = await currentSave(page);
    const inventory = [{ packId: "oshi:247:special", tier: "special", scope: { type: "oshi", roleNum: 247 }, quantity: 11 }];
    await tabs.nth(4).tap();
    await page.getByRole("textbox", { name: /导入存档文本/ }).fill(JSON.stringify({ ...base, inventory }));
    await page.getByRole("button", { name: "备份原档并覆盖导入" }).tap();
    await page.getByText("存档已导入，原存档已保存至恢复备份", { exact: true }).waitFor();
    await tabs.nth(0).tap();

    await prep.locator(".av-prep-cta-row button").first().tap();
    const single = page.getByTestId("single-reveal").locator("[data-tactile-card]");
    await faceUp(single);
    const singleTalents = await checkTalents(page, single);
    assert.equal(await single.getAttribute("data-flipped"), "false");
    await tapVisible(page, single);
    await single.locator('.tcrn-tactile-card__back[aria-hidden="false"]').waitFor();
    await page.locator(".av-reveal-topbar-actions").getByRole("button", { name: "返回", exact: true }).tap();

    await prep.locator(".av-prep-cta-row button").last().tap();
    const batch = page.getByTestId("batch-reveal");
    const top = batch.locator(".tcrn-card-deck__slot--d0 [data-tactile-card]");
    await batch.getByRole("button", { name: "翻开此卡" }).tap();
    await faceUp(top);
    await checkTalents(page, top);
    assert.equal(await batch.locator("[data-card-deck]").getAttribute("data-active-index"), "0");
    await batch.getByRole("button", { name: "下一张", exact: true }).last().tap();
    await batch.locator('[data-card-deck][data-active-index="1"]').waitFor();
    await faceUp(top);
    assert.equal(await batch.locator("[data-card-deck]").getAttribute("data-active-index"), "1");
    await batch.getByRole("button", { name: "全部翻开" }).tap();
    const summary = batch.locator('[data-summary="true"]'), viewport = page.locator(".av-summary-scroll");
    await summary.waitFor();
    const thumbs = summary.locator(".tcrn-card-deck__summary-slot"), done = summary.locator(".av-reveal-actions button").last();
    assert.equal(await thumbs.count(), 10);
    const first = thumbs.first();
    await checkTalents(page, first);
    const replay = summary.getByRole("button", { name: "重播开牌" });
    await tapVisible(page, replay);
    await batch.getByRole("button", { name: "全部翻开" }).tap();
    assert.equal(await viewport.evaluate(e => e.scrollTop), 0);
    assert.equal(await visibleCenter(done).then(p => p.hittable), false);
    if (engine === "chromium") {
      const session = await context.newCDPSession(page);
      for (let i = 0; i < 5 && !(await visibleCenter(done)).hittable; i++) await swipeUp(page, session);
      await session.detach();
    } else {
      // Mobile WebKit's automation supports native taps and keyboard scrolling.
      // Tab from the replay control through the grid to the footer, like a keyboard user.
      await replay.focus();
      for (let i = 0; i < 30 && !(await done.evaluate(b => b === document.activeElement)); i++) await page.keyboard.press("Tab");
      assert.ok(await done.evaluate(b => b === document.activeElement));
    }
    const scrollTop = await viewport.evaluate(e => e.scrollTop);
    assert.ok(scrollTop > 0);
    await tapVisible(page, done);
    await page.getByTestId("reveal-overlay").waitFor({ state: "detached" });
    assert.equal((await currentSave(page)).cards.length, 11);

    await tabs.nth(2).tap();
    await page.getByTestId("collection-roster-grid").getByRole("button").first().tap();
    const tile = page.locator(".av-card-slot-btn").first();
    await tile.scrollIntoViewIfNeeded();
    await checkTalents(page, tile, true);
    assert.equal(await page.getByRole("dialog").count(), 0);
    await tile.tap();
    const zoom = page.getByTestId("zoom-dialog-card");
    await zoom.waitFor();
    await checkTalents(page, zoom.locator("[data-tactile-card]"), true);
    assert.equal(await page.getByRole("dialog").count(), 1);
    assert.equal(await zoom.locator("[data-tactile-card]").getAttribute("data-flipped"), "false");
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ engine, appVersion: version.appVersion, contentVersion: version.contentVersion, singleTalents, summaryCards: 10, scrollTop, savedCards: 11 }));
  } finally {
    await browser.close();
  }
}

for (const engine of engines) await run(engine);
