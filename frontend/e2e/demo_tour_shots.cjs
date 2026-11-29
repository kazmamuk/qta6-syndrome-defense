const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const out = "../results/e2e/demo/";
  for (const w of [390, 768, 1280, 1920]) {
    const p = await b.newPage({ viewport: { width: w, height: w < 800 ? 844 : 900 } });
    await p.addInitScript(() => { localStorage.setItem("qta6.settings", JSON.stringify({ introAuto: "skip" })); sessionStorage.setItem("qta6.intro.seen", "1"); });
    await p.goto("http://127.0.0.1:5184/");
    await p.getByRole("button", { name: /Quick Demo/ }).click();
    for (let i = 1; i <= 9; i++) {
      await p.waitForTimeout(700);
      const ov = await p.evaluate(() => { const d = document.documentElement; const bad = []; document.querySelectorAll(".demo-tour *").forEach((e) => { if (e.closest("svg")) return; if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible" ) bad.push(e.className); }); return { sw: d.scrollWidth, cw: d.clientWidth, bad: bad.slice(0, 4) }; });
      if (ov.sw > ov.cw || ov.bad.length) console.log("OVERFLOW", w, i, JSON.stringify(ov));
      await p.screenshot({ path: `${out}step${i}_${w}.png`, fullPage: true });
      if (i < 9) await p.keyboard.press("ArrowRight");
    }
    await p.close();
  }
  await b.close();
})();
