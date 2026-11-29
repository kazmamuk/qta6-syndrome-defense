// Prints a local HTML file to PDF with headless Chromium. Usage: node e2e/pdf.cjs input.html output.pdf
const { chromium } = require("playwright");
(async () => {
  const [input, output] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto("file://" + require("path").resolve(input)); await p.waitForTimeout(500);
  await p.pdf({ path: output, format: "A4", printBackground: true, preferCSSPageSize: true });
  await b.close();
})();
