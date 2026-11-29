// Keyboard-only play in real Chromium: no mouse events are used after page load. Usage: node e2e/keyboard.cjs [baseUrl] [outJson]
const browsers = require("./browsers.cjs");
const fs = require("fs");
const path = require("path");
const { baseUrl, UNLOCKED_CAMPAIGN, addStorage, gotoApp } = require("./common.cjs");

(async () => {
  const base = baseUrl();
  const outJson = process.argv[3] || path.resolve(__dirname, "../../results/e2e/keyboard_test.json");
  const browser = await browsers.launch();
  const results = [];
  const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(ok ? "PASS" : "FAIL", name, detail); };
  const probe = (page) => page.evaluate(() => {
    const a = document.activeElement;
    return { name: (a.getAttribute("aria-label") || a.innerText || a.textContent || "").trim().replace(/\s+/g, " "), role: a.getAttribute("role"), cls: typeof a.className === "string" ? a.className : (a.className && a.className.baseVal) || "" };
  });
  // Reaches a control with Tab. Chromium and WebKit wrap around at the end of the document; headless Firefox does not (focus stays on the last
  // control), so if the target is not found going forward the search continues backwards with Shift+Tab.
  const tabTo = async (page, test, max = 150) => {
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < max; i++) {
        await page.keyboard.press(key);
        const info = await probe(page);
        if (test(info)) return info;
      }
    }
    throw new Error("could not reach the target by Tab within " + max + " presses (forward and backward)");
  };
  const newPage = async (campaign) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await addStorage(page, { campaign });
    await gotoApp(page, base);
    await page.waitForSelector("nav[aria-label='Main menu']");
    return page;
  };

  // 1. a whole first district with the keyboard: menu -> map -> district -> help -> size -> fix a qubit
  try {
    const page = await newPage(null);
    await tabTo(page, (i) => /^Play campaign/.test(i.name)); await page.keyboard.press("Enter");
    await tabTo(page, (i) => i.role === "tab" && /Quantum Academy/.test(i.name)); await page.keyboard.press("Enter");
    await tabTo(page, (i) => /^Start mission/.test(i.name)); await page.keyboard.press("Enter");
    await page.locator(".defense").waitFor();
    await tabTo(page, (i) => /^Got it/.test(i.name)); await page.keyboard.press("Enter"); // first visit: the mission briefing
    await page.waitForTimeout(200);
    if (await page.getByRole("button", { name: "Let's go" }).count()) { await tabTo(page, (i) => /^Let's go/.test(i.name)); await page.keyboard.press("Enter"); }
    await tabTo(page, (i) => /def-card/.test(i.cls) && /d = \d/.test(i.name)); await page.keyboard.press("Enter");
    await page.locator("g.def-q").first().waitFor();
    check("A1 menu -> map -> district -> briefing -> help -> code size, keyboard only", true);
    const errs = () => page.getByRole("button", { name: /Undo/ }).isEnabled().then(Number);
    const before = await errs();
    await tabTo(page, (i) => i.role === "button" && /def-q/.test(i.cls), 200);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(150);
    const after = await errs();
    check("a qubit can be fixed with Enter (the Undo button becomes available)", before !== after, `Undo enabled before=${before} after=${after}`);
    await page.context().close();
  } catch (e) { check("A1 keyboard-only district", false, String(e).slice(0, 200)); }

  // 2. Endless mode: skip-link, Escape handling, Codex overlay
  try {
    const page = await newPage(UNLOCKED_CAMPAIGN);
    await tabTo(page, (i) => /^Endless mode/.test(i.name)); await page.keyboard.press("Enter");
    await page.locator(".defense").waitFor();
    check("Endless mode opens with the keyboard", true);
    await page.context().close();
    const p2 = await newPage(null);
    await p2.keyboard.press("Tab");
    check("on a normal page load the first Tab stop is the Skip to content link", /Skip to content/.test(await p2.evaluate(() => document.activeElement.textContent || "")));
    await p2.keyboard.press("Enter");
    check("activating the skip link moves focus to the main content", await p2.evaluate(() => location.hash === "#main"));
    await tabTo(p2, (i) => /^Quantum Codex$/.test(i.name)); await p2.keyboard.press("Enter");
    await p2.getByRole("tab", { name: "Concepts" }).waitFor();
    check("the Codex opens with the keyboard", true);
    await p2.context().close();
  } catch (e) { check("endless / skip link / codex", false, String(e).slice(0, 200)); }

  // 3. the opening can be skipped with Escape, and focus lands on the main content
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const page = await ctx.newPage();
    await page.goto(base);
    await page.waitForSelector(".opening");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".opening", { state: "detached", timeout: 3000 });
    check("the opening can be skipped with Escape", true);
    check("after the opening, keyboard focus is placed on the main content", await page.waitForFunction(() => document.activeElement && document.activeElement.id === "main", null, { timeout: 3000 }).then(() => true, () => false));
    await ctx.close();
  } catch (e) { check("intro skip", false, String(e).slice(0, 200)); }

  fs.mkdirSync(path.dirname(outJson), { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify({ generated: new Date().toISOString(), results }, null, 1));
  await browser.close();
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
