// Only serve synchronized presentation resources. Site script execution is disabled.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { root } from './qoder-source.mjs';

const regions = [
  ['.qw-hero h1', 'HeroSection_heroTitle'], ['.qw-hero p', 'HeroSection_heroDescription'],
  ['.qw-stage', 'HeroMotionEmbed_qoder-hero-motion-embed'], ['.qw-product', 'NewQoderLiveDemo_new-qoder-demo-viewport'],
  ['.qwb-window', 'NewQoderLiveDemo_new-qoder-demo'], ['.qwb-dock', 'new-qoder-dock_surface'],
  ['.qwb-sidebar', 'NewQoderLiveDemo_nq-workbench-sidebar'], ['.qwb-panel', 'NewQoderLiveDemo_nq-main'],
  ['.qwb-art', 'NewQoderLiveDemo_nq-forest-doodle-wrap'], ['.qwb-activity', 'NewQoderLiveDemo_nq-activity-card'],
  ['.qwb-grid', 'NewQoderLiveDemo_nq-activity-grid'], ['.qwb-composer', 'NewQoderLiveDemo_nq-composer'],
  ['.qwb-toolbar', 'NewQoderLiveDemo_nq-composer-toolbar'], ['.qwb-devices', 'new-qoder-sidebar_deviceBar'],
  ['.qwb-group', 'new-qoder-sidebar_groupTitle']
];

async function measure(page, selectors) {
  return page.evaluate(async list => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return list.map(selector => {
      const element = document.querySelector(selector);
      if (!element) throw Error('Missing region ' + selector);
      const { x, y, width, height } = element.getBoundingClientRect();
      if (!width || !height) throw Error('Empty region ' + selector);
      return [x, y, width, height];
    });
  }, selectors);
}

export async function compareWeb({ origin, html, sheets, selector, assets, font }) {
  const browser = await chromium.launch({ channel: 'chromium' });
  try {
    for (const width of [1440, 1180, 900]) {
      const options = { viewport: { width, height: 1000 }, reducedMotion: 'reduce' };
      const source = await browser.newPage(options);
      const local = await browser.newPage(options);
      await source.route('**/*', route => {
        const url = route.request().url();
        if (url === origin) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html,
          headers: { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline' https:; img-src data: https:; font-src https:" } });
        if (url === font.url || url.includes('/instrument-sans-latin-500.')) {
          const path = join(root, url === font.url ? font.file : 'assets/fonts/instrument-sans-500.woff2');
          return route.fulfill({ path, contentType: 'font/woff2', headers: { 'Access-Control-Allow-Origin': '*' } });
        }
        const sheet = sheets.find(s => s.url === url);
        if (sheet) return route.fulfill({ contentType: 'text/css', body: sheet.css });
        const asset = Object.keys(assets).find(name => assets[name].url === url);
        if (asset) return route.fulfill({ path: join(root, 'assets/web-demo', asset) });
        return route.abort();
      });
      await local.route(/^https?:/, route => route.abort());
      await Promise.all([source.goto(origin), local.goto(pathToFileURL(join(root, 'web.html')).href)]);
      await source.evaluate(() => {
        document.querySelector('[class*="HeroBanner_bannerSlotLoading"]')?.remove();
        const section = document.querySelector('[class*="NewQoderLiveDemo_nq-home-content__"]');
        const fragment = section?.closest('[hidden][id^="S:"]');
        if (fragment) {
          const slot = document.getElementById('B:' + fragment.id.slice(2));
          if (!slot) throw Error('Review streamed landing template');
          slot.replaceWith(...fragment.childNodes);
        }
      });
      const [before, after] = await Promise.all([
        measure(source, regions.map(([, name]) => selector(name))), measure(local, regions.map(([name]) => name))
      ]);
      const diffs = before.map((rect, i) => Math.max(...rect.map((v, j) => Math.abs(after[i][j] - v))));
      for (const [i, difference] of diffs.entries()) {
        assert.ok(difference <= 1, width + 'px ' + regions[i][0] + ' source ' + before[i] + ' local ' + after[i]);
      }
      console.log(width + 'px · ' + regions.length + ' regions · maximum geometry delta ' + Math.max(...diffs).toFixed(2) + 'px');
      await Promise.all([source.close(), local.close()]);
    }
  } finally { await browser.close(); }
}
