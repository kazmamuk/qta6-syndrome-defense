// Screenshots for the insight features. Usage: node e2e/defense_insight_shots.cjs <baseUrl> <outDir>
const { chromium } = require("playwright");
(async () => {
  const [base = "http://127.0.0.1:5182/", out = "."] = process.argv.slice(2);
  const browser = await chromium.launch();
  const errors = [];
  const open = async (query, vp) => {
    const page = await browser.newPage({ viewport: vp });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base + query); await page.waitForTimeout(800);
    await page.keyboard.press("Escape"); await page.mouse.click(5, 5); await page.waitForTimeout(600);
    await page.getByRole("button", { name: /Syndrome Defense/ }).click(); await page.waitForTimeout(600);
    return page;
  };
  for (const [tag, vp] of [["", { width: 1366, height: 900 }], ["_m", { width: 390, height: 844 }]]) {
    let page = await open("?demoSummary=1", vp);
    await page.waitForSelector(".def-tc"); await page.waitForTimeout(500);
    await page.locator(".def-tc").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/20_threshold_chart${tag}.png`, fullPage: true }); await page.close();
    page = await open("", vp);
    await page.getByRole("button", { name: "Let's go" }).click(); await page.waitForTimeout(400);
    await page.getByRole("radio", { name: /Expert/ }).click(); await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/22_difficulty${tag}.png`, fullPage: true });
    await page.getByRole("button", { name: /Size 5:/ }).click();
    await page.waitForSelector(".def-verdict", { timeout: 25000 });
    await page.waitForSelector(".def-stepper button");
    await page.getByRole("button", { name: /Pause/ }).last().click().catch(() => {});
    await page.getByRole("button", { name: /Replay/ }).click(); await page.getByRole("button", { name: /Pause/ }).last().click().catch(() => {});
    await page.keyboard.press("ArrowRight"); await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/21_stepper${tag}.png`, fullPage: true }); await page.close();
  }
  console.log(JSON.stringify({ errors })); await browser.close();
})();
