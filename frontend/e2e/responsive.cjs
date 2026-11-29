// Responsive audit: renders every major screen at ten viewport sizes and reports horizontal overflow (page-level scroll width beyond the viewport
// and elements that stick out of the viewport outside a scroll container). The stricter per-element audit is e2e/layout_audit.cjs.
// Usage: node e2e/responsive.cjs [baseUrl] [outJson]
const browsers = require("./browsers.cjs");
const fs = require("fs");
const path = require("path");
const { baseUrl, UNLOCKED_CAMPAIGN, SCENES, addStorage, gotoApp, blankPageRetries } = require("./common.cjs");

// Phone, tablet and desktop sizes, including small phones (320x568), large phones (430x932), mobile landscape (844x390), tablet portrait/landscape.
// Touch is EMULATED (hasTouch, and isMobile where the engine supports it); this is not a test on physical devices.
const VIEWPORTS = [[320, 568], [360, 800], [390, 844], [430, 932], [768, 1024], [1024, 768], [844, 390], [1280, 720], [1366, 768], [1920, 1080]];
(async () => {
  const base = baseUrl();
  const outJson = process.argv[3] || path.resolve(__dirname, "../../results/e2e/responsive_audit.json");
  const browser = await browsers.launch();
  const rows = [];
  const probe = (page) => page.evaluate(() => {
    const vw = window.innerWidth, bad = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || el.closest("svg") && el.tagName.toLowerCase() !== "svg" || el.closest("[hidden], details:not([open]) > :not(summary)")) continue;
      if (r.right > vw + 1 || r.left < -1) {
        let a = el.parentElement, ok = false;
        while (a && a !== document.body) { const cs = getComputedStyle(a); if (["auto", "scroll", "hidden", "clip"].includes(cs.overflowX) && a.getBoundingClientRect().right <= vw + 1 && a.getBoundingClientRect().left >= -1) { ok = true; break; } a = a.parentElement; }
        if (!ok) bad.push(`${el.tagName.toLowerCase()}.${String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).slice(0, 30)} "${(el.textContent || "").trim().slice(0, 30)}" right=${Math.round(r.right)}`);
      }
    }
    return { pageOverflow: document.documentElement.scrollWidth - vw, offenders: bad.slice(0, 5), count: bad.length };
  });
  for (const [w, h] of VIEWPORTS) {
    process.stderr.write(`viewport ${w}x${h}\n`);
    for (const [name, run] of SCENES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w <= 1024, isMobile: w <= 1024 && browsers.name !== "firefox" });
      const page = await ctx.newPage();
      const errs = [];
      page.on("pageerror", (e) => errs.push(String(e)));
      await addStorage(page, { campaign: UNLOCKED_CAMPAIGN });
      try { await gotoApp(page, base); await run(page); rows.push({ viewport: `${w}x${h}`, screen: name, ...(await probe(page)), ...(errs.length ? { pageErrors: errs } : {}) }); }
      catch (e) { rows.push({ viewport: `${w}x${h}`, screen: name, pageOverflow: 0, count: 0, pageErrors: [String(e).split("\n")[0]] }); }
      await ctx.close();
    }
  }
  fs.mkdirSync(path.dirname(outJson), { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify({ generated: new Date().toISOString(), blankPageRetries, rows }, null, 1));
  const bad = rows.filter((r) => r.pageOverflow > 0 || r.count > 0 || r.pageErrors);
  console.log(`checked ${rows.length} screen/viewport combinations; with problems: ${bad.length}`);
  for (const r of bad) console.log(JSON.stringify(r));
  await browser.close();
  process.exit(bad.length ? 1 : 0);
})();
