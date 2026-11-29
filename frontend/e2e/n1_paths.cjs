// Plays the final mission N1 in a real browser along BOTH paths: a feasible plan that does NOT restore the network (informative failure,
// retry without losing anything) and then a winning plan (success ending, mission saved). Usage: node e2e/n1_paths.cjs [baseUrl] [outJson]
const fs = require("fs");
const path = require("path");
const browsers = require("./browsers.cjs");
const { loadData, fullSave, attachIssues, openMission } = require("./common.cjs");
const { cheapestWin } = require("./drivers.cjs");

// raw LaTeX (an unrendered `$...$`, a backslash command, ASCII maths) must never be visible: the 66-state math audit did not reach the N1 plan stages
const RAW = [/\\[a-zA-Z]{2,}/, /\$[^$\n]{1,120}\$/, /\\\(|\\\)/, /<psi\||\bsqrt\(|\bkappa\b|\brho\b/];

(async () => {
  const base = process.argv[2] || "http://127.0.0.1:4173/";
  const outJson = process.argv[3] || path.resolve(__dirname, `../../results/phase5/n1_paths_${browsers.name}.json`);
  const data = loadData();
  const m = data.missions.find((x) => x.id === "N1");
  const rows = Object.entries(m.outcomes);
  const loseKey = rows.filter(([, o]) => o.feasible && !o.success).sort((a, b) => a[1].units.shots - b[1].units.shots)[0][0];
  const winKey = cheapestWin(m);
  const browser = await browsers.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const issues = [];
  attachIssues(page, issues);
  await page.addInitScript(([s]) => { sessionStorage.setItem("qta6.intro.seen", "1"); localStorage.setItem("qta6.save", s); }, [fullSave(data, data.missions.map((x) => x.id).filter((id) => id !== "N1"))]);
  const report = { states_scanned: 0, raw_latex: [], browser: browsers.name, version: browser.version(), failing_plan: loseKey, winning_plan: winKey, checks: {}, issues, ok: false };
  const scan = async (label) => {
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
    await page.waitForFunction(() => !document.querySelector(".math-pending"), null, { timeout: 8000 }).catch(() => {});
    const hits = await page.evaluate((raw) => { const t = document.body.innerText; return raw.flatMap((r) => { const m = t.match(new RegExp(r[0], r[1])); return m ? [m[0].slice(0, 60)] : []; }); }, RAW.map((r) => [r.source, r.flags]));
    report.states_scanned += 1;
    if (hits.length) report.raw_latex.push({ state: label, hits });
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("qta6.save") || "{}").completed?.N1);

  const plan = async (o) => {
    const d = m.ui.detection_options[o.detection_key];
    await scan("N1 stage 1");
    await page.getByRole("button", { name: /Continue/ }).click();
    await scan("N1 stage 2");
    await page.getByLabel(`${d.ancillas} sentinels on qubits ${d.targets.join(",") || "none"}`).check();
    await page.getByRole("button", { name: /Continue/ }).click();
    await scan("N1 stage 3");
    await page.getByRole("radio", { name: new RegExp(`^${o.mitigation.replace("+", "\\+")} —`) }).check();
    await page.getByLabel("Shots for the lab").selectOption(String(o.mitigation_total));
    await page.getByRole("button", { name: /Continue/ }).click();
    await scan("N1 stage 4");
    await page.getByLabel(`distance ${o.distance}`).check();
    await page.getByRole("button", { name: /Continue/ }).click(); // review resources
    await scan("N1 stage 5 (review)");
    await page.getByRole("button", { name: /Continue/ }).click(); // execute and restore
    await scan("N1 stage 6 (before execute)");
    report.checks.nothing_spent_before_execute = (await page.getByLabel(/Quantum credits: 150\.0 left of 150\.0/).count()) > 0;
    await page.getByRole("button", { name: /Execute and restore the network/ }).click();
    await page.getByRole("dialog", { name: /Execute this plan/ }).getByRole("button", { name: "Execute", exact: true }).click();
    await page.getByText(/Network status/).first().waitFor();
    await scan(o === m.outcomes[loseKey] ? "N1 result: failing plan" : "N1 result: winning plan");
  };

  try {
    await page.goto(base);
    await openMission(page, data, "N1");
    // ---- path 1: a feasible plan that fails ------------------------------------------------------------------------------------------
    await plan(m.outcomes[loseKey]);
    report.checks.failure_marked = (await page.getByText(/✘ not restored/).count()) > 0;
    await page.getByRole("button", { name: "End attempt" }).click();
    await page.getByText(/NETWORK STILL DOWN|PARTIAL RESTORATION/).waitFor();
    report.checks.alternate_ending_shown = true;
    report.checks.advice_shown = (await page.getByText("What to try next").count()) > 0;
    report.checks.not_saved_as_complete = (await saved()) === undefined;
    await page.getByRole("button", { name: /Retry mission/ }).click();
    await page.getByLabel(/Quantum credits: 150\.0 left of 150\.0/).waitFor();
    report.checks.retry_restores_full_budget = true;
    // ---- path 2: the winning plan ------------------------------------------------------------------------------------------------------
    await plan(m.outcomes[winKey]);
    report.checks.all_three_restored = (await page.getByText(/✔ restored/).count()) === 3;
    await page.getByRole("button", { name: "Complete mission" }).click();
    await page.getByText("NETWORK RESTORED").waitFor();
    report.checks.success_ending_shown = true;
    report.checks.saved_as_complete = (await saved()) !== undefined;
    await scan("N1 ending: restored");
    report.checks.no_raw_latex_visible = report.raw_latex.length === 0;
    report.ok = Object.values(report.checks).every(Boolean) && issues.length === 0;
  } catch (e) {
    report.error = String(e).split("\n")[0];
    report.page_state = (await page.locator("main").innerText().catch(() => "")).slice(0, 400).replace(/\s+/g, " ");
  }
  fs.mkdirSync(path.dirname(outJson), { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report));
  await browser.close();
  process.exit(report.ok ? 0 : 1);
})();
