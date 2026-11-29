// Automatic layout audit of every screen and state at widths 390, 768, 1280 and 1920 px (real browser, QTA6_BROWSER selects the engine).
// Usage: node e2e/layout_audit.cjs [baseUrl] [--widths=390,1280] [--only=regex] [--selftest]    (build first: npm run build; serve: npx vite preview --port 5183)
// Output: results/e2e/layout/<screen>_<width>.png and results/e2e/layout/report.json (also printed); exit code 1 when any problem is found.
//
// Checks (all in the page, function `probe`):
//   h-scroll      the page scrolls horizontally (documentElement.scrollWidth > clientWidth)
//   clipped-text  an element with its own text whose content is wider/taller than its box (scrollWidth/Height > client + 1), overflow hidden/clip/visible
//   text-outside  the text of an element extends beyond the nearest ancestor (or itself) with a visible background or border
//   sticks-out    a descendant rect leaves its .panel/.card/.metric/.def-card/.def-slot/.def-shop-item/.region-card/button by more than 2 px
//   label-align   a checkbox/radio and the first line of its label text differ in vertical centre by more than 3 px
//   overlap       two in-flow siblings of a flex/grid container intersect by more than 2 px in both axes
// Exclusions (to keep false positives low): anything inside <svg> (board / art internals; the <svg> element itself is still checked), aria-hidden,
// .sr-only, [hidden] and zero-size elements, position:absolute/fixed elements for sticks-out and overlap (badges and tooltips straddle borders on
// purpose), text-overflow:ellipsis elements, position:sticky siblings (the sticky top bar slides over the scrolled page), (intentional truncation), inline elements for the clipped-text rule (no box), anything under a scroll
// container (overflow:auto/scroll) for text-outside, descendants behind an overflow-clipping ancestor for sticks-out, .katex internals, <kbd>, and the
// decorative backgrounds (.bg) of the briefing blocks. Tolerance is 1.5 px horizontally and 3 px vertically for text (glyph boxes exceed tight line boxes).
const fs = require("fs");
const path = require("path");
const browsers = require("./browsers.cjs");
const { baseUrl, UNLOCKED_CAMPAIGN, UNSEEN_CAMPAIGN, REGIONS, addStorage, attachIssues, gotoApp, startRegion, dismissHelp } = require("./common.cjs");

const OUT = path.resolve(__dirname, "../../results/e2e/layout");
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || "").split("=")[1];
const WIDTHS = (arg("widths") || "390,768,1280,1920").split(",").map(Number);
const ONLY = arg("only") ? new RegExp(arg("only")) : null;
const HEIGHT = (w) => (w <= 430 ? 844 : w <= 800 ? 1024 : 900);

