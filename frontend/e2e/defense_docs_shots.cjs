// Regenerates the Syndrome Defense documentation screenshots (docs/screenshots/defense/0x_*.png) from a running build.
// Waits for real game states (visible errors, decoder growth) instead of fixed delays. Usage: node e2e/defense_docs_shots.cjs <baseUrl> <outDir>
const { chromium } = require("playwright");
(async () => {
  const [base = "http://127.0.0.1:5173/", out = "../docs/screenshots/defense"] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const open = async (q = "") => {
    await page.goto(base + q); await page.waitForTimeout(700); await page.keyboard.press("Escape"); await page.mouse.click(5, 5); await page.waitForTimeout(400);
    await page.getByRole("button", { name: /Syndrome Defense/ }).first().click();
  };
  const until = async (fn, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; await page.waitForTimeout(150); } return false; };
  // 01 help + 02 chooser
  await open(); await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/01_how_to_play.png` });
  await page.getByRole("button", { name: "Let's go" }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/02_choose_distance.png` });
  // 03 practice reveal with at least two visible errors, 04 decoder growth mid-animation
  await page.getByRole("button", { name: /Size 7:/ }).click();
  await page.getByLabel(/Show errors/).check();
  await until(() => document.querySelectorAll(".def-q.err").length >= 2 && !document.querySelector(".def-verdict"), 60000);
  await page.locator(".def-side").getByRole("button", { name: /Pause/ }).click();
  await page.mouse.move(5, 5); await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/03_practice_reveal.png` });
  await page.getByLabel(/Show errors/).uncheck();
  await page.locator(".def-side").getByRole("button", { name: /Resume/ }).click();
  await until(() => document.querySelectorAll(".def-grow.full").length >= 2 && !!document.querySelector(".def-verdict") && !/Safe|Perfect|crossed/.test(document.querySelector(".def-verdict").textContent), 30000);
  await page.locator(".def-verdict").getByRole("button", { name: /Pause/ }).click().catch(() => {});
  await page.locator(".def-board").screenshot({ path: `${out}/04_union_find_checkpoint.png` });
  // 05 above-threshold chooser, 06 phase flips with errors shown
  await open("?wave=5"); await page.getByRole("button", { name: "Let's go" }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/05_above_threshold.png` });
  await page.getByRole("button", { name: /Size 5:/ }).click();
  await page.getByLabel(/Show errors/).check();
  await until(() => document.querySelectorAll(".def-q.err").length >= 2 && document.querySelectorAll(".def-plaq.xc.on").length >= 1 && !document.querySelector(".def-verdict"), 60000);
  await page.locator(".def-side").getByRole("button", { name: /Pause/ }).click(); await page.mouse.move(5, 5); await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/06_phase_flips.png` });
  // 07 mobile
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/07_mobile.png`, fullPage: true });
  console.log(JSON.stringify({ errors }));
  await browser.close();
})();
