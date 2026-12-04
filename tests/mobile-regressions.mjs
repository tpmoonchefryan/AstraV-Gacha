import assert from "node:assert/strict";
import { chromium, webkit } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:4173";
const packName = "VirtuaReal大头精选包";

async function readSave(page) {
  return page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open("astrav-gacha", 2);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const req = db.transaction("saves").objectStore("saves").get("current");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } finally { db.close(); }
  });
}

async function openPage(page, name) {
  await page.locator(".av-mobile-nav button").filter({ hasText: name }).click();
}

async function checkShopPurchases(page) {
  await page.reload();
  await openPage(page, "档案");
  const fixture = await readSave(page);
  fixture.cards = [];
  fixture.wallets.NIJISANJI = 100;
  fixture.market = {
    lastRefreshedAtMs: Date.now(),
    slots: Array.from({ length: 6 }, (_, slotId) => ({ slotId, tier: "base", scope: { type: "all" }, claimed: false })),
  };
  await page.getByRole("textbox", { name: /导入存档文本/ }).fill(JSON.stringify(fixture));
  await page.getByRole("button", { name: "备份原档并覆盖导入" }).click();
  await page.getByText("存档已导入，原存档已保存至恢复备份", { exact: true }).waitFor();
  await page.reload();
  await openPage(page, "商店");
  assert.deepEqual((await readSave(page)).market, fixture.market);
  const startQuantity = fixture.inventory.find(pack => pack.packId === "faction:NIJISANJI:base")?.quantity ?? 0;
  const baseOffer = tab => tab.getByTestId("shop-packs-grid").getByRole("button").first();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByLabel("兑换数量");
  const confirm = dialog.getByRole("button", { name: /确认兑换/ });
  await page.setViewportSize({ width: 320, height: 780 });
  await baseOffer(page).click();
  assert.equal(await input.inputValue(), "1");
  for (const invalid of ["", "0", "1.5", "7"]) {
    await input.fill(invalid);
    assert.equal(await confirm.isDisabled(), true, invalid);
  }
  await dialog.getByRole("button", { name: "最多 6 包" }).click();
  await dialog.getByText("合计 90 点").waitFor();
  assert.equal(await input.inputValue(), "6");
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await dialog.getByRole("button", { name: "关闭" }).click();
  assert.equal((await readSave(page)).wallets.NIJISANJI, 100);

  await baseOffer(page).click();
  assert.equal(await input.inputValue(), "1");
  await input.fill("2");
  await dialog.getByText("合计 30 点").waitFor();
  await confirm.evaluate(button => { button.click(); button.click(); });
  await page.getByText("已兑换 2 包，已放入库存").waitFor();
  const purchased = await readSave(page);
  assert.equal(purchased.wallets.NIJISANJI, 70);
  assert.equal(purchased.inventory.find(pack => pack.packId === "faction:NIJISANJI:base").quantity, startQuantity + 2);

  // Keep a second shop open while the first spends the remaining points.
  const other = await page.context().newPage();
  try {
    await other.goto(url);
    await openPage(other, "商店");
    await baseOffer(other).click();
    const stale = other.getByRole("dialog");
    await stale.getByLabel("兑换数量").fill("4");
    await baseOffer(page).click();
    await dialog.getByRole("button", { name: "最多 4 包" }).click();
    await confirm.click();
    await page.getByText("已兑换 4 包，已放入库存").waitFor();
    await stale.getByRole("button", { name: /确认兑换/ }).click();
    await stale.getByRole("button", { name: /最多 0 包/ }).waitFor();
    assert.equal(await stale.getByRole("button", { name: /确认兑换/ }).isDisabled(), true);
  } finally { await other.close(); }
  await page.reload();
  await openPage(page, "商店");
  const saved = await readSave(page);
  assert.equal(saved.wallets.NIJISANJI, 10);
  assert.equal(saved.inventory.find(pack => pack.packId === "faction:NIJISANJI:base").quantity, startQuantity + 6);
  assert.deepEqual(saved.market, fixture.market);
  assert.equal(await baseOffer(page).isDisabled(), true);
}

