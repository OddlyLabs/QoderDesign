import { test, expect } from '@playwright/test';
import { cp, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

test('README workbench runs from a local HTML file with just the assets folder', async ({ page }, info) => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const html = readme.match(/```html\r?\n([\s\S]*?)```/)?.[1];
  expect(html).toBeTruthy();
  const file = info.outputPath('notes.html');
  await cp(new URL('../assets/', import.meta.url), info.outputPath('assets'), { recursive: true });
  await writeFile(file, html);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.url()));
  await page.goto(pathToFileURL(file).href);
  await expect(page.locator('#app .qwb')).toHaveCSS('display', 'grid');
  const input = page.locator('textarea');
  await input.fill('第一行');
  await input.press('Shift+Enter');
  await input.pressSequentially('notes');
  await input.press('Enter');
  await expect(page.locator('.qwb-thread p')).toHaveText('第一行\nnotes');
  await page.reload();
  await expect(page.locator('textarea')).toBeVisible();
  await expect(page.locator('.qwb-thread p')).toHaveCount(0);
  expect(errors).toEqual([]);
});

async function mount(page) {
  await page.goto('/examples/workbench.html');
  await page.evaluate(async () => {
    const { createWorkbench } = await import('/assets/js/workbench.mjs');
    window.createWorkbench = createWorkbench;
    window.host = document.querySelector('main');
    window.view = createWorkbench(host, {
      title: '项目记录', heading: '<观察>', sections: ['方案', '访谈'],
      onSubmit(text) {
        window.submitted = text;
        return new Promise((resolve, reject) => { window.finish = resolve; window.fail = reject; });
      }
    });
  });
}

test('a mounted workspace retains drafts on failure and never overwrites newer input', async ({ page }) => {
  await mount(page);
  const input = page.locator('textarea');
  await expect(page.locator('.qwb')).toHaveCount(1);
  await expect(page.locator('.qwb-greeting h1')).toHaveText('<观察>');
  await input.fill('待保存');
  await input.press('Enter');
  await expect(page.locator('.qwb-send')).toBeDisabled();
  await page.evaluate(() => window.fail(new Error('offline')));
  await expect(input).toHaveValue('待保存');
  await expect(page.locator('.qwb-status')).toContainText('草稿已保留');
  await input.press('Enter');
  await input.fill('下一条记录');
  await page.evaluate(() => window.finish());
  await expect(input).toHaveValue('下一条记录');
  await expect(page.locator('.qwb-send')).toBeEnabled();
  await input.press('Enter');
  await page.evaluate(() => window.finish(false));
  await expect(input).toHaveValue('下一条记录');
  await input.press('Enter');
  await page.evaluate(() => window.finish(true));
  await expect(input).toHaveValue('');
  await page.evaluate(() => { view.destroy(); view.destroy(); });
  await expect(page.locator('main .qwb')).toHaveCount(0);
});

test('the minimal workspace keeps sections separate and all entries reachable on phones', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => {
    window.view = createWorkbench(host, { title: '观察', sections: ['方案', '访谈'] });
    host.removeAttribute('id');
    host.style.height = 'auto';
  });
  await expect(page.locator('.qwb-panel')).toBeVisible();
  const input = page.locator('textarea');
  await input.fill('第一条');
  await input.press('Enter');
  await page.getByRole('button', { name: '访谈' }).click();
  await expect(page.locator('.qwb-thread')).toBeHidden();
  await page.setViewportSize({ width: 375, height: 760 });
  await page.locator('[data-q-sidebar-toggle]').click();
  await page.getByRole('button', { name: '全部', exact: true }).click();
  await expect(page.locator('.qwb-thread p')).toHaveText('第一条');
  await expect(page.locator('.qwb-sidebar')).toBeHidden();
  await page.locator('[data-wb-theme]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forest-dark');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('classic and ESM workbenches have distinct sidebar IDs and independent lifecycles', async ({ page }) => {
  await page.goto('/examples/workbench.html');
  await page.evaluate(async () => {
    const { createWorkbench } = await import('/assets/js/workbench.mjs');
    const host = document.createElement('div');
    document.body.append(host);
    window.second = createWorkbench(host, { title: '另一工作台' });
  });
  const controls = await page.locator('[data-q-sidebar-toggle]').evaluateAll(buttons =>
    buttons.map(button => button.getAttribute('aria-controls')));
  expect(new Set(controls).size).toBe(2);
  await page.locator('#notes textarea').fill('笔记草稿');
  await page.evaluate(() => { second.composer.setValue('另一条草稿'); second.destroy(); });
  await expect(page.locator('textarea')).toHaveValue('笔记草稿');
  await page.locator('textarea').press('Enter');
  await expect(page.locator('.qwb-thread p')).toHaveText('笔记草稿');
});
