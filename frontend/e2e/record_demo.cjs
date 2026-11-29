// Records a REAL screen capture of the production build: the studio opening and the four physicists, the title screen, the whole Quick Demo (six missions of the
// campaign played with their winning strategies through the real interface), the Circuit Lab, the final summary and the Codex mathematics. A caption bar is
// injected into the page so that the silent video explains itself. Nothing is mocked or animated separately: every frame is the running game.
// The clicks are scripted (Playwright, slowed down for readability), so this is a demonstration, not a human playthrough.
// Usage: node e2e/record_demo.cjs [baseUrl] [outDir]   (Chromium only: Playwright video capture)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { drivers } = require("./drivers.cjs");
const { loadData } = require("./common.cjs");

const CAPTIONS = {
  A2: "Tutorial — noise can hide in the wrong measurement basis",
  D1: "Detection — place sentinel checks: better fidelity on the kept shots, but fewer shots kept",
  M2: "Mitigation — a fixed shot budget split between calibration and signal",
  C3: "Correction — connect the defects; a cleared syndrome is not yet a saved logical qubit",
  C6: "Resource decision — the code distance that fits a qubit budget and a failure target",
  N1: "Finale — detection, mitigation and correction share one budget; each is judged by its own target",
};

(async () => {
  const base = process.argv[2] || "http://127.0.0.1:4173/";
  const outDir = process.argv[3] || path.resolve(__dirname, "../../submission/demo");
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "qta6-rec-"));
  const data = loadData();
  const browser = await chromium.launch({ slowMo: 380 });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } });
  await ctx.addInitScript(() => {
    const mk = () => {
      if (document.getElementById("__cap") || !document.documentElement) return;
      const d = document.createElement("div"); d.id = "__cap";
      d.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);max-width:84%;padding:9px 18px;border-radius:12px;background:rgba(5,8,20,.9);color:#fff;font:600 19px/1.3 Rajdhani,Inter,sans-serif;border:1px solid #00e5ff;z-index:2147483647;text-align:center;pointer-events:none;display:none";
      document.documentElement.appendChild(d);
    };
    document.addEventListener("DOMContentLoaded", mk); mk();
    window.__cap = (t) => { mk(); const d = document.getElementById("__cap"); if (!d) return; d.textContent = t || ""; d.style.display = t ? "block" : "none";
      // during the opening the lower edge carries the QTA6 logo and the loading indicator and the top right the sound/skip buttons: the caption goes to the top left
      const op = !!document.querySelector(".opening"); d.style.top = op ? "16px" : ""; d.style.bottom = op ? "" : "16px"; d.style.left = op ? "16px" : "50%"; d.style.transform = op ? "none" : "translateX(-50%)"; d.style.maxWidth = op ? "46%" : "84%"; d.style.textAlign = op ? "left" : "center"; };
  });
  const page = await ctx.newPage();
  const cap = (t) => page.evaluate((x) => window.__cap && window.__cap(x), t).catch(() => {});
  const hold = (ms) => page.waitForTimeout(ms);
  const t0 = Date.now();

  // ── intro and title screen ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  await page.goto(base);
  await cap("GTU QOS GAMES presents — the studio screen (5 s); the opening can be skipped at any time and sound is off until you turn it on");
  await hold(5300);
  await cap("Bohr · Feynman · Bell · Shor — the four physicists whose ideas the game is built on; the bar fills 25 % per physicist, then the main menu opens by itself");
  await page.waitForSelector(".opening", { state: "detached", timeout: 30000 }); // the menu is already in the DOM behind the opening: wait for the opening itself
  await page.waitForSelector("nav[aria-label='Main menu']", { timeout: 20000 });
  await cap("Main menu — Quick Demo is a guided path through six missions of the real campaign");
  await hold(3500);

  // ── Quick Demo ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  await page.getByRole("button", { name: /Quick Demo/ }).click();
  await cap("Quick Demo — six curated missions; progress is stored apart from the full campaign");
  await hold(3500);
  for (const id of ["A2", "D1", "M2", "C3", "C6", "N1"]) {
    const m = data.missions.find((x) => x.id === id);
    await page.getByRole("button", { name: /Start the demo|Continue the demo/ }).click();
    await page.getByRole("heading", { level: 2 }).first().waitFor();
    await cap(`${id} · ${m.title} — ${CAPTIONS[id]}`);
    await hold(2500);
    await page.getByRole("button", { name: /Begin mission/ }).click();
    await drivers[m.kind](page, m, {
      afterExecute: async () => { await cap(`${id}: the outcome comes from an executed simulation (precomputed by the Python engine, labelled as such)`); await hold(2800); },
    });
    await page.locator(".result-banner h2").waitFor();
    await cap(`${id} complete — ${(await page.locator(".result-banner h2").innerText()).trim()}`);
    await hold(2200);
    await page.getByRole("button", { name: "Back to the demo" }).click();
  }
  await page.getByText(/Demo complete/).first().waitFor();
  await cap("Quick Demo complete — the campaign save was never touched");
  await hold(4000);

  // ── scientific details ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  await page.getByRole("button", { name: /^← Menu$/ }).click();

  // ── Circuit Lab: a free-form puzzle computed live ──────────────────────────────────────────────────────────────────────────────────
  await page.getByRole("button", { name: /Circuit Lab/ }).click();
  await cap("Circuit Lab — a free-form Quantum Circuit Puzzle: everything here is computed live by an exact state-vector simulation");
  await hold(2500);
  await page.getByRole("tab", { name: /^Entangle/ }).click();
  await page.getByRole("button", { name: "H", exact: true }).click(); await page.getByRole("button", { name: /^qubit 0, step 1:/ }).click();
  await cap("Place a Hadamard on qubit 0, then a CNOT: the two qubits become entangled and their Bloch vectors shrink to the centre");
  await hold(1800);
  await page.getByRole("button", { name: "CNOT", exact: true }).click(); await page.getByRole("button", { name: /^qubit 1, step 2:/ }).click();
  await page.getByRole("button", { name: "Measure 1000 shots" }).click();
  await cap("Bell state solved: only 00 and 11 occur, each about half of the shots (the dashed line is the exact expectation)");
  await hold(4200);
  await page.getByRole("button", { name: /^← Back$/ }).click();
  await page.getByRole("button", { name: /Research and benchmarks/ }).click();
  await page.waitForSelector(".katex", { state: "visible", timeout: 15000 });
  await cap("Scientific details — typeset mathematics, definitions and assumptions in the Quantum Codex");
  await hold(5000);
  await cap("QTA6 — github.com/emreq3/quantumgrad · synthetic noise · precomputed campaign · no quantum hardware used");
  await hold(3500);

  const video = page.video();
  await ctx.close();
  const src = await video.path();
  const dest = path.join(outDir, "QTA6_demo.webm");
  fs.copyFileSync(src, dest);
  await browser.close();
  // H.264 MP4 (plays everywhere, about a third of the WebM size); the WebM is removed when ffmpeg succeeds
  const mp4 = path.join(outDir, "QTA6_demo.mp4");
  const ff = require("child_process").spawnSync("ffmpeg", ["-y", "-v", "error", "-i", dest, "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
  if (ff.status === 0) fs.rmSync(dest);
  console.log(JSON.stringify({ wall_seconds: Math.round((Date.now() - t0) / 1000), video: path.relative(process.cwd(), ff.status === 0 ? mp4 : dest) }));
})().catch((e) => { console.error(e); process.exit(1); });
