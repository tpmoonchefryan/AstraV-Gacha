import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { chromium, webkit } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:4173";
const output = "textarea[readonly]";

async function visit(engine, mobile, run) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({
      locale: "zh-CN", isMobile: mobile, hasTouch: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 850 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.getByTestId("draw-prep-stage").waitFor();
    const openProfile = () => page.locator(mobile ? ".av-mobile-nav" : ".av-desktop-nav")
      .getByText("档案", { exact: true }).click();
    const result = await run(page, openProfile, context);
    assert.deepEqual(errors, []);
    return result;
  } finally {
    await browser.close();
  }
}

async function generate(page) {
  await page.getByRole("button", { name: "生成 VTG2G 压缩码", exact: true }).click();
  await page.waitForFunction(sel => document.querySelector(sel)?.value.startsWith("VTG2G."), output, { timeout: 5000 });
  await page.getByRole("button", { name: "复制导出存档内容" }).waitFor();
  const code = await page.locator(output).inputValue();
  const save = JSON.parse(gunzipSync(Buffer.from(code.slice(6), "base64url")).toString("utf8"));
  return { code, save };
}

async function importCode(page, code) {
  await page.getByRole("textbox", { name: /导入存档文本/ }).fill(code);
  await page.getByRole("button", { name: "备份原档并覆盖导入" }).click();
  await page.getByText("存档已导入，原存档已保存至恢复备份", { exact: true }).waitFor();
}

function checkTransfer(source, imported) {
  for (const key of ["cards", "cardsCompactB64", "level", "xp", "wallets", "inventory", "pendingLevelRewards", "nextSerialSeq"]) {
    assert.deepEqual(imported[key], source[key], key);
  }
}

async function drawOneCard(page) {
  await page.locator(".av-prep-cta-row button").first().click();
  await page.getByTestId("single-reveal").waitFor();
  await page.locator(".av-reveal-topbar-actions").getByRole("button", { name: "返回", exact: true }).click();
}

const phone = await visit(webkit, true, async (page, openProfile) => {
  await drawOneCard(page);
  await openProfile();
  await page.getByRole("button", { name: "生成 JSON 存档", exact: true }).click();
  const json = JSON.parse(await page.locator(output).inputValue());
  const exported = await generate(page);
  assert.equal(exported.save.cards.length, 1);
  checkTransfer(json, exported.save);
  return exported;
});

const desktop = await visit(chromium, false, async (page, openProfile) => {
  await openProfile();
  await importCode(page, phone.code);
  checkTransfer(phone.save, (await generate(page)).save);
  await page.locator(".av-desktop-nav").getByText("开包", { exact: true }).click();
  await drawOneCard(page);
  await openProfile();
  const exported = await generate(page);
  assert.equal(exported.save.cards.length, 2);
  assert.deepEqual(exported.save.cards[0], phone.save.cards[0]);
  return exported;
});

await visit(webkit, true, async (page, openProfile, context) => {
  await openProfile();
  await importCode(page, desktop.code);
  checkTransfer(desktop.save, (await generate(page)).save);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.evaluate(() => {
    for (const name of ["CompressionStream", "DecompressionStream"]) {
      Object.defineProperty(window, name, { configurable: true, value: undefined });
    }
  });
  await context.setOffline(true);
  await importCode(page, desktop.code);
  const exported = await generate(page);
  checkTransfer(desktop.save, exported.save);
});

console.log(JSON.stringify({ mobileToDesktop: true, desktopToMobile: true, offlineFallback: true,
  exportedCards: phone.save.cards.length, returnedCards: desktop.save.cards.length }));
