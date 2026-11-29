// Real-browser audit of Syndrome Defense: layout integrity (text inside its box, no overflow, checkbox alignment) at desktop + phone width,
// gameplay smoke test, and console cleanliness. Usage: node e2e/defense.cjs <baseUrl>
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const RES = path.resolve(__dirname, "../../results/e2e");
const SHOTS = path.join(RES, "defense");
fs.mkdirSync(SHOTS, { recursive: true });

const { baseUrl, addStorage } = require("./common.cjs");
const base = baseUrl();
const checks = [], issues = [];
const record = (name, ok, detail) => { checks.push({ name, ok: !!ok, ...(detail !== undefined ? { detail } : {}) }); if (!ok) console.error("FAIL", name, (JSON.stringify(detail) || "").slice(0, 600)); };

/** Runs in the page: returns layout offenders inside .defense. */
function layoutProbe() {
  const root = document.querySelector(".defense");
  const out = [];
  if (!root) return [{ kind: "no-root" }];
  const sel = (el) => { const p = []; for (let e = el; e && e !== document.body && p.length < 5; e = e.parentElement) p.unshift(e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "")); return p.join(" > "); };
  const vis = (el) => { const cs = getComputedStyle(el), r = el.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0 && r.width >= 2 && r.height >= 2; };
  const boxed = (el) => {
    const cs = getComputedStyle(el), bg = cs.backgroundColor, a = /rgba\(.*,\s*([\d.]+)\)$/.exec(bg);
    const hasBg = (bg !== "transparent" && !(a && +a[1] === 0)) || cs.backgroundImage !== "none";
    const hasBorder = ["Top", "Right", "Bottom", "Left"].some((s) => parseFloat(cs["border" + s + "Width"]) > 0 && cs["border" + s + "Style"] !== "none" && !/rgba\(.*,\s*0\)$/.test(cs["border" + s + "Color"]));
    return hasBg || hasBorder;
  };
  const T = 1, rect = (e) => e.getBoundingClientRect();
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const all = [...root.querySelectorAll("*")].filter((e) => !e.closest("svg") && vis(e));
  for (const el of all) {
    const isText = ownText(el) || el.matches("label, button, .mv, .ml, kbd, select");
    if (!isText) continue;
    // for elements with own text, measure the text itself (range) so a wide wrapper cannot hide a spill
    let r = rect(el);
    // only the element's OWN text nodes (a visually hidden .sr-only child must not count as visible text)
    if (ownText(el) && !el.matches("button, select")) {
      const rs = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => { const rg = document.createRange(); rg.selectNodeContents(n); return rg.getBoundingClientRect(); }).filter((x) => x.width && x.height);
      if (rs.length) r = { left: Math.min(...rs.map((x) => x.left)), right: Math.max(...rs.map((x) => x.right)), top: Math.min(...rs.map((x) => x.top)), bottom: Math.max(...rs.map((x) => x.bottom)) };
    }
    let anc = el.parentElement; while (anc && anc !== document.body && !boxed(anc)) anc = anc.parentElement;
    if (el.matches("button, .mv, .ml, label, select") && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline")
      out.push({ kind: "h-overflow", sel: sel(el), text: el.textContent.trim().slice(0, 50), sw: el.scrollWidth, cw: el.clientWidth });
    // absolutely positioned badges (e.g. the "safest" tag straddling its card border) are intentional; they are still viewport-checked below
    if (anc && anc !== document.body && getComputedStyle(el).position !== "absolute") {
      const a = rect(anc);
      if (r.left < a.left - T || r.right > a.right + T || r.top < a.top - T || r.bottom > a.bottom + T)
        out.push({ kind: "outside-box", sel: sel(el), text: el.textContent.trim().slice(0, 50), box: [r.left, r.top, r.right, r.bottom].map(Math.round), container: sel(anc), cbox: [a.left, a.top, a.right, a.bottom].map(Math.round) });
    }
    if (r.right > innerWidth + T || r.left < -T) out.push({ kind: "outside-viewport", sel: sel(el), text: el.textContent.trim().slice(0, 50), box: [r.left, r.right].map(Math.round), vw: innerWidth });
  }
  for (const m of root.querySelectorAll(".metrics > *")) if (vis(m) && m.scrollWidth > m.clientWidth + 1) out.push({ kind: "metric-overflow", sel: sel(m), text: m.textContent.trim().slice(0, 50), sw: m.scrollWidth, cw: m.clientWidth });
  for (const lb of root.querySelectorAll("label")) {
    const cb = lb.querySelector("input[type=checkbox]");
    if (!cb || !vis(lb)) continue;
    const rg = document.createRange(), sp = lb.querySelector("span") || lb;
    rg.selectNodeContents(sp);
    const tr = rg.getClientRects()[0] || sp.getBoundingClientRect(), cr = rect(cb);
    const d = Math.abs((cr.top + cr.bottom) / 2 - (tr.top + tr.bottom) / 2);
    if (d > 3) out.push({ kind: "checkbox-misaligned", sel: sel(lb), text: lb.textContent.trim().slice(0, 50), dy: +d.toFixed(1) });
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push({ kind: "page-h-scroll", sw: document.documentElement.scrollWidth, vw: innerWidth });
  return out;
}

