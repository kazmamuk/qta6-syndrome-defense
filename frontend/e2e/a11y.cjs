// Automated accessibility scan (axe-core, WCAG 2.0/2.1/2.2 A and AA tags) of every major screen in real Chromium.
// An automated scan finds only part of the possible problems and does NOT establish WCAG conformance.
// Usage: node e2e/a11y.cjs [baseUrl] [outJson]
const browsers = require("./browsers.cjs");
const fs = require("fs");
const path = require("path");
const { baseUrl, UNLOCKED_CAMPAIGN, SCENES, addStorage, gotoApp } = require("./common.cjs");

(async () => {
  const base = baseUrl();
  const outJson = process.argv[3] || path.resolve(__dirname, "../../results/e2e/axe_audit.json");
  const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
  const browser = await browsers.launch();
  const report = [];
  for (const [w, h] of [[1280, 720], [390, 844]]) {
    for (const [name, run] of SCENES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const page = await ctx.newPage();
      await addStorage(page, { campaign: UNLOCKED_CAMPAIGN });
      try {
        await gotoApp(page, base); await run(page);
        await page.evaluate(axeSrc);
        const res = await page.evaluate(async () => {
          const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
          return { violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0, 2).map((n) => n.target.join(" ")) })), passes: r.passes.length, incomplete: r.incomplete.map((v) => ({ id: v.id, nodes: v.nodes.length })) };
        });
        report.push({ viewport: `${w}x${h}`, screen: name, ...res });
      } catch (e) { report.push({ viewport: `${w}x${h}`, screen: name, violations: [], error: String(e).split("\n")[0] }); }
      await ctx.close();
    }
  }
  fs.mkdirSync(path.dirname(outJson), { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify({ generated: new Date().toISOString(), tool: "axe-core " + require("axe-core/package.json").version, report }, null, 1));
  const agg = {};
  for (const r of report) for (const v of r.violations) { const k = `${v.impact}:${v.id}`; agg[k] = agg[k] || { help: v.help, screens: new Set(), nodes: 0 }; agg[k].screens.add(`${r.viewport} ${r.screen}`); agg[k].nodes += v.nodes; }
  const errors = report.filter((r) => r.error);
  console.log(`scanned ${report.length} screens; distinct violated rules: ${Object.keys(agg).length}; scene errors: ${errors.length}`);
  for (const [k, v] of Object.entries(agg)) console.log(k, "-", v.help, `(${v.nodes} nodes on ${v.screens.size} screens, e.g. ${[...v.screens][0]})`);
  for (const r of errors) console.log("ERROR", r.viewport, r.screen, r.error);
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