/** Runs inside the page. Returns a list of problems. */
function probe() {
  const T = 1.5, out = [];
  const cssPath = (el) => { const p = []; for (let e = el; e && e !== document.body && p.length < 4; e = e.parentElement) { const c = typeof e.className === "string" ? e.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join(".") : ""; p.unshift(e.tagName.toLowerCase() + (c ? "." + c : "")); } return p.join(" > "); };
  const R = (el) => el.getBoundingClientRect();
  const inSvg = (el) => !!el.closest("svg") && el.tagName.toLowerCase() !== "svg";
  // content of a closed <details> (except its <summary>) is not rendered, but Chromium still reports rects for it
  const inClosedDetails = (el) => { for (let d = el.parentElement && el.parentElement.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) { if (!d.open) { const sm = d.querySelector(":scope > summary"); if (!(sm && sm.contains(el))) return true; } } return false; };
  const skip = (el) => !!el.closest("[aria-hidden=true], .sr-only, .katex, [hidden], .bg") || inSvg(el) || inClosedDetails(el);
  const visible = (el) => { const cs = getComputedStyle(el), r = R(el); return cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0 && r.width > 1 && r.height > 1; };
  const live = (el) => !skip(el) && visible(el);
  const clips = (cs) => cs.overflowX !== "visible" || cs.overflowY !== "visible";
  const scrolls = (cs) => /(auto|scroll)/.test(cs.overflowX + cs.overflowY);
  const hasBox = (cs) => {
    const bg = cs.backgroundColor, bgOn = bg && bg !== "transparent" && !/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)/.test(bg);
    const bw = ["Top", "Right", "Bottom", "Left"].some((s) => parseFloat(cs["border" + s + "Width"]) > 0 && cs["border" + s + "Style"] !== "none");
    return bgOn || bw || (cs.backgroundImage && cs.backgroundImage !== "none");
  };
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const textRect = (el) => {
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.width > 0 && q.height > 0) { l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); } }
    return l === Infinity ? null : { left: l, top: t, right: r, bottom: b };
  };
  const push = (kind, el, extra) => out.push({ kind, sel: cssPath(el), text: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50), ...extra });
  const rr = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round);

  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push({ kind: "h-scroll", scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth });

  const all = [...document.querySelectorAll("body *")].filter(live);
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (!ownText(el) || el.matches("kbd, option, script, style")) continue;
    const tr = textRect(el);
    // clipped-text
    if (cs.display !== "inline" && cs.textOverflow !== "ellipsis" && !el.matches("input, textarea, select")) {
      const dw = el.scrollWidth - el.clientWidth, dh = el.scrollHeight - el.clientHeight;
      if (el.clientWidth > 0 && (dw > 1 || (dh > 1 && clips(cs) && !scrolls(cs)))) push("clipped-text", el, { scroll: [el.scrollWidth, el.scrollHeight], client: [el.clientWidth, el.clientHeight], overflow: cs.overflowX + "/" + cs.overflowY });
    }
    // text-outside: the nearest box (the element itself counts) must contain the text
    if (!tr) continue;
    let box = el, inScroller = false;
    for (; box && box !== document.body; box = box.parentElement) { const c = getComputedStyle(box); if (hasBox(c)) break; if (scrolls(c)) { inScroller = true; break; } }
    if (inScroller || !box || box === document.body) continue;
    const b = R(box);
    if (tr.left < b.left - T || tr.right > b.right + T || tr.top < b.top - 3 || tr.bottom > b.bottom + 3) push("text-outside", el, { text_box: rr(tr), box: rr(b), container: cssPath(box) });
    if (tr.right > innerWidth + T || tr.left < -T) push("text-outside-viewport", el, { text_box: rr(tr), viewport: innerWidth });
  }

  // sticks-out of cards, panels, metrics, buttons
  for (const c of document.querySelectorAll(".panel, .card, .metric, .def-card, .def-slot, .def-shop-item, .region-card, button")) {
    if (!live(c)) continue;
    const cb = R(c);
    for (const ch of c.querySelectorAll("*")) {
      if (!live(ch)) continue;
      const cs = getComputedStyle(ch);
      if (cs.position === "absolute" || cs.position === "fixed") continue;
      let clipped = false;
      for (let a = ch.parentElement; a && a !== c; a = a.parentElement) if (clips(getComputedStyle(a)) || getComputedStyle(a).position === "absolute") { clipped = true; break; }
      if (clipped) continue;
      const r = R(ch);
      if (r.left < cb.left - 2 || r.right > cb.right + 2 || r.top < cb.top - 2 || r.bottom > cb.bottom + 2) push("sticks-out", ch, { rect: rr(r), parent: cssPath(c), parent_rect: rr(cb) });
    }
  }

  // label vs checkbox / radio
  for (const inp of document.querySelectorAll("input[type=checkbox], input[type=radio]")) {
    const lb = inp.closest("label") || (inp.id && document.querySelector(`label[for="${CSS.escape(inp.id)}"]`));
    if (!lb || !visible(lb) || skip(lb)) continue;
    let tr = null;
    const w = document.createTreeWalker(lb, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n && !tr; n = w.nextNode()) if (n.textContent.trim() && !n.parentElement.closest("svg, .sr-only")) { const g = document.createRange(); g.selectNodeContents(n); tr = [...g.getClientRects()].find((q) => q.width > 0); }
    const ir = R(inp);
    if (!tr || ir.width < 1) continue;
    const d = Math.abs((ir.top + ir.bottom) / 2 - (tr.top + tr.bottom) / 2);
    if (d > 3) push("label-align", lb, { dy: +d.toFixed(1), input: rr(ir), text_box: rr(tr) });
  }

  // overlapping siblings in flex/grid rows
  for (const p of document.querySelectorAll("body *")) {
    const pcs = getComputedStyle(p);
    if (!/flex|grid/.test(pcs.display) || !live(p) || p.closest("svg")) continue;
    const kids = [...p.children].filter((k) => { const c = getComputedStyle(k); return live(k) && !["absolute", "fixed", "sticky"].includes(c.position) && c.display !== "contents" && c.display !== "inline"; });
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = R(kids[i]), b = R(kids[j]);
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 2 && oy > 2) push("overlap", kids[i], { with: cssPath(kids[j]), a: rr(a), b: rr(b), overlap: [Math.round(ox), Math.round(oy)] });
    }
  }
  const seen = new Set();
  return out.filter((o) => { const k = o.kind + o.sel + (o.with || "") + o.text; if (seen.has(k)) return false; seen.add(k); return true; });
}

