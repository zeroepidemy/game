// Browser smoke test using the system Chrome (no browser download).
// Usage: node scripts/smoke.mjs <url> <outDir> [actions]
// Simulates a phone: touch drag, pinch zoom, tap on a building.
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? '/tmp';
const executablePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';

const browser = await chromium.launch({
  executablePath,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url);
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/smoke-1-start.png` });

const cdp = await ctx.newCDPSession(page);
const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });

// One-finger drag.
await touch('touchStart', [[200, 500]]);
for (let i = 1; i <= 10; i++) await touch('touchMove', [[200 - i * 10, 500 - i * 5]]);
await touch('touchEnd', []);
await page.waitForTimeout(600);

// Pinch out (zoom in).
await touch('touchStart', [[170, 420], [220, 470]]);
for (let i = 1; i <= 10; i++) await touch('touchMove', [[170 - i * 8, 420 - i * 8], [220 + i * 8, 470 + i * 8]]);
await touch('touchEnd', []);
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/smoke-2-zoomed.png` });

const extra = process.env.SMOKE_EXTRA;
if (extra) {
  const fn = (await import(extra)).default;
  await fn(page, touch, out);
}

console.log(JSON.stringify({ errors }, null, 1));
await browser.close();
