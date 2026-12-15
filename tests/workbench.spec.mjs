import { test, expect } from '@playwright/test';

test('workbench paints the recent-activity grid and keeps the composer in view', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('[data-q-activity] .q-activity__cell')).toHaveCount(371);
  await expect(page.locator('[data-q-demo-conversation]')).toBeHidden();
  const composer = await page.locator('[data-q-composer]').boundingBox();
  const window = await page.locator('.q-app-window').boundingBox();
  expect(composer).not.toBeNull();
  expect(window).not.toBeNull();
  expect(composer.y + composer.height).toBeLessThanOrEqual(window.y + window.height);
});

test('keyboard search filters design destinations and exits cleanly', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  const dialog = page.locator('#command-palette');
  await expect(dialog).toBeVisible();
  const input = dialog.locator('[data-q-search-input]');
  await input.fill('开关');
  await expect(dialog.locator('[data-q-search-item]:visible')).toHaveCount(1);
  await expect(dialog.locator('[data-q-search-item]:visible')).toContainText('开关 Switch');
  await input.fill('no matching item');
  await expect(dialog.locator('[data-q-search-empty]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('prompt suggestions populate a local-only conversation', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-q-prompt]').first().click();
  const input = page.locator('[data-q-composer-input]');
  await expect(input).not.toHaveValue('');
  await input.press('Enter');
  const conversation = page.locator('[data-q-demo-conversation]');
  await expect(conversation).toBeVisible();
  await expect(conversation.locator('.q-demo-bubble')).toHaveCount(1);
  await expect(page.locator('.q-feedback')).toContainText('没有发送到网络');
  await page.locator('[data-q-new-task]').click();
  await expect(conversation).toBeHidden();
  await expect(input).toHaveValue('');
});

test('theme toggle updates the workbench label and design tokens', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forest-light');
  await page.locator('.q-titlebar [data-q-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forest-dark');
  await expect(page.locator('[data-q-theme-label]')).toContainText('森林暗色');
});

test('new tasks keep recoverable drafts and transcripts, including workspace and attachment labels', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('textarea');
  const next = page.locator('[data-q-new-task]');
  const rows = page.locator('[data-session]');
  await page.locator('[data-q-prompt]').first().click();
  await expect(page.locator('.qwb-workspace [data-choice]')).toHaveText('qoder-web');
  await input.fill('修订 <intro>');
  await page.locator('input[type=file]').setInputFiles({ name: '设计稿.txt', mimeType: 'text/plain', buffer: Buffer.from('demo') });
  await next.click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('草稿');
  await expect(page.locator('.qwb-files')).toBeHidden();
  await page.locator('[data-device="1"]').click();
  await page.locator('[data-project="docs"]').click();
  await input.fill('另一份记录');
  await input.press('Enter');
  await rows.last().click();
  await expect(input).toHaveValue('修订 <intro>');
  await expect(page.locator('.qwb-workspace [data-choice]')).toHaveText('qoder-web');
  await expect(page.locator('.qwb-files')).toContainText('设计稿.txt');
  await input.press('Enter');
  await next.click();
  await rows.last().click();
  await expect(page.locator('.q-demo-bubble')).toHaveText('修订 <intro>附件 · 设计稿.txt');
  await rows.first().click();
  await expect(page.locator('.q-demo-bubble')).toHaveText('另一份记录');
  await expect(page.locator('.qwb-workspace [data-choice]')).toHaveText('docs');
  await page.reload();
  await expect(rows).toHaveCount(0);
});
