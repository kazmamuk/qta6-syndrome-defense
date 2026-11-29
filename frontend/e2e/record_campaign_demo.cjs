// Records a REAL screen capture of the game (production build) for the submission video: the main menu, the campaign map, the Quick Demo tour
// (hidden errors, detection, fake lights, Union-Find, threshold, events, you vs the computer) and a real Nexus Central mission (briefing, shop,
// tools, a checkpoint). A caption bar is injected into the page. Nothing is mocked: every frame is the running game. The clicks are scripted
// (Playwright), so this is a demonstration, not a human playthrough; to pick qubits in the mission the script switches "show errors" on for an
// instant to read where errors are (a human cannot do that in a scored game) and the captions say so.
// Usage: node e2e/record_campaign_demo.cjs [baseUrl] [outDir]   (Chromium). Writes Syndrome_Defense_demo.webm; convert to MP4 with ffmpeg.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { chromium } = require("playwright");

const UNLOCKED = JSON.stringify({ regions: { academy: { stars: 3, best: 900 }, neon_labs: { stars: 2, best: 1500 }, sunset_bay: { stars: 2, best: 1700 }, quantum_core: { stars: 1, best: 2100 }, circuit_harbor: { stars: 2, best: 1900 } }, storySeen: {} });

(async () => {
  const base = process.argv[2] || "http://127.0.0.1:4173/";
  const outDir = process.argv[3] || path.resolve(__dirname, "../../submission/demo");
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qta6-camp-"));
  const browser = await chromium.launch({ slowMo: 120 });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } });
  await ctx.addInitScript((u) => {
    try { sessionStorage.setItem("qta6.intro.seen", "1"); localStorage.setItem("qta6.settings", JSON.stringify({ muted: true, introAuto: "skip" })); localStorage.setItem("qta6.campaign.v2", u); } catch { /* */ }
    const mk = () => {
      if (document.getElementById("__cap") || !document.documentElement) return;
      const d = document.createElement("div"); d.id = "__cap";
      d.style.cssText = "position:fixed;left:50%;bottom:10px;transform:translateX(-50%);max-width:78%;padding:9px 18px;border-radius:12px;background:rgba(27,20,70,.93);color:#fff;font:600 19px/1.25 Rajdhani,Inter,sans-serif;border:2px solid #01cdfe;z-index:2147483647;text-align:center;pointer-events:none;display:none";
      document.documentElement.appendChild(d);
    };
    document.addEventListener("DOMContentLoaded", mk); mk();
    window.__cap = (t) => { mk(); const d = document.getElementById("__cap"); if (!d) return; d.textContent = t || ""; d.style.display = t ? "block" : "none"; };
  }, UNLOCKED);
  const page = await ctx.newPage();
  const cap = (t) => page.evaluate((x) => window.__cap && window.__cap(x), t).catch(() => {});
  const hold = (ms) => page.waitForTimeout(ms);
  const btn = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
  const next = () => btn("Next").click();
  const scrollTop = () => page.evaluate(() => window.scrollTo(0, 0));

  // ── menu and map ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  await page.goto(base);
  await page.waitForSelector("nav[aria-label='Main menu']", { timeout: 30000 });
  await cap("QTA6: Syndrome Defense. Hidden quantum errors, a real decoder, and every number computed live in the browser");
  await hold(4500);
  await page.getByRole("button", { name: /^Continue campaign/ }).click();
  await cap("The campaign: six districts of Quantum City. Each one adds one idea: detection, mitigation, correction, resources, finale");
  await hold(4500);
  for (const n of ["Neon Labs", "Sunset Bay", "Quantum Core"]) { await page.getByRole("tab", { name: new RegExp(n) }).click(); await hold(1800); }
  await cap("Scripted demonstration, not a human playthrough. First, the Quick Demo tour");
  await hold(2500);

  // ── Quick Demo ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  await page.getByRole("button", { name: /^(← )?Menu/ }).first().click({ timeout: 3000 }).catch(() => {});
  await page.goto(base);
  await page.waitForSelector("nav[aria-label='Main menu']");
  await page.getByRole("button", { name: /^Quick Demo/ }).click();
  await cap("Errors are hidden. A tile lights when an odd number of its qubits are broken. Fix the qubit two lit tiles share");
  await hold(3500);
  await page.getByRole("button", { name: /^Qubit row 2, column 2\b/ }).first().click({ timeout: 3000 }).catch(() => {});
  await hold(2500);
  await next();
  await cap("A chain of errors lights only its two ends");
  await page.getByRole("button", { name: "Add an error" }).click(); await hold(1200);
  await page.getByRole("button", { name: "Add an error" }).click(); await hold(2200);
  await next();
  await cap("Detection: a sentinel flashes when its qubit is hit. Discarding suspect rounds (post-selection) keeps far fewer wrong answers");
  await page.getByRole("button", { name: "Hit the sentinel" }).click();
  await hold(5500);
  await next();
  await cap("Mitigation: readout errors make fake lights. A fake light moves every round, a real alarm stays. Re-measure shows the truth");
  for (let k = 0; k < 2; k++) { await page.getByRole("button", { name: "Next round" }).click(); await hold(1600); }
  await page.getByRole("button", { name: "Re-measure" }).click();
  await hold(3000);
  await next();
  await cap("Correction: our Union-Find decoder grows clusters from the lights and fixes a path inside each one");
  for (let k = 0; k < 4; k++) { await page.getByRole("button", { name: "Next growth step" }).click({ timeout: 3000 }).catch(() => {}); await hold(1100); }
  await hold(1500);
  await next();
  await cap("The threshold, from Qiskit Aer: at low noise a bigger code is safer; at high noise a bigger code fails MORE");
  await hold(5500);
  await next();
  await cap("Surprises: a cosmic-ray burst, a hot qubit found by Calibrate, a leaked qubit brought back by Reset");
  await hold(2000);
  await page.getByRole("button", { name: "Let it land" }).click(); await hold(2500);
  await page.getByRole("button", { name: "Hot qubit" }).click(); await hold(1200);
  await page.getByRole("button", { name: "Calibrate" }).click(); await hold(2200);
  await page.getByRole("button", { name: "Leaked qubit" }).click(); await hold(1200);
  await page.getByRole("button", { name: "Reset the qubit" }).click(); await hold(2200);
  await next();
  await cap("You vs the computer: failure per wave against the Qiskit curves and the computer fixing the same errors every round");
  await hold(5500);

  // ── a real mission: Nexus Central ──────────────────────────────────────────────────────────────────────────────────────────────────
  await page.goto(base);
  await page.waitForSelector("nav[aria-label='Main menu']");
  await page.getByRole("button", { name: /^Continue campaign/ }).click();
  await page.getByRole("tab", { name: /Nexus Central/ }).click();
  await cap("A real mission: Nexus Central, the finale. Everything at once, plus leaked qubits");
  await hold(3000);
  await page.getByRole("button", { name: /^(Start mission|Play again|Play next)/ }).first().click();
  await hold(3500);
  await btn(/Got it/).click();
  await scrollTop();
  await cap("Before each wave: choose the code size and buy tools with the credits you earn");
  await hold(2500);
  await page.locator(".def-shop").getByRole("button", { name: /Decoupling shield/ }).click({ timeout: 3000 }).catch(() => {});
  await hold(2000);
  await page.getByRole("button", { name: /d = 3 /, exact: false }).click();
  await scrollTop();
  await cap("Now the clock runs: every round new hidden errors may hit the qubits");
  const reveal = page.getByRole("checkbox", { name: /Show errors/ });
  const fixErrors = async () => {
    if (!(await reveal.count())) return;
    await reveal.check().catch(() => {});
    const labels = await page.locator("g.def-q.err").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    const errTypes = await page.locator("g.def-q.err").evaluateAll((els) => els.map((e) => Array.from(e.querySelectorAll("text.def-err")).map((t) => t.textContent)));
    await reveal.uncheck().catch(() => {});
    for (let i = 0; i < labels.length; i++) {
      for (const t of errTypes[i]) {
        await page.keyboard.press(t === "Z" ? "z" : "x");
        await page.locator(`g.def-q[aria-label="${labels[i]}"]`).click({ timeout: 3000 }).catch(() => {});
      }
    }
  };
  await hold(2400);
  await cap("Tools: keys 1, 2, 3. The decoupling shield halves phase flips (pink) for six rounds");
  await page.getByRole("group", { name: /Your tools/ }).getByRole("button", { name: /shield/i }).click({ timeout: 3000 }).catch(() => {});
  await hold(1500);
  await cap("Fix the qubits as lights appear. (The script peeks at the hidden errors to choose its clicks)");
  for (let k = 0; k < 4; k++) { await hold(2200); await fixErrors(); }
  await cap("Checkpoint: Union-Find cleans up what is left and checks the logical qubit. You see how you did against the computer");
  await page.locator(".def-verdict").waitFor({ timeout: 30000 }).catch(() => {});
  await hold(9000);
  await cap("QTA6: Syndrome Defense. Detection, mitigation and correction, played in one game");
  await hold(4000);

  await ctx.close();
  await browser.close();
  const vid = fs.readdirSync(tmp).find((f) => f.endsWith(".webm"));
  const out = path.join(outDir, "Syndrome_Defense_demo.webm");
  fs.copyFileSync(path.join(tmp, vid), out);
  console.log("saved", out);
})().catch((e) => { console.error(e); process.exit(1); });
