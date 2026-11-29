// Screenshots of the campaign for the README, the presentation and the write-up (docs/screenshots/campaign/). Run against a server:
//   node e2e/docs_campaign_shots.cjs http://127.0.0.1:4173/
// Mechanic close-ups come from the Quick Demo, whose boards are deterministic real game states.
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const { baseUrl, UNSEEN_CAMPAIGN: UNLOCKED_CAMPAIGN, addStorage, gotoApp } = require("./common.cjs");
const NAMES = ["Quantum Academy", "Neon Labs", "Sunset Bay", "Quantum Core", "Circuit Harbor", "Nexus Central"];
async function startRegion(page, i) {
  await page.getByRole("button", { name: /^(Play|Continue) campaign/ }).click();
  await page.getByRole("tab", { name: new RegExp(NAMES[i]) }).click();
  await page.getByRole("button", { name: /^(Start mission|Play again)/ }).click();
  await page.locator(".defense").waitFor();
}

const OUT = path.resolve(__dirname, "../../docs/screenshots/campaign");
fs.mkdirSync(OUT, { recursive: true });
const shot = (el, name) => el.screenshot({ path: path.join(OUT, name) });

async function demoStep(page, n) {
  await page.getByRole("button", { name: /^Quick Demo/ }).click();
  for (let k = 1; k < n; k++) await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.waitForTimeout(300);
}

(async () => {
  const base = baseUrl();
  const browser = await chromium.launch();
  const fresh = async (campaign = UNLOCKED_CAMPAIGN) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
    await addStorage(page, { campaign });
    await gotoApp(page, base);
    await page.addStyleTag({ content: ".topbar{position:static !important}" }); // element shots: the sticky bar must not cover the top
    return page;
  };
  let p = await fresh();
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, "01_menu.png") });
  await p.getByRole("button", { name: /^Continue campaign/ }).click();
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, "02_map.png") });
  await p.close();

  p = await fresh();
  await startRegion(p, 2); // Sunset Bay, first visit: briefing
  await p.getByRole("button", { name: /Got it/ }).waitFor();
  await shot(p.locator(".defense"), "03_briefing.png");
  await p.close();

  p = await fresh();
  await startRegion(p, 5); // Nexus Central
  await p.getByRole("button", { name: /Got it/ }).click();
  await p.locator(".def-shop").getByRole("button", { name: /Decoupling shield/ }).click();
  await shot(p.locator(".def-side"), "04_shop.png");
  await p.getByRole("button", { name: /d = 5 /, exact: false }).click();
  await p.waitForTimeout(6500);
  await shot(p.locator(".def-layout"), "08_play.png");
  await p.close();

  p = await fresh();
  await demoStep(p, 4); // fake lights
  await shot(p.locator("main"), "05_fake_lights.png");
  await p.getByRole("button", { name: "Back", exact: true }).click();
  await p.getByRole("button", { name: "Hit the sentinel" }).click();
  await p.waitForTimeout(200);
  await shot(p.locator("main"), "07_sentinel.png");
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.getByRole("button", { name: "Next", exact: true }).click();
  for (let k = 0; k < 3; k++) await p.getByRole("button", { name: "Next growth step" }).click();
  await shot(p.locator("main"), "09_union_find.png");
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await shot(p.locator("main"), "10_threshold.png");
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.waitForTimeout(300);
  await shot(p.locator("main"), "06_cosmic.png");
  await p.close();
  await browser.close();
  console.log("saved to", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
