// Shared helpers for the browser audits. Every script takes the base URL as its first argument (default http://127.0.0.1:4173/, `vite preview`).
const BASE_DEFAULT = "http://127.0.0.1:4173/";
const baseUrl = () => process.argv[2] && /^https?:/.test(process.argv[2]) ? process.argv[2] : (process.env.QTA6_BASE || BASE_DEFAULT);

/** Campaign save with five districts played, so every district (including the last one) is open. */
const REGION_SAVE = { academy: { stars: 3, best: 1 }, neon_labs: { stars: 2, best: 1 }, sunset_bay: { stars: 1, best: 1 }, quantum_core: { stars: 3, best: 1 }, circuit_harbor: { stars: 3, best: 1 } };
const SEEN_ALL = { academy: true, neon_labs: true, sunset_bay: true, quantum_core: true, circuit_harbor: true, nexus_central: true };
/** every district open, mission briefings already seen (so the game screens start at the help panel / size chooser) */
const UNLOCKED_CAMPAIGN = JSON.stringify({ regions: REGION_SAVE, storySeen: SEEN_ALL });
/** every district open, no briefing seen yet: the first visit of a district shows "Mission briefing" */
const UNSEEN_CAMPAIGN = JSON.stringify({ regions: REGION_SAVE, storySeen: {} });
const REGIONS = ["academy", "neon_labs", "sunset_bay", "quantum_core", "circuit_harbor", "nexus_central"];

/** Storage set before the first script runs: skips the opening (settings.introAuto = "skip" and the session flag), sound off, optional campaign save and settings. */
const initStorage = ({ campaign = null, settings = {} } = {}) => ([c, s]) => {
  try {
    sessionStorage.setItem("qta6.intro.seen", "1");
    localStorage.setItem("qta6.settings", JSON.stringify({ muted: true, introAuto: "skip", ...s }));
    if (c) localStorage.setItem("qta6.campaign.v2", c);
  } catch { /* storage blocked */ }
};
const addStorage = (page, opts = {}) => page.addInitScript(initStorage(opts), [opts.campaign || null, opts.settings || {}]);

// Firefox reports "downloadable font: glyf: Glyph bbox was incorrect; adjusting" for the bundled Rajdhani woff2 (a metadata nit inside the
// third-party OFL font file, repaired by the browser's font sanitizer). They are counted, not treated as application errors.
const fontNotes = { count: 0 };
const attachIssues = (page, issues) => {
  page.on("console", (m) => {
    if (/downloadable font/.test(m.text())) { fontNotes.count++; return; }
    if (["error", "warning"].includes(m.type()) && !/502|Bad Gateway|ECONNREFUSED|Failed to load resource/.test(m.text())) issues.push(`console ${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => issues.push(`pageerror: ${e}`));
};

/** `page.goto(base)` that survives one rare engine error of the WebKit build used by Playwright (blank page after a same-URL navigation). Retries are
 *  recorded in `blankPageRetries` so they stay visible; a page that stays blank still fails. */
const blankPageRetries = [];
const gotoApp = async (page, base) => {
  for (let attempt = 0; ; attempt++) {
    const failed = [], onFail = (r) => failed.push(`${r.url().slice(-48)} ${(r.failure() || {}).errorText || ""}`);
    page.on("requestfailed", onFail);
    try { await page.goto(base); await page.waitForSelector("#root > *", { timeout: 6000 }); page.off("requestfailed", onFail); return; }
    catch (e) {
      page.off("requestfailed", onFail);
      if (attempt >= 2) throw e;
      blankPageRetries.push({ attempt: attempt + 1, error: String(e).split("\n")[0].slice(0, 120), failedRequests: failed.slice(-4) });
    }
  }
};

/** From the main menu: open the campaign map, pick a district tab (0..5) and start it. Resolves when the game screen shows its heading. */
const startRegion = async (page, index) => {
  await page.getByRole("button", { name: /^(Play|Continue) campaign/ }).click();
  await page.getByRole("tab").nth(index).click();
  await page.getByRole("button", { name: /^(Start mission|Play again)/ }).click();
  await page.locator(".defense").waitFor();
};
/** Dismisses the help panel of Endless mode / the first district if it is showing. */
const dismissHelp = async (page) => {
  const g = page.getByRole("button", { name: "Got it" }); if (await g.count()) await g.first().click();
  const b = page.getByRole("button", { name: "Let's go" }); if (await b.count()) await b.first().click();
};

/** The screens shared by the a11y / responsive audits. Each `run(page)` starts from the main menu (campaign save present) and leaves the page in that state. */
const SCENES = [
  ["main menu", async (p) => { await p.getByRole("button", { name: /^Quick Demo/ }).waitFor(); }],
  ["city map", async (p) => { await p.getByRole("button", { name: /^Continue campaign/ }).click(); await p.getByRole("tab").first().waitFor(); }],
  ["district setup (size chooser)", async (p) => { await startRegion(p, 1); await dismissHelp(p); await p.locator(".def-card").first().waitFor(); }],
  ["district running", async (p) => { await startRegion(p, 1); await dismissHelp(p); await p.locator(".def-card").first().click(); await p.locator(".def-lattice, .def-board, g.def-q").first().waitFor(); await p.waitForTimeout(500); }],
  ["endless help", async (p) => { await p.getByRole("button", { name: /^Endless mode/ }).click(); await p.getByRole("button", { name: "Let's go" }).waitFor(); }],
  ["endless chooser", async (p) => { await p.getByRole("button", { name: /^Endless mode/ }).click(); await dismissHelp(p); await p.locator(".def-card").first().waitFor(); }],
  ["codex", async (p) => { await p.getByRole("button", { name: "Quantum Codex", exact: true }).click(); await p.getByRole("tab", { name: "Concepts" }).waitFor(); await p.waitForSelector(".katex", { state: "attached" }).catch(() => {}); }],
  ["settings", async (p) => { await p.getByRole("button", { name: /^Settings/ }).first().click(); await p.getByRole("heading", { name: "Settings", level: 2 }).waitFor(); }],
  ["credits", async (p) => { await p.getByRole("button", { name: "Credits", exact: true }).click(); await p.getByRole("heading", { name: "Credits", level: 2 }).waitFor(); }],
  ["circuit lab", async (p) => { await p.getByRole("button", { name: /^Circuit Lab/ }).click(); await p.getByRole("heading", { name: /Circuit Lab/ }).first().waitFor(); }],
  ["quick demo", async (p) => { await p.getByRole("button", { name: /^Quick Demo/ }).click(); await p.getByRole("heading", { name: "Quick Demo", level: 2 }).waitFor(); }],
];
module.exports = { UNSEEN_CAMPAIGN, SCENES, baseUrl, UNLOCKED_CAMPAIGN, REGIONS, addStorage, attachIssues, fontNotes, gotoApp, blankPageRetries, startRegion, dismissHelp };
