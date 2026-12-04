import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:4173";
const content = process.env.CARD_TEST_CONTENT_DIR ?? path.resolve("public/content");
const read = p => JSON.parse(fs.readFileSync(path.join(content,p),"utf8"));
const index = read("index.json");
const role = [...index.roles].sort((a,b) => (b.names.en?.length ?? 0) - (a.names.en?.length ?? 0))[0];
const descriptor = index.shards[role.shard];
const roleData = read(descriptor.path).roles.find(x => x.roleNum === role.roleNum);
const shared = read(index.sharedBase.path);
const act = shared.actions.find(x=>x.code==="spc_alchemy_brew"), scene = shared.scenes.find(x=>x.code==="alchemy_lab");
const talent = roleData.personalTalents[0], wish = roleData.personalWishes[0], outfit = roleData.dna.outfits[0];
const langs = { en:"English",ja:"日本語",ko:"한국어",zh:"简体中文" };
const widths = [320,390,402,1280];

async function tab(page, idx) {
  const nav = page.viewportSize().width > 768 ? ".av-masthead__nav" : ".av-mobile-nav";
  await page.locator(nav + " button").nth(idx).click();
}
async function language(page,locale) {
  await page.locator(".av-header-actions button").first().click();
  await page.getByRole("menuitem").filter({hasText:langs[locale]}).click();
}
async function within(page, selector, parentSelector, stress = false) {
  const errors = await page.locator(selector).evaluateAll((elements,{parentSelector,stress}) => {
    const invalid=[];
    for(const e of elements){
      const parent=e.closest(parentSelector);
      if (!parent) throw new Error(parentSelector);
      const node=e.childNodes.length===1 && e.firstChild.nodeType===Node.TEXT_NODE ? e.firstChild : null;
      const original=node?.textContent;
      if(stress && node) node.textContent="Vtuber".repeat(20)+"👩🏽‍🎤超長名";
      const r=document.createRange();r.selectNodeContents(e);
      const b=parent.getBoundingClientRect();
      if(b.width) for(const rect of r.getClientRects()) {
        if(rect.width && (rect.left < b.left-1.2 || rect.right > b.right+1.2))
          invalid.push([e.className,parent.className,Math.round(rect.left-b.left),Math.round(rect.right-b.right)]);
      }
      if(stress && node) node.textContent=original;
    }
    return invalid;
  }, {parentSelector,stress});
  assert.deepEqual(errors,[],selector + " width " + page.viewportSize().width + " " + JSON.stringify(errors));
}

async function seed(page) {
  await page.goto(url);
  await page.locator(".av-prep-cta-row button").first().click();
  await page.getByTestId("single-reveal").waitFor();
  await page.getByRole("button",{name:"收入收藏",exact:true}).click();
  await tab(page,4);
  await page.getByRole("button",{name:"生成 JSON 存档"}).click();
  const save=JSON.parse(await page.locator("textarea[readonly]").inputValue());
  save.cards=[{...save.cards[0],roleNum:role.roleNum,outfitIdx:0,actId:act.actId,sceneId:scene.sceneId,wishId:wish.wishId,talentIds:[talent.talentId],statTriggerTalentIds:[]}];
  save.inventory.push({packId:`oshi:${role.roleNum}:rare`,tier:"rare",quantity:2,scope:{type:"oshi",roleNum:role.roleNum}});
  await page.getByRole("textbox",{name:/导入存档文本/}).fill(JSON.stringify(save));
  await page.getByRole("button",{name:"备份原档并覆盖导入"}).click();
  await page.getByText("存档已导入，原存档已保存至恢复备份",{exact:true}).waitFor();
}