async function audit(page, label, vp) {
  const off = await page.evaluate(layoutProbe);
  const ok = off.length === 0;
  const shot = `layout_${vp}_${label}.png`;
  if (!ok) await page.screenshot({ path: path.join(SHOTS, shot), fullPage: true });
  record(`layout ${vp} ${label}`, ok, ok ? undefined : { offenders: off.slice(0, 12), count: off.length, screenshot: `03_oyunumuz/results/e2e/defense/${shot}` });
}

async function start(browser, vp, url) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => issues.push(`pageerror: ${e}`));
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/Failed to load resource|downloadable font/.test(m.text())) issues.push(`console ${m.type()}: ${m.text()}`); });
  await addStorage(page, {});
  await page.goto(url); await page.waitForSelector("nav[aria-label='Main menu']");
  await page.getByRole("button", { name: /^Endless mode/ }).click();
  await page.getByRole("button", { name: "Let's go" }).click();
  return { ctx, page };
}
const ticks = (page) => page.locator("[role=progressbar]").first().getAttribute("aria-valuenow").then(Number);
const litCount = (page) => page.locator(".def-plaq.on").count();
const hasErr = (loc) => loc.evaluate((e) => e.classList.contains("err"));

async function layoutRun(browser, vp, name) {
  const { ctx, page } = await start(browser, vp, base);
  try {
    await page.waitForSelector(".def-card"); await page.waitForTimeout(400);
    await audit(page, "chooser", name);
    await page.getByRole("button", { name: /d = 3/ }).click();
    await page.locator(".def-side select").selectOption("fast");
    await page.waitForTimeout(300);
    await audit(page, "running", name);
    await page.getByLabel(/Show errors/).check(); await page.waitForTimeout(200);
    await audit(page, "running-reveal", name);
    await page.getByLabel(/Show errors/).uncheck();
    let sawVerdict = false, summary = false;
    for (let round = 0; round < 20 && !summary; round++) {
      // random noise can break the planted chain, so a check may pass; after 3 passed checks the wave ends and the size chooser opens again
      if (await page.getByRole("button", { name: /d = 3/ }).count()) { await page.getByRole("button", { name: /d = 3/ }).click(); await page.waitForTimeout(150); }
      if (!(await page.locator(".def-verdict").count())) for (const q of [1, 4, 7]) await page.locator("g.def-q").nth(q).click({ force: true }).catch(() => {});
      await Promise.race([page.locator(".def-verdict").getByRole("button", { name: /Continue/ }).waitFor({ timeout: 30000 }), page.getByRole("button", { name: /Play again/ }).waitFor({ timeout: 30000 })]).catch(() => {});
      if (await page.getByRole("button", { name: /Play again/ }).count()) { summary = true; break; }
      if (!(await page.locator(".def-verdict").getByRole("button", { name: /Continue/ }).count())) continue;
      if (!sawVerdict) { sawVerdict = true; await page.waitForTimeout(300); await audit(page, "verdict", name); }
      await page.locator(".def-verdict").getByRole("button", { name: /Continue/ }).click();
      await page.waitForTimeout(150);
    }
    if (!summary && (await page.getByRole("button", { name: /Play again/ }).count())) summary = true;
    if (summary) { await page.waitForTimeout(300); await audit(page, "summary", name); }
    record(`reached summary ${name}`, summary);
  } catch (e) { record(`layout run ${name}`, false, String(e).slice(0, 300)); await page.screenshot({ path: path.join(SHOTS, `error_${name}.png`) }).catch(() => {}); }
  await ctx.close();
}

