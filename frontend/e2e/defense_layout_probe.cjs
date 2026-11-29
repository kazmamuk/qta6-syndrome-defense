const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  await page.goto("http://127.0.0.1:5173/");
  await page.waitForTimeout(800); await page.keyboard.press("Escape"); await page.mouse.click(5, 5); await page.waitForTimeout(500);
  await page.getByRole("button", { name: /Syndrome Defense/ }).click();
  await page.getByRole("button", { name: "Let's go" }).click();
  await page.getByRole("button", { name: /Size 5:/ }).click();
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => [...document.querySelectorAll(".def-side .metric")].map((m) => {
    const b = m.getBoundingClientRect(), ml = m.querySelector(".ml").getBoundingClientRect(), mv = m.querySelector(".mv").getBoundingClientRect();
    const cs = getComputedStyle(m), cl = getComputedStyle(m.querySelector(".ml"));
    return { box: [b.top, b.bottom, b.height], mv: [mv.top, mv.bottom], ml: [ml.top, ml.bottom], display: cs.display, h: cs.height, mlpos: cl.position, mlmargin: cl.marginTop, mltransform: cl.transform };
  }));
  console.log(JSON.stringify(r, null, 1));
  const cb = await page.evaluate(() => [...document.querySelectorAll(".def-side label")].map((l) => { const i = l.querySelector("input").getBoundingClientRect(), b = l.getBoundingClientRect(); return { label: [b.top, b.bottom], input: [i.top, i.bottom], cs: getComputedStyle(l.querySelector("input")).cssText.slice(0,0), va: getComputedStyle(l.querySelector("input")).verticalAlign, ld: getComputedStyle(l).display }; }));
  console.log(JSON.stringify(cb));
  await browser.close();
})();
