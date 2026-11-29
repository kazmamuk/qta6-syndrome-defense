// Screenshots of the Syndrome Defense clarity features (tutorial, hover neighbours, failed chain, edge labels).
// Usage: node e2e/defense_clarity_shots.cjs <baseUrl> <outDir> [width] [height]
const { chromium } = require("playwright");
(async () => {
  const [base = "http://127.0.0.1:5181/", out = ".", w = "1366", h = "900"] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const q = (r, c) => page.getByRole("button", { name: new RegExp(`^Qubit row ${r}, column ${c}[ .]`) });
  const toBoard = () => page.evaluate(() => { const el = document.querySelector(".def-board"); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64); });
  const open = async (url) => {
    await page.goto(url); await page.waitForTimeout(800);
    await page.keyboard.press("Escape"); await page.mouse.click(5, 5); await page.waitForTimeout(600);
    await page.getByRole("button", { name: /Syndrome Defense/ }).click(); await page.waitForTimeout(500);
  };
  await open(base);
  await page.screenshot({ path: `${out}/t0_help.png` });
  await page.getByRole("button", { name: /^.*Tutorial$/ }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/10_tutorial_step1.png` });
  await q(1, 1).click(); await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/t1_wrong.png` });
  await q(1, 1).click(); await q(2, 2).click(); await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/t1_solved.png` });
  await page.getByRole("button", { name: "Next" }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/11_tutorial_chain.png` });
  await q(2, 1).click(); await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/t2_progress.png` });
  await q(2, 2).click(); await page.waitForTimeout(250);
  await page.getByRole("button", { name: "Next" }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/t3_edge.png` });
  await q(1, 2).click(); await page.waitForTimeout(250);
  await page.getByRole("button", { name: "Next" }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/t4_watch.png` });
  await page.getByRole("button", { name: "Show the hidden errors" }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/t4_revealed.png` });
  await page.getByRole("button", { name: "Next" }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/t5_play.png` });
  await page.getByRole("button", { name: "Now play!" }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/t6_back.png` });

  // pink waves: edge labels on all four sides + hover neighbours
  await open(base + "?wave=5");
  await page.getByRole("button", { name: "Let's go" }).click(); await page.waitForTimeout(300);
  await page.getByRole("button", { name: /Size 5:/ }).click(); await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Pause" }).click().catch(() => {});
  await toBoard(); await page.waitForTimeout(200); await page.screenshot({ path: `${out}/14_edge_labels.png` });
  await q(3, 3).hover(); await page.waitForTimeout(200);
  await page.locator(".def-board").screenshot({ path: `${out}/12_hover_neighbours.png` });

  // failed chain: hardest wave on size 3; wait for checkpoints until one fails
  await open(base + "?wave=8");
  await page.getByRole("button", { name: "Let's go" }).click(); await page.waitForTimeout(300);
  await page.getByRole("button", { name: /Size 3:/ }).click();
  let got = false;
  for (let k = 0; k < 12 && !got; k++) {
    await page.waitForSelector(".def-verdict button", { timeout: 40000 });
    if (await page.locator(".def-chain").count()) { got = true; break; }
    await page.locator(".def-verdict button").click();
    if (await page.getByRole("button", { name: /Size 3:/ }).count()) await page.getByRole("button", { name: /Size 3:/ }).click();
    if (await page.getByRole("button", { name: "Play again" }).count()) { await page.getByRole("button", { name: "Play again" }).click(); await page.getByRole("button", { name: /Size 3:/ }).click(); }
  }
  if (got) { await toBoard(); await page.waitForTimeout(200); await page.screenshot({ path: `${out}/13_failed_chain.png` }); }
  console.log(JSON.stringify({ errors, failedChainFound: got }));
  await browser.close();
})();