async function openAll(p) {
  await p.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
  await p.waitForFunction(() => !document.querySelector(".math-pending"), null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(250);
}
/** waits until the check clock (role=progressbar) has wrapped `n` times (n rounds), clicking Continue on verdicts; at most 45 s */
async function waitRounds(p, n) {
  let last = -1, wraps = 0; const t0 = Date.now();
  while (wraps < n && Date.now() - t0 < 45000) {
    if (await p.locator(".def-verdict").count()) { const b = p.locator(".def-verdict").getByRole("button", { name: /Continue/ }); if (await b.count()) { await b.first().click().catch(() => {}); wraps++; } }
    const pb = p.locator("[role=progressbar]").first();
    const v = (await pb.count()) ? Number(await pb.getAttribute("aria-valuenow")) : -1;
    if (v >= 0 && last >= 0 && v < last) wraps++;
    if (v >= 0) last = v;
    await p.waitForTimeout(150);
  }
}

const SCREENS = [];
const screen = (name, run, opts = {}) => SCREENS.push({ name, run, ...opts });
const endless = (p) => p.getByRole("button", { name: /^Endless mode/ }).click();
const chooser = (p) => p.locator(".def-card").first().waitFor();

screen("menu", async (p) => { await p.getByRole("button", { name: /Quick Demo/ }).waitFor(); });
screen("menu-fresh", async (p) => { await p.getByRole("button", { name: /^Play campaign/ }).waitFor(); }, { campaign: false });
screen("map-fresh", async (p) => { await p.getByRole("button", { name: /^Play campaign/ }).click(); await p.getByRole("tab").first().waitFor(); }, { campaign: false });
screen("map", async (p) => { await p.getByRole("button", { name: /^Continue campaign/ }).click(); await p.getByRole("tab").first().waitFor(); });
for (let i = 0; i < 6; i++) {
  screen(`map-tab${i + 1}`, async (p) => { await p.getByRole("button", { name: /^Continue campaign/ }).click(); await p.getByRole("tab").nth(i).click(); await p.waitForTimeout(250); });
  const id = REGIONS[i];
  screen(`${id}-setup`, async (p, audit) => {
    await startRegion(p, i); await p.waitForTimeout(300);
    if (await p.getByRole("button", { name: "Let's go" }).count()) { await audit("help"); await dismissHelp(p); }
    await chooser(p); await p.waitForTimeout(300);
  });
  screen(`${id}-running`, async (p, audit) => {
    await startRegion(p, i); await dismissHelp(p); await chooser(p);
    await p.locator(".def-card").first().click();
    await waitRounds(p, 2); await p.waitForTimeout(200);
    if (await p.locator(".def-verdict").count()) await audit("verdict");
  });
}

for (const i of [0, 1, 2, 3, 4, 5]) {
  screen(`${REGIONS[i]}-briefing`, async (p) => { await startRegion(p, i); await p.getByRole("heading", { name: "Mission briefing" }).waitFor(); await p.waitForTimeout(300); }, { campaign: "unseen" });
}
screen("shop-bought", async (p, audit) => {
  await startRegion(p, 1); await dismissHelp(p); await chooser(p);
  await audit("before");
  const buy = p.locator("button[aria-label^='Buy']:enabled"); if (await buy.count()) { await buy.first().click(); await p.waitForTimeout(300); }
});
screen("sentinel-armed", async (p) => {
  await startRegion(p, 1); await dismissHelp(p); await chooser(p); await p.locator(".def-card").first().click();
  await p.waitForFunction(() => Number((document.querySelector("[role=progressbar]") || {}).getAttribute?.("aria-valuenow")) >= 1, null, { timeout: 15000 }).catch(() => {});
  await p.mouse.click(2, 2); await p.keyboard.press("1"); await p.waitForTimeout(400);
});
screen("nexus-running", async (p, audit) => {
  await startRegion(p, 5); await dismissHelp(p); await chooser(p); await p.locator(".def-card").first().click();
  for (let t = 0; t < 4; t++) { await p.waitForTimeout(2500); await audit(`t${t + 1}`); }
  await p.waitForTimeout(2500);
});
screen("campaign-result", async (p) => {
  await startRegion(p, 0); await dismissHelp(p); await chooser(p);
  await p.getByLabel(/Computer helps/).check().catch(() => {}); await p.locator(".def-side select").selectOption("fast").catch(() => {});
  const t0 = Date.now();
  while (Date.now() - t0 < 240000 && !(await p.locator(".def-result").count())) {
    const c = p.locator(".def-verdict").getByRole("button", { name: /Continue/ });
    if (await c.count()) await c.first().click().catch(() => {});
    else if (await p.locator(".def-card").count()) { await p.locator(".def-card").first().click().catch(() => {}); await p.getByLabel(/Computer helps/).check().catch(() => {}); await p.locator(".def-side select").selectOption("fast").catch(() => {}); }
    await p.waitForTimeout(300);
  }
  await p.locator(".def-result").waitFor({ timeout: 3000 }); await p.waitForTimeout(800);
});
screen("endless-help", async (p) => { await endless(p); await p.getByRole("button", { name: "Let's go" }).waitFor(); await p.waitForTimeout(300); });
screen("endless-chooser", async (p) => { await endless(p); await dismissHelp(p); await chooser(p); await p.waitForTimeout(300); });
screen("endless-running", async (p) => { await endless(p); await dismissHelp(p); await chooser(p); await p.locator(".def-card").first().click(); await waitRounds(p, 2); await p.waitForTimeout(200); });
screen("endless-summary", async (p) => { await endless(p); await p.getByRole("button", { name: /Play again/ }).waitFor(); await p.waitForTimeout(500); }, { query: "?demoSummary=1" });
const demoNext = async (p, n) => { for (let i = 0; i < n; i++) await p.getByRole("button", { name: "Next", exact: true }).click(); await p.waitForTimeout(250); };
const demoStart = async (p) => { await p.getByRole("button", { name: /^Quick Demo/ }).click(); await p.getByRole("button", { name: "Next", exact: true }).waitFor(); };
const click = async (p, name, times = 1) => { for (let i = 0; i < times; i++) await p.getByRole("button", { name }).first().click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(250); };
for (let n = 1; n <= 9; n++) {
  screen(`demo-step${n}`, async (p, audit) => {
    await demoStart(p); await demoNext(p, n - 1);
    if (n === 3) { await audit("a"); await click(p, "Hit the sentinel"); }
    if (n === 4) { await audit("a"); await click(p, "Re-measure"); }
    if (n === 5) { await audit("a"); await click(p, /^Grow/, 3); }
    if (n === 2) { await audit("a"); await click(p, "Add an error", 3); }
    if (n === 7) {
      const tabs = p.getByRole("group", { name: "Event" }).getByRole("button"); const k = await tabs.count();
      for (let i = 0; i < k; i++) {
        await tabs.nth(i).click(); await p.waitForTimeout(250); await audit(`tab${i + 1}`);
        const act = p.getByRole("button", { name: /^(Let it land|Calibrate|Reset the qubit)$/ }); if (await act.count()) { await act.first().click(); await p.waitForTimeout(300); await audit(`tab${i + 1}-used`); }
      }
    }
  });
}
screen("codex-concepts", async (p) => { await p.getByRole("button", { name: "Quantum Codex", exact: true }).click(); await p.getByRole("tab", { name: "Concepts" }).waitFor(); await openAll(p); });
screen("codex-research", async (p) => { await p.getByRole("button", { name: "Quantum Codex", exact: true }).click(); await p.getByRole("tab", { name: /^Research/ }).click(); await openAll(p); });
screen("codex-cast", async (p) => { await p.getByRole("button", { name: "Quantum Codex", exact: true }).click(); await p.getByRole("tab", { name: "Cast" }).click(); await openAll(p); });
screen("settings", async (p) => { await p.getByRole("button", { name: /^Settings/ }).first().click(); await p.getByRole("heading", { name: "Settings" }).first().waitFor(); await p.waitForTimeout(200); });
screen("credits", async (p) => { await p.getByRole("button", { name: "Credits", exact: true }).click(); await p.getByRole("heading", { name: /Credits/ }).first().waitFor(); await openAll(p); });
screen("circuit-lab", async (p) => { await p.getByRole("button", { name: /^Circuit Lab/ }).click(); await p.getByRole("heading", { name: /Circuit Lab/ }).first().waitFor(); await p.waitForTimeout(400); });
screen("endless-chooser-large-text", async (p) => { await endless(p); await dismissHelp(p); await chooser(p); await p.waitForTimeout(300); }, { settings: { text: "large" } });

/** `--selftest`: injects known defects into the menu page and checks that every rule reports them (guards against a silently blind audit). */
async function selftest() {
  const browser = await browsers.launch(), page = await (await browser.newContext({ viewport: { width: 800, height: 700 } })).newPage();
  await addStorage(page, {}); await gotoApp(page, baseUrl());
  await page.evaluate(() => {
    const d = document.createElement("div");
    d.innerHTML = `<div class="panel" style="width:200px;background:#eee;border:1px solid #999;margin:10px"><span style="display:inline-block;width:300px;height:20px;background:red">sticks</span></div>
      <div style="width:100px;background:#ddd;padding:4px"><span style="display:block;white-space:nowrap;overflow:hidden;width:100px">a very long text that is clipped by its box for sure</span></div>
      <div style="width:100px;background:#ddd"><p style="white-space:nowrap;margin:0">a very long text that spills out of the box</p></div>
      <label style="display:flex;align-items:flex-start"><input type="checkbox" style="margin-top:30px"> label text</label>
      <div style="display:flex"><div style="width:100px;height:30px;background:#aaa">one</div><div style="width:100px;height:30px;background:#bbb;margin-left:-50px">two</div></div>`;
    document.querySelector("main").prepend(d);
  });
  const kinds = new Set((await page.evaluate(probe)).map((p) => p.kind));
  await browser.close();
  const need = ["sticks-out", "clipped-text", "text-outside", "label-align", "overlap"], missing = need.filter((k) => !kinds.has(k));
  console.log(missing.length ? `selftest FAILED, rules that found nothing: ${missing.join(", ")}` : `selftest ok (${[...kinds].join(", ")})`);
  process.exit(missing.length ? 1 : 0);
}

(async () => {
  if (process.argv.includes("--selftest")) return selftest();
  fs.mkdirSync(OUT, { recursive: true });
  const base = baseUrl();
  const browser = await browsers.launch();
  const report = { generated: new Date().toISOString(), base, widths: WIDTHS, screens: 0, problems: 0, results: [], errors: [] };
  const runWidth = async (w) => {
    for (const s of SCREENS) {
      if (ONLY && !ONLY.test(s.name)) continue;
      const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT(w) }, hasTouch: w <= 768 });
      const page = await ctx.newPage();
      const issues = []; attachIssues(page, issues);
      await addStorage(page, { campaign: s.campaign === false ? null : s.campaign === "unseen" ? UNSEEN_CAMPAIGN : UNLOCKED_CAMPAIGN, settings: s.settings || {} });
      const audit = async (state) => {
        const name = state ? `${s.name}-${state}` : s.name;
        const problems = await page.evaluate(probe);
        const shot = path.join(OUT, `${name}_${w}.png`);
        await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
        report.results.push({ screen: name, width: w, screenshot: path.relative(path.resolve(__dirname, "../.."), shot).replace(/\\/g, "/"), problems });
        report.problems += problems.length; report.screens++;
      };
      try {
        await gotoApp(page, base + (s.query || ""));
        await s.run(page, audit);
        await audit("");
      } catch (e) { report.errors.push({ screen: s.name, width: w, error: String(e).split("\n")[0].slice(0, 200) }); await page.screenshot({ path: path.join(OUT, `ERROR_${s.name}_${w}.png`) }).catch(() => {}); }
      if (issues.length) report.errors.push({ screen: s.name, width: w, console: issues.slice(0, 3) });
      await ctx.close();
    }
  };
  await Promise.all(WIDTHS.map(runWidth));
  await browser.close();
  report.results.sort((a, b) => a.screen.localeCompare(b.screen) || a.width - b.width);
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
  const bad = report.results.filter((r) => r.problems.length);
  console.log(JSON.stringify({ screens: report.screens, withProblems: bad.length, problems: report.problems, errors: report.errors }, null, 1));
  for (const r of bad) console.log(`${r.screen} @${r.width}: ${r.problems.length}  ` + r.problems.slice(0, 6).map((p) => `${p.kind}[${p.sel}|${p.text}]`).join("; "));
  process.exit(report.problems || report.errors.length ? 1 : 0);
})();
