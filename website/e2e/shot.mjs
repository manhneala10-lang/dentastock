// Chụp ảnh toàn trang: node e2e/shot.mjs <url> <out.png> [width=1440] [dsf=2]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [, , url = 'http://localhost:3100/', out = 'e2e/output/home-1440.png', w = '1440', dsf = '2'] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(w), height: 900 }, deviceScaleFactor: Number(dsf) });
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
  window.scrollTo(0, 0);
  await document.fonts.ready;
});
await page.waitForLoadState('networkidle');
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(400);
await page.addStyleTag({ content: '.float-zalo{display:none!important}' }).catch(() => {});
const dims = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
await page.screenshot({ path: out, fullPage: true });
console.log(JSON.stringify({ out, ...dims, overflowX: dims.sw > dims.cw }));
await browser.close();
