// Screenshots of the Quantum Crisis layer: the operation briefing, a live experiment (histogram, interval, Bloch sphere), the performance summary and the
// Circuit Lab. REAL captures of the production build. Usage: node e2e/screenshots_gameplay.cjs [baseUrl] [outDir]   (then scripts/screenshots_to_webp.py)
const browsers = require("./browsers.cjs");
const fs = require("fs");

(async () => {
  const base = process.argv[2] || "http://127.0.0.1:4173/", out = process.argv[3] || "/tmp/qta6-shots-gameplay";
  fs.mkdirSync(out, { recursive: true });
  const browser = await browsers.launch();
  const mk = async (save, w = 1280, h = 900) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); const p = await ctx.newPage();
    await p.addInitScript(([s]) => { sessionStorage.setItem("qta6.intro.seen", "1"); if (s) localStorage.setItem("qta6.save", s); }, [save]); return p;
  };
  const mkSave = (done, axes = 3) => JSON.stringify({ schema: "qta6.save/2", failures: {}, difficulty: "beginner", tutorial_done: true, completed: Object.fromEntries(done.map((id) => [id, { best_score: 80, attempts: 1, axes }])) });
  const shot = (p, name) => p.screenshot({ path: `${out}/${name}.png` });
  const top = (p) => p.evaluate(() => window.scrollTo(0, 0));
  const px = (p, t) => p.getByRole("button", { name: t, exact: true });

  // the map with the operator profile
  let p = await mk(mkSave(["A1", "A2", "A3"]));
  await p.goto(base); await p.getByRole("button", { name: /^Continue$/ }).click(); await p.waitForSelector(".mission-list"); await p.waitForTimeout(700); await shot(p, "19_operator_profile_map");
  // the operation briefing
  await p.locator('button[data-mission="A4"]').first().click(); await p.waitForSelector("text=Operational objective"); await p.waitForTimeout(700); await top(p); await shot(p, "20_operation_briefing"); await p.context().close();
  // a live experiment: three runs of different sizes, the histogram, the interval and the Bloch sphere
  p = await mk(mkSave([], 0));
  await p.goto(base); await p.getByRole("button", { name: /^(Continue|Play)$/ }).click(); await p.locator('button[data-mission="A1"]').first().click();
  await p.getByRole("button", { name: /Begin mission/ }).click(); await p.getByRole("region", { name: "Mission status" }).waitFor();
  for (const [i, s] of ["100", "1000", "10000"].entries()) {
    await px(p, s).click(); await p.getByRole("button", { name: /Measure/ }).click(); await p.waitForTimeout(900);
    if (i < 2) await p.getByRole("button", { name: "Adjust strategy" }).click();
  }
  await p.evaluate(() => window.scrollTo(0, 120)); await p.waitForTimeout(500); await shot(p, "21_live_experiment_bloch");
  await p.getByRole("button", { name: "Complete mission" }).click(); await p.waitForSelector("text=Performance summary"); await p.waitForTimeout(2400); await top(p); await shot(p, "22_performance_summary"); await p.context().close();
  // an Error Hunter result
  p = await mk(mkSave(["A1", "A2", "A3"], 7));
  await p.goto(base); await p.getByRole("button", { name: /^(Continue|Play)$/ }).click(); await p.locator('button[data-mission="A4"]').first().click();
  await p.getByRole("button", { name: /Begin mission/ }).click(); await p.getByRole("region", { name: "Mission status" }).waitFor();
  await p.getByRole("button", { name: /^flip q0$/ }).first().click(); await p.waitForTimeout(1200); await top(p); await shot(p, "23_error_hunter"); await p.context().close();
  // the Circuit Lab
  p = await mk(null);
  await p.goto(base); await p.getByRole("button", { name: /Circuit Lab/ }).click(); await p.getByRole("tab", { name: /^Entangle/ }).click();
  await px(p, "H").click(); await p.getByRole("button", { name: /^qubit 0, step 1:/ }).click(); await px(p, "CNOT").click(); await p.getByRole("button", { name: /^qubit 1, step 2:/ }).click();
  await p.getByRole("button", { name: "Measure 1000 shots" }).click(); await p.waitForTimeout(900); await top(p); await shot(p, "24_circuit_lab");
  await p.context().close();
  console.log("captured to", out);
  await browser.close();
})();
