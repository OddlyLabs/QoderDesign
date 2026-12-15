import { test, expect } from '@playwright/test';

test('web preview renders the synced Qoder activity sample', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/web.html');
  await expect(page.locator('.qw-activity-cell')).toHaveCount(371);
  await expect(page.locator('.qw-product')).toBeVisible();
  await expect(page.locator('.qw-stage')).toHaveCSS('background-color', 'rgb(128, 199, 118)');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('web preview theme and local composer remain interactive', async ({ page }) => {
  await page.goto('/web.html');
  await page.locator('[data-qw-theme]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const input = page.locator('[data-qw-composer] textarea');
  const send = page.locator('[data-qw-composer] [data-q-composer-send]');
  await input.fill('设计一个安静的工作台');
  await expect(send).toBeEnabled();
  await input.press('Enter');
  await expect(input).toHaveValue('');
  await expect(send).toBeDisabled();
  await expect(page.locator('.qw-activity-cell')).toHaveCount(371);
});

test('web preview stays within the narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/web.html');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.locator('.qw-nav')).toBeVisible();
  await expect(page.locator('.qw-product')).toBeVisible();
});
