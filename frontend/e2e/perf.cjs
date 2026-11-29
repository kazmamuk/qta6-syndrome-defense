// Measures the production build in real Chromium. Numbers are machine dependent; the throttled profile emulates a mid-range phone
// (4x CPU slowdown, 1.6 Mbit/s down, 150 ms RTT) with Chrome DevTools Protocol throttling. Usage: node e2e/perf.cjs [baseUrl] [outJson]
const browsers = require("./browsers.cjs");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { baseUrl, UNLOCKED_CAMPAIGN, addStorage, gotoApp, startRegion, dismissHelp } = require("./common.cjs");

const stats = (a) => { const s = [...a].sort((x, y) => x - y); const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { n: a.length, mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), max: +s[s.length - 1].toFixed(2) }; };

(async () => {
  const base = baseUrl();
  const outJson = process.argv[3] || path.resolve(__dirname, "../../results/e2e/performance.json");
  const dist = path.resolve(__dirname, "../dist");
  const out = { generated: new Date().toISOString(), machine: { cpus: require("os").cpus().length, node: process.version }, build: {}, load: {}, runtime: {} };
  // 1. static sizes (raw and gzip: GitHub Pages serves gzip)
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = walk(dist).map((f) => { const b = fs.readFileSync(f); return { f: path.relative(dist, f), raw: b.length, gzip: zlib.gzipSync(b).length }; });
  const sum = (re) => files.filter((x) => re.test(x.f)).reduce((a, x) => ({ raw: a.raw + x.raw, gzip: a.gzip + x.gzip }), { raw: 0, gzip: 0 });
  out.build = { js: sum(/\.js$/), css: sum(/\.css$/), fonts_woff2: sum(/\.woff2$/), fonts_woff_unused_fallback: sum(/\.woff$/), total: sum(/.*/), files: files.length };
  const browser = await browsers.launch();
  // 2. cold load, desktop vs throttled
  for (const [name, throttle] of [["desktop", false], ["mobile_like_throttled", true]]) {
    const times = [], bytes = [];
    for (let i = 0; i < 3; i++) {
      const ctx = await browser.newContext({ viewport: throttle ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      await page.addInitScript(() => { sessionStorage.setItem("qta6.intro.seen", "1"); });
      const cdp = await ctx.newCDPSession(page);
      if (throttle) { await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1e6) / 8, uploadThroughput: (750 * 1e3) / 8 }); }
      let total = 0; page.on("response", async (r) => { try { total += (await r.body()).length; } catch {} });
      const t0 = Date.now();
      await page.goto(base);
      await page.waitForSelector("nav[aria-label='Main menu'] button");
      times.push(Date.now() - t0); await page.waitForTimeout(300); bytes.push(total);
      await ctx.close();
    }
    out.load[name] = { to_interactive_menu_ms: stats(times), transferred_bytes_uncompressed_server: Math.round(bytes.reduce((a, b) => a + b, 0) / bytes.length) };
  }
  // 2b. what the player sees first now that an opening precedes the menu: time until the studio logo (the first frame of the opening) is on screen
  for (const [name, throttle] of [["desktop", false], ["mobile_like_throttled", true]]) {
    const times = [];
    for (let i = 0; i < 3; i++) {
      const ctx = await browser.newContext({ viewport: throttle ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      if (throttle) { await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1e6) / 8, uploadThroughput: (750 * 1e3) / 8 }); }
      const t0 = Date.now();
      await page.goto(base);
      await page.locator(".studio-logo").first().waitFor({ state: "visible" });
      times.push(Date.now() - t0);
      await ctx.close();
    }
    out.load[name + "_to_studio_logo_ms"] = stats(times);
  }
  // 3. opening frame stability (5 s studio screen + 10.7 s of posters) and long tasks
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); const page = await ctx.newPage();
    await page.addInitScript(() => { window.__frames = []; window.__long = 0; new PerformanceObserver((l) => { window.__long += l.getEntries().length; }).observe({ entryTypes: ["longtask"] }); });
    await page.goto(base); await page.getByRole("dialog", { name: /Opening sequence/ }).waitFor(); // the opening starts at once (15.7 s)
    await page.evaluate(() => { let last = performance.now(); const loop = (n) => { window.__frames.push(n - last); last = n; if (window.__frames.length < 1400) requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    await page.waitForSelector(".opening", { state: "detached", timeout: 40000 });
    const fr = await page.evaluate(() => ({ f: window.__frames.slice(2), long: window.__long }));
    out.runtime.intro_frame_ms = stats(fr.f); out.runtime.intro_fps_mean = +(1000 / stats(fr.f).mean).toFixed(1); out.runtime.intro_long_tasks_over_50ms = fr.long;
    out.runtime.intro_frames_over_33ms = fr.f.filter((x) => x > 33.4).length;
    await ctx.close();
  }
  // 4-6. district start-up time, noise-clock smoothness and memory
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const page = await ctx.newPage();
    await addStorage(page, { campaign: UNLOCKED_CAMPAIGN });
    await gotoApp(page, base); await page.waitForSelector("nav[aria-label='Main menu']");
    const heap = async () => page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6 * 10) / 10 : null));
    out.runtime.js_heap_mb_after_load = await heap();
    const sw = {};
    for (const i of [0, 1, 2, 3, 4, 5]) {
      await gotoApp(page, base);
      const t0 = Date.now(); await startRegion(page, i); await dismissHelp(page); await page.locator(".def-card").first().waitFor(); sw[`district_${i + 1}`] = Date.now() - t0;
    }
    out.runtime.district_start_ms_menu_to_size_chooser = sw;
    // frame times while the board runs (largest code size of district 6)
    const cards = page.locator(".def-card"); await cards.last().click(); await page.locator("g.def-q").first().waitFor();
    const fr = await page.evaluate(async () => { const t = []; let last = performance.now(); for (let k = 0; k < 180; k++) { await new Promise((r) => requestAnimationFrame(r)); const n = performance.now(); t.push(n - last); last = n; } return t; });
    out.runtime.board_frame_ms = stats(fr.slice(2));
    out.runtime.js_heap_mb_after_six_districts = await heap();
    await ctx.close();
  }
  fs.mkdirSync(path.dirname(outJson), { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ build: { js_gzip_kB: +(out.build.js.gzip / 1024).toFixed(1), css_gzip_kB: +(out.build.css.gzip / 1024).toFixed(1), fonts_woff2_kB: +(out.build.fonts_woff2.raw / 1024).toFixed(0) }, load: out.load, runtime: out.runtime }, null, 1));
  await browser.close();
})();
