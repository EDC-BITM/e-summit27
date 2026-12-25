// The pictures a chat or a search page shows for the site, taken from the opening screen itself.
// Run with the site on localhost: node tools/share.mjs http://localhost:5220 [og wide classic square]
import { createRequire } from 'node:module';
import path from 'node:path';
import sharp from 'sharp';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), OUT = path.resolve(import.meta.dirname, '../src/assets/share');
const SIZES = { og: [1200, 630], wide: [1920, 1080], classic: [1440, 1080], square: [1200, 1200] }, [url, ...names] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
for (const n of names.length ? names : Object.keys(SIZES)) {
  const [width, height] = SIZES[n], page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`${url}/?debug`); await page.waitForFunction(() => window.__stage); await page.evaluate(() => __stage.skipOpening());
  await page.addStyleTag({ content: '.bar, .hero__acts, .motion { display: none !important }' }); await page.waitForTimeout(5000);
  const png = await page.screenshot({ type: 'png' }); await sharp(png).jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(path.join(OUT, `${n}.jpg`)); console.log(n, width, height); await page.close();
}
await browser.close();
