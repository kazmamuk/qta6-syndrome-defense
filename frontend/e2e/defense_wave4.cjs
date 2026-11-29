// Screenshot of a phase-flip wave (wave 4) with errors revealed. Usage: node e2e/defense_wave4.cjs <baseUrl> <outDir>
const { chromium } = require("playwright");
(async () => {
  const [base = "http://127.0.0.1:5173/", out = "."] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${base}?wave=4`);
  await page.waitForTimeout(800); await page.keyboard.press("Escape"); await page.mouse.click(5, 5); await page.waitForTimeout(600);
  await page.getByRole("button", { name: /Syndrome Defense/ }).click();
  await page.getByRole("button", { name: "Got it" }).click();
  await page.screenshot({ path: `${out}/w4_choose.png` });
  await page.getByRole("button", { name: /d = 5/ }).click();
  await page.getByLabel(/Practice: show errors/).check();
  await page.waitForTimeout(1500 * 0.885 * 4.5);
  await page.keyboard.press("z");
  await page.screenshot({ path: `${out}/w4_running.png` });
  console.log(JSON.stringify({ errors }));
  await browser.close();
})();
