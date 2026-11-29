// Records a REAL screen capture of Syndrome Defense (production build): tutorial, a normal game at d = 5, a checkpoint with the decoder animation and
// step-through, the above-threshold code-size chooser (?wave=5) and the end screen with the chart (?demoSummary=1). A caption bar is injected into the page.
// Nothing is mocked: every frame is the running game. The clicks are scripted (Playwright): this is a demonstration, not a human playthrough. To choose
// which qubits to click, the script switches the practice option "show errors" on for an instant and reads which qubits carry an error; a human cannot do
// that in a scored game, and the captions say so.
// Usage: node e2e/record_defense_demo.cjs [baseUrl] [outDir]   (Chromium only). Converting to MP4: see the end of this file (ffmpeg on PATH or FFMPEG env var).
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

(async () => {
  const base = process.argv[2] || "http://127.0.0.1:4184/";
  const outDir = process.argv[3] || path.resolve(__dirname, "../../submission/demo");
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "qta6-def-"));
  const browser = await chromium.launch({ slowMo: 250 });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } });
  await ctx.addInitScript(() => {
    const mk = () => {
      if (document.getElementById("__cap") || !document.documentElement) return;
      const d = document.createElement("div"); d.id = "__cap";
      d.style.cssText = "position:fixed;left:50%;top:5px;transform:translateX(-50%);max-width:70%;padding:9px 18px;border-radius:12px;background:rgba(27,20,70,.93);color:#fff;font:600 18px/1.25 Rajdhani,Inter,sans-serif;border:2px solid #01cdfe;z-index:2147483647;text-align:center;pointer-events:none;display:none";
      document.documentElement.appendChild(d);
    };
    document.addEventListener("DOMContentLoaded", mk); mk();
    window.__cap = (t) => { mk(); const d = document.getElementById("__cap"); if (!d) return; d.textContent = t || ""; d.style.display = t ? "block" : "none"; };
  });
  const page = await ctx.newPage();
  const cap = (t) => page.evaluate((x) => window.__cap && window.__cap(x), t).catch(() => {});
  const hold = (ms) => page.waitForTimeout(ms);
  const t0 = Date.now();
  const qubit = (r, c) => page.getByRole("button", { name: new RegExp(`^Qubit row ${r}, column ${c}\\b`) });

  async function toMenu() {
    await page.goto(base);
    await page.waitForTimeout(800);
    await page.keyboard.press("Escape"); await page.mouse.click(5, 5);
    await page.waitForSelector("nav[aria-label='Main menu']", { timeout: 30000 });
  }
  async function openDefense() {
    await page.getByRole("button", { name: /Syndrome Defense/ }).click();
    await page.getByRole("heading", { name: "Syndrome Defense", exact: true }).waitFor();
  }

  // ── menu, tutorial ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  await toMenu();
  await cap("QTA6 main menu. New in this version: Syndrome Defense, a real-time mode computed live in the browser");
  await hold(3500);
  await openDefense();
  await cap("How to play: errors are hidden, you only see lit checks. Scripted demo, not a human playthrough");
  await hold(4500);
  await page.getByRole("button", { name: /Tutorial/ }).first().click();
  await cap("Tutorial 1/5: two lit tiles share one qubit. The error is there");
  await hold(3000);
  await qubit(2, 2).click();
  await cap("The lights went out: the error is fixed");
  await hold(2200);
  await page.getByRole("button", { name: "Next" }).click();
  await cap("Tutorial 2/5: a chain of errors lights only its two ends");
  await hold(3200);
  await qubit(2, 1).click(); await qubit(2, 2).click();
  await hold(2200);
  await page.getByRole("button", { name: "Next" }).click();
  await cap("Tutorial 3/5: an error on the edge lights just one tile");
  await hold(3000);
  await qubit(1, 2).click();
  await hold(2000);
  await page.getByRole("button", { name: "Next" }).click();
  await cap("Tutorial 4/5: no lights, but a hidden top-to-bottom chain. This is how you lose a heart");
  await hold(3200);
  await page.getByRole("button", { name: /Show the hidden errors/ }).click();
  await cap("The red chain runs edge to edge and no tile can see it");
  await hold(4200);
  await page.getByRole("button", { name: "Next" }).click();
  await cap("Tutorial 5/5: now play");
  await hold(2200);
  await page.getByRole("button", { name: "Now play!" }).click();

  // ── normal game, d = 5 ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  await cap("Choose the code size. The percentages come from Qiskit Aer simulations");
  await hold(4000);
  await page.getByRole("button", { name: /^Size 5:/ }).click();
  await cap("Game at d = 5: errors arrive every round. Normally they are hidden");
  await hold(2500);
  const reveal = page.getByLabel(/Show errors/);
  await reveal.check();
  await cap("Practice option 'show errors' (no points): the X marks are the hidden errors the lit tiles point to");
  await hold(4500);
  await reveal.uncheck();
  await cap("Scripted demo: the script peeks at the errors for an instant to choose its clicks, a human reads the lit tiles");
  await hold(1500);
  const verdict = page.locator(".def-verdict");
  let fixed = 0, idle = false;
  for (let i = 0; i < 40 && !(await verdict.count()); i++) {
    if (fixed >= 1) { if (!idle) { idle = true; await cap("Now the script stops clicking, so the decoder at the checkpoint has lights to work on"); } await hold(1500); continue; }
    await reveal.check({ timeout: 3000 }).catch(() => {});
    const labels = await page.locator(".def-q[aria-label*='(error)']").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    await reveal.uncheck({ timeout: 3000 }).catch(() => {});
    for (const l of labels.slice(0, 1)) {
      const m = /row (\d+), column (\d+)/.exec(l);
      if (m && !(await verdict.count())) { await qubit(m[1], m[2]).click({ timeout: 3000 }).catch(() => {}); fixed++; await cap("One click on the qubit next to the lit tiles removes those lights"); await hold(2500); }
    }
    await hold(1500);
  }
  await verdict.waitFor({ timeout: 40000 });

  // ── checkpoint ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  await cap("Checkpoint: our Union-Find decoder grows clusters from the lights that are left");
  await hold(3800);
  const stepper = page.locator(".def-stepper");
  if (await stepper.count()) {
    await cap("Step-through controls: go back and forward through the growth and merging");
    await stepper.getByRole("button", { name: /Back/ }).click({ timeout: 4000 }).catch(() => {});
    await hold(1500);
    for (let k = 0; k < 4; k++) { await stepper.getByRole("button", { name: /Next/ }).click({ timeout: 4000 }).catch(() => {}); await hold(900); }
    await stepper.getByRole("button", { name: /Replay/ }).click({ timeout: 4000 }).catch(() => {});
  }
  await page.locator(".def-verdict button.primary").waitFor({ timeout: 40000 });
  await cap("Verdict: safe, or a chain from edge to edge costs a heart. The panel compares you with the decoder on the same errors");
  await hold(5000);
  await page.locator(".def-verdict button.primary").click();
  await hold(1500);

  // ── above threshold ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
  await toMenu();
  await page.goto(base + "?wave=5");
  await page.waitForSelector("nav[aria-label='Main menu']", { timeout: 30000 }).catch(() => {});
  await openDefense();
  await page.getByRole("button", { name: "Let's go" }).click().catch(() => {});
  await page.getByRole("button", { name: /^Size 3:/ }).waitFor({ timeout: 10000 });
  await cap("Wave 5 (?wave=5): above the threshold, the bigger code is no longer safer (Qiskit Aer, 10 000 shots per point)");
  await page.evaluate(() => window.scrollBy(0, 260)); await hold(7500);
  await cap("Lesson: measure often. Fixing the lights every round splits the errors over 6 rounds and stays below threshold");
  await hold(5500);

  // ── end screen ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  await page.goto(base + "?demoSummary=1");
  await page.waitForSelector("nav[aria-label='Main menu']", { timeout: 30000 }).catch(() => {});
  await openDefense();
  await page.locator(".def-layout, .def-summary, .panel").first().waitFor();
  await page.getByText(/You vs the algorithm/i).first().scrollIntoViewIfNeeded().catch(() => {});
  await cap("End screen (?demoSummary=1, a seeded simulated run): you vs the algorithm, against the Qiskit curves");
  await hold(6000);
  await page.evaluate(() => window.scrollBy(0, 520)); await cap("The same screen further down: your hearts lost against the computer fixing the lights every round, on the same errors"); await hold(7000);
  await cap("Syndrome Defense: real decoder, real Qiskit numbers, honest limits (code capacity only, no measurement errors)");
  await hold(4000);

  const video = page.video();
  await ctx.close();
  const dest = path.join(outDir, "Syndrome_Defense_demo.webm");
  fs.copyFileSync(await video.path(), dest);
  await browser.close();
  console.log(JSON.stringify({ wall_seconds: Math.round((Date.now() - t0) / 1000), video: dest }));
})().catch((e) => { console.error(e); process.exit(1); });
