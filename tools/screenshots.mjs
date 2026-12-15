// Export the actual offline pages. Keep the reference screenshots independent of local settings.
import { chromium } from 'playwright';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root } from './qoder-source.mjs';
import { renderCovers } from './cover.mjs';

const views = [
  ['app', 'index.html', 1320, 800],
  ['mobile', 'index.html', 390, 844],
  ['overview', 'catalog.html', 1440, 920],
  ['components', 'catalog.html', 1440, 1000, 'components'],
  ['rust', 'catalog.html', 1440, 900, 'portable'],
  ['library', 'examples/library.html', 1376, 876],
  ['library-mobile', 'examples/library.html', 390, 844],
  ['settings', 'examples/starter.html', 1366, 1080],
  ['hero', 'web.html', 1440, 1184],
];
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', deviceScaleFactor: 2, locale: 'zh-CN' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('requestfailed', (request) => errors.push(request.url()));
  for (const [name, file, width, height, hash] of views) {
    for (const mode of ['light', 'dark']) {
      const url = pathToFileURL(join(root, file));
      url.searchParams.set('theme', `forest-${mode}`);
      if (hash) url.hash = hash;
      await page.setViewportSize({ width, height });
      await page.goto(url.href);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      });
      if (hash) {
        await page.locator(`#${hash}`).evaluate((el, anchor) => {
          const top = el.getBoundingClientRect().top + scrollY;
          window.scrollTo({ top: top - (anchor === 'portable' ? 112 : 80), behavior: 'instant' });
        }, hash);
      }
      if (errors.length) throw Error(errors.join('\n'));
      await page.screenshot({ path: join(root, `docs/screenshots/${name}-${mode}.png`), animations: 'disabled' });
      console.log(`${name}-${mode}`);
    }
  }
  await renderCovers(page);
} finally {
  await browser.close();
}