async function observeReveal(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const top = document.querySelector(".av-masthead");
    const bottom = document.querySelector(".av-mobile-nav");
    const sample = window.revealSample = {
      topStarted: false, bottomStarted: false, topInitiallyVisible: top.getBoundingClientRect().bottom > 0,
      bottomInitiallyVisible: bottom.getBoundingClientRect().top < innerHeight, exited: false,
      backFrame: null, faceFrame: null, duration: 0, ended: false,
    };
    const innerSelector = "[data-testid=single-reveal] .tcrn-tactile-card__inner";
    function start(event) {
      if (event.propertyName !== "transform") return;
      if (event.target === top) sample.topStarted = true;
      if (event.target === bottom) sample.bottomStarted = true;
      if (event.target.matches(innerSelector)) {
        const turn = event.target.getAnimations().find(animation => animation.transitionProperty === "transform");
        sample.duration = Math.max(sample.duration, Number(turn?.effect?.getTiming().duration) || 0);
      }
    }
    function end(event) {
      if (event.propertyName === "transform" && event.target.matches(innerSelector)) {
        sample.ended = true;
        sample.duration = Math.max(sample.duration, event.elapsedTime * 1000);
      }
    }
    document.addEventListener("transitionrun", start);
    document.addEventListener("transitionend", end);
    let frameNumber = 0;
    function frame() {
      frameNumber++;
      const card = document.querySelector("[data-testid=single-reveal] [data-tactile-card]");
      if (card?.dataset.flipped === "true") sample.backFrame ??= frameNumber;
      if (card?.dataset.flipped === "false") sample.faceFrame ??= frameNumber;
      if (top.getBoundingClientRect().bottom <= 1 && bottom.getBoundingClientRect().top >= innerHeight - 1) sample.exited = true;
      if (sample.ended && sample.exited && sample.faceFrame !== null) {
        document.removeEventListener("transitionrun", start);
        document.removeEventListener("transitionend", end);
      } else {
        requestAnimationFrame(frame);
      }
    }
    requestAnimationFrame(frame);
  });
}

async function checkReveal(page) {
  await page.waitForFunction(() => {
    const s = window.revealSample;
    return s.ended && s.exited && s.faceFrame !== null;
  });
  const s = await page.evaluate(() => window.revealSample);
  assert.ok(s.topInitiallyVisible && s.bottomInitiallyVisible && s.topStarted && s.bottomStarted, JSON.stringify(s));
  // The first painted back must turn on the following frames. Native transition
  // events retain their duration even if a shared runner misses intermediate paints.
  assert.ok(s.backFrame !== null && s.faceFrame > s.backFrame && s.faceFrame - s.backFrame <= 3, JSON.stringify(s));
  assert.ok(s.duration >= 810, JSON.stringify(s));
}

async function checkLongWish(page) {
  const sample = await page.evaluate(async () => {
    const index = await fetch("/content/index.json").then(r => r.json());
    const entries = await Promise.all(Object.values(index.shards).map(async shard => {
      const data = await fetch(new URL(shard.path, location.origin + "/content/")).then(r => r.json());
      return data.roles.flatMap(role => role.personalWishes.map(w => ({ roleNum: role.roleNum, ...w })));
    }));
    return entries.flat().reduce((longest, w) => w.text.length > longest.text.length ? w : longest);
  });
  const fixture = await readSave(page);
  fixture.cards = [{ ...fixture.cards[0], roleNum: sample.roleNum, wishId: sample.wishId, outfitIdx: 0 }];
  await openPage(page, "档案");
  await page.getByRole("textbox", { name: /导入存档文本/ }).fill(JSON.stringify(fixture));
  await page.getByRole("button", { name: "备份原档并覆盖导入" }).click();
  await page.getByText("存档已导入，原存档已保存至恢复备份", { exact: true }).waitFor();
  await openPage(page, "收藏");
  await page.getByTestId("collection-roster-grid").locator("button").first().click();
  const card = page.getByTestId("collection-role-detail").locator("button.av-card-slot-btn").first();
  async function checkBounds(container) {
    const note = container.locator('text[x="21"][y="162"][aria-label]');
    await note.waitFor({ state: "attached" });
    const actual = await note.evaluate(el => {
      const box = el.previousElementSibling.previousElementSibling.getBBox();
      const rows = [...el.querySelectorAll("tspan")];
      const bounds = node => { const {x, y, width, height} = node.getBBox(); return {x, y, width, height}; };
      return { text: rows.map(span => span.textContent).join(""), lines: rows.length,
        box: bounds(el.previousElementSibling.previousElementSibling), rows: rows.map(bounds),
        inside: rows.every(span => { const r = span.getBBox(); return r.x >= box.x + 2 &&
          r.x + r.width <= box.x + box.width - 2 && r.y >= box.y && r.y + r.height <= box.y + box.height; }) };
    });
    assert.equal(actual.text, "「" + sample.text + "」");
    assert.equal(actual.lines, 2);
    assert.ok(actual.inside, JSON.stringify(actual));
  }
  await checkBounds(card);
  await card.click();
  const detail = page.getByTestId("zoom-dialog-card");
  await checkBounds(detail);
  assert.ok((await detail.locator(".av-detail-wish").innerText()).includes(sample.text));
  await page.evaluate(() => {
    window.wishRows = [];
    const original = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text, x, y, ...rest) {
      if (this.canvas.width === 540 && x === 58 && (y === 676 || y === 698)) {
        window.wishRows.push({ text, width: this.measureText(text).width });
      }
      return original.call(this, text, x, y, ...rest);
    };
  });
  await detail.getByRole("button", { name: /分享此卡/ }).click();
  await page.waitForFunction(() => window.wishRows.length >= 2);
  const rows = await page.evaluate(() => window.wishRows.slice(-2));
  assert.equal(rows.map(r => r.text).join(""), sample.text);
  assert.ok(rows.every(r => r.width <= 424));
}

