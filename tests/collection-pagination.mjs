import assert from "node:assert/strict";
import { chromium, webkit } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:4173";
for (const engine of [webkit, chromium]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ locale: "zh-CN", isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
    await page.goto(url);
    await page.locator(".av-prep-cta-row button").first().click();
    await page.getByTestId("single-reveal").waitFor();
    await page.getByRole("button", { name: "收入收藏", exact: true }).click();
    const nav = page.locator(".av-mobile-nav").getByRole("button");
    await nav.nth(4).click();
    await page.getByRole("button", { name: "生成 JSON 存档" }).click();
    const save = JSON.parse(await page.locator("textarea[readonly]").inputValue());
    const roles = await page.evaluate(async () => (await (await fetch("/content/index.json")).json()).roles.slice(0, 43).sort((a,b) => a.roleNum - b.roleNum));
    assert.equal(roles.length, 43);
    const template = save.cards[0];
    const albumRole = roles[25];
    const holdings = roles.concat(Array(22).fill(albumRole));
    save.cards = holdings.map((role, i) => ({ ...template, roleNum: role.roleNum, serialSeq: i + 1, outfitIdx: 0 }));
    save.nextSerialSeq = holdings.length + 1;
    delete save.cardsCompactB64;
    await page.getByRole("textbox", { name: /导入存档文本/ }).fill(JSON.stringify(save));
    await page.getByRole("button", { name: "备份原档并覆盖导入" }).click();
    await page.getByText("存档已导入，原存档已保存至恢复备份", { exact: true }).waitFor();
    await nav.nth(2).click();
    const groups = page.getByTestId("collection-roster-grid").locator(".av-role-box");
    const cards = page.getByTestId("collection-role-detail").locator(".av-card-slot-btn");
    const top = page.getByTestId("pages-top"), bottom = page.getByTestId("pages-bottom");
    const next = pager => pager.getByRole("button", { name: "下一页" });
    const prev = pager => pager.getByRole("button", { name: "上一页" });
    async function count(locator, n) {
      await locator.nth(n - 1).waitFor();
      assert.equal(await locator.count(), n);
    }
    await count(groups, 20);
    assert.equal(await prev(top).isDisabled(), true);
    const names = () => groups.locator(".av-role-box__name").allTextContents();
    const first = await names();
    await next(bottom).click();
    await top.getByText("2 / 3").waitFor();
    await count(groups, 20);
    const second = await names();
    assert.equal(first.some(name => second.includes(name)), false);
    const display = albumRole.names.zh || albumRole.names.ja || albumRole.names.en || albumRole.names.native;
    await groups.filter({ has: page.getByText(display, { exact: true }) }).click();
    await count(cards, 20);
    await next(top).click();
    await count(cards, 3);
    assert.equal(await next(top).isDisabled(), true);
    await page.getByRole("button", { name: "返回角色总览" }).click();
    await top.getByText("2 / 3").waitFor();
    assert.deepEqual(await names(), second);
    await next(top).click();
    await count(groups, 3);
    assert.equal(await next(top).isDisabled(), true);
    const search = page.getByLabel("搜索已获角色", { exact: true });
    await search.fill(roles[0].id);
    await count(groups, 1);
    assert.equal(await top.count(), 0);
    await search.fill("no-matching-role-xxx");
    await page.getByText("当前筛选条件下没有已获角色", { exact: true }).waitFor();
    await search.fill("");
    await top.getByText("1 / 3").waitFor();
    await page.getByRole("button", { name: "全部卡片", exact: true }).click();
    await count(cards, 20);
    await page.getByRole("combobox", { name: "每页条目" }).selectOption("50");
    await count(cards, 50);
    await next(bottom).click();
    await count(cards, 15);
    assert.equal(await next(top).isDisabled(), true);
    await page.setViewportSize({ width: 320, height: 780 });
    assert.ok(await top.evaluate(el => el.getBoundingClientRect().right <= document.documentElement.clientWidth + 1));
    console.log(engine.name(), "43 albums (20/20/3), 23 cards in one album (20/3), 65 cards, filters, return position and page size passed");
  } finally { await browser.close(); }
}
