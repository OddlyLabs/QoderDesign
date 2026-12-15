import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);

test('file previews retain their toolbar icons without local mask requests', async ({ page }) => {
  const failed = [];
  page.on('requestfailed', request => failed.push(request.url()));
  for (const file of ['index.html', 'web.html']) {
    await page.goto(pathToFileURL(file).href);
    const icons = page.locator('.qdk-dock-icon');
    await expect(icons).toHaveCount(8);
    expect(await icons.evaluateAll(items => items.every(item => getComputedStyle(item).maskImage.includes('data:image/svg+xml')))).toBe(true);
    await page.locator('[data-dock="4"]').click();
    await expect(page.locator('#qwb-options')).toBeVisible();
    await page.keyboard.press('Escape');
  }
  expect(failed).toEqual([]);
});

for (const path of ['/', '/web.html', '/examples/workbench.html', '/examples/starter.html', '/examples/library.html']) {
  test(path + ' loads all local resources and resolves its icons', async ({ page }) => {
    const problems = [];
    page.on('pageerror', e => problems.push(e.message));
    page.on('requestfailed', r => problems.push(r.url()));
    page.on('response', r => { if (!r.ok()) problems.push(r.url()); });
    page.on('request', r => { if (new URL(r.url()).hostname !== '127.0.0.1') problems.push(r.url()); });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const missing = await page.locator('use').evaluateAll(nodes => nodes.map(n => n.getAttribute('href')).filter(id => !document.querySelector(id)));
    expect(missing).toEqual([]);
    expect(problems).toEqual([]);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const issues = await page.evaluate(async () => {
      const results = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
      return results.violations.map(({ id, nodes }) => [id, nodes.slice(0, 4).map(n => n.target)]);
    });
    expect(issues).toEqual([]);
  });
}

test('drawer and the activity grid preserve keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 1320, height: 800 });
  await page.goto('/');
  const grid = page.locator('.qwb-cell');
  await grid.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(grid.nth(7)).toBeFocused();
  await page.keyboard.press('End');
  await expect(grid.last()).toBeFocused();
  await expect(page.locator('.qwb-cell[tabindex="0"]')).toHaveCount(1);
  const toggle = page.locator('[data-q-sidebar-toggle]');
  await toggle.click();
  await expect(page.locator('.qwb-sidebar')).toBeHidden();
  await toggle.click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(page.locator('[data-qwb-close]')).toBeFocused();
  await expect(page.locator('.qwb-panel')).toHaveAttribute('inert', '');
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(page.locator('.qwb-panel')).not.toHaveAttribute('inert', '');
});

test('web panels, menu selections and local submission work in the scaled canvas', async ({ page }) => {
  await page.goto('/web.html');
  await page.locator('[data-panel="1"]').click();
  await page.locator('.qdk-right [data-project="qoder-web"]').click();
  await expect(page.locator('.qwb-workspace [data-choice]')).toHaveText('qoder-web');
  await expect(page.locator('.qdk-right')).toBeHidden();
  await page.locator('.qwb-model .qwb-choice').click();
  await page.locator('#qwb-model [data-value="Auto"]').click();
  await expect(page.locator('.qwb-model [data-choice]')).toHaveText('Auto');
  const input = page.locator('textarea');
  await input.fill('先整理');
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await expect(input).toHaveValue('先整理');
  await input.press('Shift+Enter');
  await input.pressSequentially('notes');
  await input.press('Enter');
  await expect(page.locator('.qwb-thread p')).toHaveText('先整理 notes');
  await page.locator('[data-panel="0"]').click();
  await expect(page.locator('.qdk-log')).toContainText('notes');
  await page.keyboard.press('Escape');
  await expect(page.locator('.qdk-bottom')).toBeHidden();
});

test('the independent notebook persists text and aggregates activity without preview assets', async ({ page }) => {
  const preview = [];
  page.on('request', r => { if (/web-demo|preview[.]|brand[/]/.test(r.url())) preview.push(r.url()); });
  await page.goto('/examples/workbench.html');
  const input = page.locator('textarea');
  await input.fill('本周的访谈记录');
  await input.press('Enter');
  await page.reload();
  await expect(page.locator('.qwb-thread p')).toHaveText('本周的访谈记录');
  await page.locator('[data-all]').click();
  await expect(page.locator('.qwb-cell').last()).toHaveAttribute('data-level', '1');
  await page.getByRole('button', { name: '阅读摘录' }).click();
  await expect(page.locator('.qwb-thread')).toBeHidden();
  await expect(page.locator('.qwb-cell').last()).toHaveAttribute('data-level', '0');
  expect(preview).toEqual([]);
});

test('catalog embeds the shared workbench, syncs the current theme and preserves drafts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto('/catalog.html?theme=forest-light#surfaces');
  const view = page.frameLocator('[data-surface-frame]');
  await expect(view.locator('.qwb-grid')).toBeVisible();
  await expect(view.locator('.qwb-sidebar')).toBeHidden();
  const draft = view.locator('textarea');
  await draft.fill('还未发送');
  await page.locator('.dk-header [data-q-theme-toggle]').click();
  await expect(view.locator('html')).toHaveAttribute('data-theme', 'forest-dark');
  await expect(draft).toHaveValue('还未发送');
  await page.getByRole('button', { name: '松间笔记', exact: true }).click();
  await expect(view.locator('.qwb-app-title')).toHaveText('松间笔记');
  await expect(page.locator('[data-surface-open]')).toHaveAttribute('href', /examples[/]workbench[.]html[?]theme=forest-dark$/);
  await page.getByRole('button', { name: '官网', exact: true }).click();
  await expect(view.locator('.qw-stage')).toBeVisible();
  await view.getByRole('link', { name: '设计套件', exact: true }).click();
  await expect(page).toHaveURL(/[/]catalog[.]html$/);
  await expect(page.locator('[data-dk-crumb]')).toHaveText('概览');
});

test('file catalog keeps drafts in both directions across themes and previews', async ({ page }) => {
  await page.goto(pathToFileURL('catalog.html').href + '?theme=forest-light#surfaces');
  const frame = page.frameLocator('[data-surface-frame]');
  const draft = frame.locator('textarea');
  await draft.fill('桌面草稿');
  await page.locator('.dk-header [data-q-theme-toggle]').click();
  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'forest-dark');
  await expect(draft).toHaveValue('桌面草稿');
  await page.locator('[data-surface="examples/workbench.html"]').click();
  await expect(frame.locator('.qwb-app')).toBeVisible();
  await draft.fill('新笔记');
  await frame.locator('[data-wb-theme]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forest-light');
  await page.locator('[data-surface="index.html"]').click();
  await expect(draft).toHaveValue('桌面草稿');
  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'forest-light');
  await page.locator('[data-surface="examples/workbench.html"]').click();
  await expect(draft).toHaveValue('新笔记');
  await expect(page.locator('.dk-live iframe:visible')).toHaveCount(1);
});