async function contrast(page) {
  return page.locator(".av-prep-pack-qty").evaluate(el => {
    const color = getComputedStyle(el);
    const luminance = rgb => rgb.match(/\d+/g).slice(0, 3).map(s => Number(s) / 255)
      .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const a = luminance(color.color), b = luminance(color.backgroundColor);
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  });
}

async function run(browserType) {
  const browser = await browserType.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 755 }, locale: "zh-CN", isMobile: true, hasTouch: true,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(String(error)));
    await page.goto(url);
    const prep = page.getByTestId("draw-prep-stage");
    await prep.waitFor();
    const inventory = async () => (await readSave(page)).inventory.find(p => p.scope.type === "virtuarealWelcome");
    assert.equal((await inventory()).quantity, 1);

    const actions = page.locator(".av-header-actions");
    assert.equal(Math.round((await actions.boundingBox()).x + (await actions.boundingBox()).width), 378);
    assert.ok(await contrast(page) >= 4.5);
    await actions.getByRole("button").last().click();
    assert.ok(await contrast(page) >= 4.5);

    await openPage(page, "档案");
    const gyro = page.getByTestId("gyro-preference").locator("input");
    assert.equal(await gyro.isChecked(), true);
    await gyro.uncheck();
    await page.reload();
    await prep.waitFor();
    await openPage(page, "档案");
    assert.equal(await gyro.isChecked(), false);
    await openPage(page, "开包");

    await page.getByTestId("in-stock-packs").getByRole("button", { name: new RegExp(packName) }).click();
    await page.getByRole("radio", { name: "男性角色", exact: true }).click();
    await observeReveal(page);
    // Rapid double activation must settle this inventory entry exactly once.
    await page.locator(".av-prep-cta-row button").first().evaluate(b => { b.click(); b.click(); });
    await page.getByTestId("single-reveal").waitFor();
    await checkReveal(page);
    const welcomeSave = await readSave(page);
    assert.equal(welcomeSave.cards.length, 1);
    assert.equal(welcomeSave.cards[0].roleNum, 247);
    assert.ok(["SSR", "UR"].includes(welcomeSave.cards[0].tier));
    assert.equal((await inventory()).quantity, 0);
    await page.getByRole("button", { name: "收入收藏", exact: true }).click();

    const nav = page.locator(".av-mobile-nav");
    const badge = name => nav.locator("button").filter({ hasText: name }).locator(".tcrn-bottom-tab-bar__badge");
    assert.equal(await badge("收藏").count(), 0);
    assert.ok(Number(await badge("成就").innerText()) > 0);
    await openPage(page, "成就");
    await page.getByTestId("achievements-list").waitFor();
    for (const fraction of [0, .5, 1]) {
      await page.evaluate(f => scrollTo(0, document.documentElement.scrollHeight * f), fraction);
      await page.waitForFunction(() => Math.abs(document.querySelector(".av-mobile-nav").getBoundingClientRect().bottom - window.innerHeight) < 2);
    }
    await openPage(page, "开包");
    assert.equal(await badge("成就").count(), 0);
    await page.reload();
    await prep.waitFor();
    assert.equal(await badge("成就").count(), 0);
    assert.equal(await page.getByText(packName, { exact: true }).count(), 0);

    const track = prep.locator(".tcrn-foil-pack__track");
    await track.scrollIntoViewIfNeeded();
    const rect = await track.boundingBox();
    const x = rect.x + rect.width * .07, y = rect.y + rect.height * .5;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + rect.width * .2, y, { steps: 5 });
    await page.mouse.up();
    assert.equal((await readSave(page)).cards.length, 1);
    await observeReveal(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + rect.width * .85, y, { steps: 12 });
    await page.mouse.up();
    await page.getByTestId("single-reveal").waitFor();
    await checkReveal(page);
    assert.equal((await readSave(page)).cards.length, 2);
    await page.getByRole("button", { name: "收入收藏", exact: true }).click();
    await openPage(page, "商店");
    assert.equal(await page.getByText(packName, { exact: true }).count(), 0);
    await checkLongWish(page);
    await checkShopPurchases(page);
    assert.deepEqual(errors, []);
    console.log(browserType.name(), "mobile UI, inventory, gestures, old shelf and multi-tab pack purchases passed");
  } finally { await browser.close(); }
}

for (const engine of [webkit, chromium]) await run(engine);