async function gameplay(browser) {
  const { ctx, page } = await start(browser, { width: 1366, height: 900 }, base);
  try {
    await page.getByRole("button", { name: /d = 3/ }).click();
    await page.waitForSelector(".def-lattice");
    const t0 = await ticks(page); await page.waitForTimeout(3500); const t1 = await ticks(page);
    record("clock advances", t1 > t0, { t0, t1 });
    await page.getByLabel(/Show errors/).check();
    await page.getByRole("button", { name: /Pause/ }).click(); // freeze random noise so lit counts are deterministic
    const q = page.locator("g.def-q").nth(4);
    // clear every other (random) error first: a neighbouring error shares a tile with the middle qubit, and two errors on one tile cancel,
    // so with a dirty board fixing the middle error can legitimately leave the lit count unchanged
    for (let k = 0; k < 9; k++) { if (k !== 4 && (await hasErr(page.locator("g.def-q").nth(k)))) { await page.locator("g.def-q").nth(k).click({ force: true }); await page.waitForTimeout(80); } }
    // make sure the middle qubit carries an error, then fix it and undo
    if (!(await hasErr(q))) { await q.click({ force: true }); await page.waitForTimeout(150); }
    record("clicking a quiet qubit makes a visible error (.err)", await hasErr(q));
    const withErr = await litCount(page);
    await q.click({ force: true }); await page.waitForTimeout(150);
    const afterFix = { lit: await litCount(page), err: await hasErr(q) };
    record("clicking an error qubit (g.def-q.err) clears it and lowers the lit count", !afterFix.err && afterFix.lit < withErr, { withErr, afterFix });
    await page.getByRole("button", { name: /Undo/ }).click(); await page.waitForTimeout(150);
    const undone = { lit: await litCount(page), err: await hasErr(q) };
    record("Undo restores the error", undone.err && undone.lit === withErr, { withErr, undone });
    await page.getByLabel(/Show errors/).uncheck();
    const p0 = await ticks(page); await page.waitForTimeout(2500);
    record("Pause stops the clock", (await ticks(page)) === p0);
    await page.getByRole("button", { name: /Resume/ }).click();
    const title0 = await page.locator(".def-side h3").first().textContent().catch(() => "");
    const cp = await page.waitForSelector(".def-verdict", { timeout: 14000 }).then(() => true).catch(() => false);
    record("checkpoint appears within ~12 s", cp);
    if (cp) {
      await page.locator(".def-verdict").getByRole("button", { name: /Continue/ }).waitFor({ timeout: 15000 });
      await page.locator(".def-verdict").getByRole("button", { name: /Continue/ }).click();
      await page.waitForTimeout(300);
      const gone = (await page.locator(".def-verdict").count()) === 0;
      const title1 = await page.locator(".def-side h3").first().textContent().catch(() => "");
      const metrics = await page.locator(".def-side .metrics .mv").allTextContents();
      record("Continue works; HUD metrics (hearts/score/noise/lights) present", gone && metrics.length >= 4, { title0, title1, metrics });
      record("round counter advances after Continue", title0 !== title1, { title0, title1 });
    }
    await page.getByRole("button", { name: /Change code size/ }).click();
    record("Change code size returns to chooser", await page.locator(".def-card").first().waitFor({ timeout: 3000 }).then(() => true).catch(() => false));
  } catch (e) { record("gameplay", false, String(e).slice(0, 300)); await page.screenshot({ path: path.join(SHOTS, "error_gameplay.png") }).catch(() => {}); }
  await ctx.close();
  const w = await start(browser, { width: 1366, height: 900 }, base + "?wave=4");
  try {
    await w.page.getByRole("button", { name: /d = 3/ }).click();
    record("?wave=4 shows fix-type radios", (await w.page.getByRole("radio").count()) === 2 && (await w.page.getByRole("radio", { name: /Fix blue \(X\)/ }).count()) === 1);
    await w.page.mouse.click(5, 5); await w.page.keyboard.press("z");
    record("key Z selects Fix pink (Z)", (await w.page.getByRole("radio", { name: /Fix pink \(Z\)/ }).getAttribute("aria-checked")) === "true");
    await w.page.keyboard.press("x");
    record("key X selects Fix blue (X)", (await w.page.getByRole("radio", { name: /Fix blue \(X\)/ }).getAttribute("aria-checked")) === "true");
  } catch (e) { record("wave4", false, String(e).slice(0, 300)); await w.page.screenshot({ path: path.join(SHOTS, "error_wave4.png") }).catch(() => {}); }
  await w.ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  await layoutRun(browser, { width: 1366, height: 900 }, "desktop");
  await layoutRun(browser, { width: 390, height: 844 }, "mobile");
  await gameplay(browser);
  await browser.close();
  record("no console/page errors", issues.length === 0, issues.slice(0, 10));
  const failed = checks.filter((c) => !c.ok);
  const report = { base, passed: checks.length - failed.length, failed: failed.length, checks };
  fs.writeFileSync(path.join(RES, "defense_audit.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: report.passed, failed: report.failed, failedChecks: failed.map((f) => f.name) }));
  process.exit(failed.length ? 1 : 0);
})();
