// Shared helpers for the Phase 5 browser audits.
const fs = require("fs");
const path = require("path");
const loadData = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, "../public/data/campaign.json"), "utf8"));
const fullSave = (data, ids = "all") => JSON.stringify({ schema: "qta6.save/2", failures: {}, difficulty: "beginner", tutorial_done: true,
  completed: Object.fromEntries((ids === "all" ? data.missions.map((m) => m.id) : ids).map((id) => [id, { best_score: 50, attempts: 1 }])) });
/** From the menu (campaign save present): Continue, open the mission's district, open the mission and begin it. */
async function openMission(page, data, id, { begin = true } = {}) {
  await page.getByRole("button", { name: /^Continue$/ }).click();
  const m = data.missions.find((x) => x.id === id), d = data.districts.find((x) => x.id === m.district);
  await page.getByRole("tab", { name: new RegExp(`^${d.name}`) }).click();
  await page.locator(`[data-mission="${id}"]`).click();
  if (begin) await page.getByRole("button", { name: /Begin mission/ }).click();
}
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

/** `page.goto(base)` that survives one rare engine error of the WebKit build used by Playwright: a navigation to the SAME url, started while the previous
 *  page still has requests in flight (cancelled chunk loads), now and then fails with "page.goto: WebKit encountered an internal error" on the main
 *  document request and leaves a blank page. It was seen on the previous release commit as well (one run in three), always in the audits that re-navigate
 *  to the start page hundreds of times, and never in isolated stress runs, so it is an engine/automation flake and not caused by a recent change.
 *  The helper waits for the application to mount and otherwise navigates again, at most twice. Every retry is recorded in \`blankPageRetries\` with the
 *  failed requests and written into the audit result, so it is visible and cannot hide a real defect: a page that stays blank still fails the audit. */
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
module.exports = { loadData, fullSave, openMission, attachIssues, fontNotes, gotoApp, blankPageRetries };
