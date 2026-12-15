import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const themes = Object.keys(require('../tokens.json').themes);
const axe = require.resolve('axe-core/axe.min.js');

for (const path of ['/', '/web.html', '/examples/workbench.html', '/examples/starter.html', '/examples/library.html', '/catalog.html']) {
  test(`${path} has readable text and accessible names in every theme`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(path);
    await page.addScriptTag({ path: axe });
    await page.evaluate(() => document.fonts.ready);
    for (const theme of themes) {
      await test.step(theme, async () => {
        const issues = await page.evaluate(async id => {
          window.QTheme.set(id, { persist: false, animate: false });
          await new Promise(requestAnimationFrame);
          const results = await window.axe.run(document, {
            runOnly: ['color-contrast', 'label-content-name-mismatch'],
            resultTypes: ['violations']
          });
          return results.violations.map(({ id, nodes }) => [id, nodes.slice(0, 4).map(n => n.target)]);
        }, theme);
        expect.soft(issues, `${path} · ${theme}`).toEqual([]);
      });
    }
  });
}