async function cardSurfaces(page,locale) {
  const table=locale==="zh"?{}:{...read(index.sharedBase.localized[locale].path),...read(descriptor.localized[locale].path)};
  const expected=(k,v)=>locale==="zh"?v:table[k];
  const data={ name:[role.names[locale],role.names.ja,role.names.en,role.names.native].find(s=>s?.trim()),
    activity:expected(`action.${act.actId}.name`, act.name), location:expected(`scene.${scene.sceneId}.name`, scene.name),
    wish:expected(`wish.${wish.wishId}`,wish.text), talent:expected(`talent.${talent.talentId}.name`,talent.name),
    desc:expected(`talent.${talent.talentId}.desc`,talent.desc), edition:expected(`outfit.${role.roleNum}.${outfit.id}`,outfit.name) };
  assert.ok(Object.values(data).every(Boolean));
  await language(page,locale);
  await tab(page,2);
  const roster=page.getByTestId("collection-roster-grid");
  await roster.locator(".av-role-box__name").filter({hasText:data.name}).waitFor();
  for(const width of widths){
    await page.setViewportSize({width,height:780});
    await within(page,".av-role-box__name",".av-role-box__body",true);
  }
  await page.setViewportSize({width:390,height:780});
  await roster.getByRole("button").first().click();
  const card=page.locator(".av-card-slot-btn").first();
  const waitForSVG = async () => {
    await page.waitForFunction(({activity,location,wish})=>{
      const parent=document.querySelector(".av-card-slot-btn");
      const text=(x,y)=>{const n=parent?.querySelector(`text[x="${x}"][y="${y}"]`);return n?.getAttribute("aria-label")??n?.textContent};
      return text(111,103)===activity && text(202,103)===location && text(21,162)?.includes(wish);
    },data,{timeout:20000});
  };
  await waitForSVG();
  await card.click();
  const dlg=page.getByRole("dialog").last();
  assert.match(await dlg.getByRole("heading").first().innerText(),new RegExp(data.name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
  await dlg.getByText(data.talent,{exact:true}).waitFor();
  await dlg.getByText(data.desc,{exact:true}).waitFor();
  assert.ok((await dlg.locator(".av-detail-wish").innerText()).includes(data.wish));
  assert.ok((await dlg.locator("header").innerText()).includes(data.edition));
  for(const width of widths){
    await page.setViewportSize({width,height:780});
    await within(page,".av-card-dialog header h3",".av-card-dialog header",true);
    await within(page,".av-talent-row__head .av-detail-box__strong",".av-talent-row",true);
    await within(page,".av-detail-wish",".av-detail-box");
    const bounds=await dlg.evaluate(d=>({client:d.clientWidth,scroll:d.scrollWidth}));
    assert.ok(bounds.scroll<=bounds.client+1,JSON.stringify({width,bounds}));
  }
  await page.setViewportSize({width:390,height:780});
  await page.evaluate(()=>{
    window.auditCanvas=[];
    if(window.auditCanvasInstalled) return;
    window.auditCanvasInstalled=true;
    const fill=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(s,x,y,...rest){
      if(this.canvas.width===540) window.auditCanvas.push([s,x,y,this.measureText(s).width]);
      return fill.call(this,s,x,y,...rest);
    };
  });
  await dlg.locator(".av-detail-side > button").click();
  await page.locator(".av-share-preview").waitFor();
  const rows=await page.evaluate(()=>window.auditCanvas);
  const normalized=s=>s.replace(/\s+/g,"");
  const drawnAt=(x,from,to)=>normalized(rows.filter(r=>r[1]===x&&r[2]>=from&&r[2]<=to).map(r=>r[0]).join(""));
  assert.ok(drawnAt(128,80,113).includes(normalized(data.name)));
  assert.ok(drawnAt(136,408,446).includes(normalized(data.activity)));
  assert.ok(drawnAt(136,408,446).includes(normalized(data.location)));
  assert.ok(drawnAt(58,665,710).includes(normalized(data.wish)),JSON.stringify({locale,wish:data.wish,rows}));
  assert.ok(rows.filter(r=>r[1]===128||r[1]===136||r[1]===58).every(r=>r[1]+r[3]<=496.5));
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await tab(page,0);
}

async function shopAndPack(page) {
  await language(page,"en");
  await tab(page,1);
  await page.getByTestId("shop-faction-secondary").getByRole("button").last().click();
  await page.locator(".av-oshi-bar button").click();
  const dialog=page.getByRole("dialog");
  await dialog.getByRole("searchbox").or(dialog.locator("input[type=text]")).first().fill(role.names.en);
  await dialog.getByRole("option").filter({hasText:role.names.en}).first().click();
  for(const width of widths){
    await page.setViewportSize({width,height:780});
    await within(page,".av-oshi-item__name",".av-oshi-item",true);
  }
  await page.setViewportSize({width:320,height:780});
  await dialog.locator(".av-dialog-actions button").last().click();
  await page.locator(".av-pack-tile__name").first().filter({hasText:role.names.en}).waitFor();
  for(const width of widths){
    await page.setViewportSize({width,height:780});
    for(const [sel,parent] of [[".av-pack-tile__name",".av-pack-tile"],[".av-pack-tile__desc",".av-pack-tile"],[".av-free-slot__title",".av-free-slot"]]) await within(page,sel,parent,true);
  }
  const art=await page.locator(".av-pack-tile__thumb svg image").first().evaluate(img=>{
    const uri=img.getAttribute("href"), svg=new DOMParser().parseFromString(decodeURIComponent(uri.slice(uri.indexOf(",")+1)),"image/svg+xml").documentElement;
    document.body.append(svg);
    const title=svg.querySelector('text[y="261"]'), sub=svg.querySelector('text[y="285"]');
    const bounded=[title,sub].every(n=>{const b=n.getBBox();return b.width>0&&b.x>=30&&b.x+b.width<=210});
    svg.remove();return bounded;
  });
  assert.ok(art,"Pack nameplate bounds");
  await page.setViewportSize({width:320,height:780});await tab(page,0);
  const longPack=page.locator(".av-pack-switch-chip").filter({hasText:role.names.en});
  await longPack.click();
  await within(page,".av-pack-switch-chip__name",".av-pack-switch-chip",true);
  await within(page,".av-prep-title",".av-prep-stage",true);
}

async function offlineLanguages(browser) {
  const ctx = await browser.newContext({ locale: "zh-CN", viewport: { width: 390, height: 780 } });
  try {
    let page = await ctx.newPage();
    await seed(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    const offline = page.getByTestId("offline-packs-panel");
    await offline.getByRole("button", { name: "下载全部内容" }).click();
    await offline.locator(".av-sec-head").getByText("可离线游玩", { exact: true }).waitFor({ timeout: 90_000 });
    await page.close();
    await ctx.setOffline(true);
    page = await ctx.newPage();
    await page.goto(url);
    await page.getByTestId("draw-prep-stage").waitFor();
    for (const locale of ["en", "ja", "ko", "zh"]) {
      await language(page, locale);
      await tab(page, 2);
      await page.getByTestId("collection-roster-grid").getByRole("button").first().click();
      await page.locator(".av-card-slot-btn").first().click();
      const dictionary = locale === "zh" ? {} : read(descriptor.localized[locale].path);
      const expected = dictionary[`wish.${wish.wishId}`] ?? wish.text;
      await page.waitForFunction(text => document.querySelector(".av-detail-wish")?.textContent.includes(text), expected);
      const expectedTalent = dictionary[`talent.${talent.talentId}.desc`] ?? talent.desc;
      await page.getByRole("dialog").getByText(expectedTalent, { exact: true }).waitFor();
      await page.keyboard.press("Escape");
      await tab(page, 0);
    }
  } finally {
    await ctx.close();
  }
}

async function languageRequests(browser) {
  const ctx = await browser.newContext({ locale: "en-US", serviceWorkers: "block", viewport: { width: 390, height: 780 } });
  try {
    const page = await ctx.newPage();
    const assets = new Set();
    page.on("response", response => {
      const pathname = new URL(response.url()).pathname;
      if (pathname.includes("/i18n/") && pathname.endsWith(".json")) assets.add(pathname);
    });
    await page.goto(url);
    await page.getByTestId("draw-prep-stage").waitFor();
    assert.deepEqual([...assets], ["/content/" + index.sharedBase.localized.en.path]);
    await page.locator(".av-prep-cta-row button").first().click();
    await page.getByTestId("single-reveal").waitFor();
    assert.equal(assets.size, 2, "one shared language file and one faction language file after opening");
    assert.ok([...assets].every(asset => asset.includes("/i18n/en/")));
  } finally {
    await ctx.close();
  }
}

for(const type of [webkit,chromium]) {
  const b=await type.launch();
  try {
    if (process.argv.includes("--offline")) {
      await languageRequests(b);
      await offlineLanguages(b);
      console.log(type.name(), "first visit loaded only English shared copy, first draw added one faction, four languages survived an offline cold start");
      continue;
    }
    const page=await b.newPage({locale:"zh-CN",viewport:{width:390,height:780},serviceWorkers:"block"});
    page.setDefaultTimeout(12000);
    await seed(page);
    for(const locale of ["zh","en","ja","ko"]) await cardSurfaces(page,locale);
    await shopAndPack(page);
    console.log(type.name(),"4 languages, 4 widths, real card, talent, wish, scene, activity, PNG, collection and pack controls passed");
  }finally{await b.close()}
}
