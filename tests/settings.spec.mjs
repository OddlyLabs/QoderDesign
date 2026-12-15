import { test, expect } from '@playwright/test';

test('settings distinguish a tab draft from applied values, including a long name on mobile', async ({ page }) => {
  await page.goto('/examples/starter.html');
  const name = page.locator('#workspace-name');
  const save = page.getByRole('button', { name: '保存设置' });
  await name.fill('   ');
  await save.click();
  expect(await name.evaluate(el => el.validity.valid)).toBe(false);
  const longName = '科研工作区'.repeat(15);
  await name.fill(longName);
  await page.getByText('宽', { exact: true }).click();
  await page.locator('[data-preference="compact"]').click();
  await page.locator('#interface-scale').press('End');
  await page.reload();
  await expect(name).toHaveValue(longName);
  await expect(page.locator('.starter-eyebrow')).toHaveText('Atlas Workspace');
  await expect(page.locator('[data-starter-status]')).toContainText('已恢复');
  await save.click();
  await expect(page.locator('.starter-eyebrow')).toHaveText(longName);
  await expect(page.locator('.starter-content')).toHaveCSS('zoom', '1.2');
  await expect(page.locator('.starter-content')).toHaveCSS('max-width', '1032px');
  await expect(page.locator('.starter-sidebar nav a').first()).toHaveCSS('height', '38px');
  await expect(page.locator('.q-toast')).toHaveCount(0);
  await page.locator('[data-preference="autosave"]').click();
  await name.fill('不保留的草稿');
  await page.reload();
  await expect(name).toHaveValue(longName);
  await expect(page.locator('.starter-workspace strong')).toHaveText(longName);
  await page.setViewportSize({ width: 320, height: 640 });
  await save.click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('storage disabled still lets the user apply settings and write notes', async ({ page }) => {
  await page.addInitScript(() => {
    for (const key of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, key, { get() { throw new Error('storage disabled'); } });
    }
  });
  await page.goto('/examples/starter.html');
  await page.locator('#workspace-name').fill('无存储');
  await page.getByRole('button', { name: '保存设置' }).click();
  await expect(page.locator('.starter-workspace strong')).toHaveText('无存储');
  await expect(page.locator('[data-starter-status]')).toContainText('仅在当前页面');
  await page.goto('/examples/workbench.html');
  await page.locator('textarea').fill('临时笔记');
  await page.locator('textarea').press('Enter');
  await expect(page.locator('.qwb-thread p')).toHaveText('临时笔记');
  await expect(page.locator('.qwb-status')).toContainText('仅在当前页面');
});
