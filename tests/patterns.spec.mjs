import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const data = require('../portable.json');

async function downloadJSON(page, button) {
  const waiting = page.waitForEvent('download');
  await button.click();
  const file = await waiting;
  return [file.suggestedFilename(), JSON.parse(await readFile(await file.path(), 'utf8'))];
}

test('catalog table sorts numbers, paginates, keeps selections, and cleans up bindings', async ({ page }) => {
  await page.goto('/catalog.html#component-table');
  const grid = page.locator('#component-table [data-q-table]');
  const visible = grid.locator('tbody tr:visible');
  await expect(visible).toHaveCount(3);
  await grid.locator('[data-q-sort="number"]').click();
  await expect(visible.locator('td:last-child')).toHaveText(['6', '8', '12']);
  await grid.locator('[data-q-all]').check();
  await grid.locator('[data-q-next]').click();
  await expect(visible.locator('td:last-child')).toHaveText(['15', '24', '125']);
  await expect(grid.locator('[data-q-all]')).not.toBeChecked();
  await visible.first().locator('input').check();
  await expect(grid.locator('[data-q-all]')).toHaveJSProperty('indeterminate', true);
  expect(await grid.evaluate((el) => QPatterns.bindTable(el).selected.length)).toBe(4);
  await grid.locator('[data-q-filter]').fill('桌面应用');
  await expect(visible).toHaveCount(2);
  await grid.locator('[data-q-filter]').fill('不存在');
  await expect(grid.locator('[data-q-empty]')).toBeVisible();
  await expect(grid.locator('[data-q-all]')).toBeDisabled();
  await grid.locator('[data-q-filter]').clear();
  const value = await grid.evaluate((el) => {
    const api = QPatterns.bindTable(el);
    api.filter((r) => +r.cells[3].textContent > 100);
    const filtered = api.visible.length;
    api.destroy();
    const restored = el.querySelectorAll('tbody tr:not([hidden])').length;
    let calls = 0;
    el.addEventListener('q:table', () => calls++);
    QPatterns.enhance(el);
    QPatterns.enhance(el);
    el.querySelector('[data-q-next]').click();
    return [filtered, restored, calls, QPatterns.bindTable(el).selected.length];
  });
  expect(value).toEqual([1, 6, 2, 4]);
});

test('resize handle works with keyboard, RTL, drag and changing constraints', async ({ page }) => {
  await page.goto('/examples/library.html');
  const split = page.locator('[role=separator]');
  await split.press('ArrowRight');
  await expect(split).toHaveAttribute('aria-valuenow', '242');
  await split.press('Shift+ArrowLeft');
  await expect(split).toHaveAttribute('aria-valuenow', '202');
  await split.press('Home');
  await expect(split).toHaveAttribute('aria-valuenow', '194');
  await split.press('End');
  await expect(split).toHaveAttribute('aria-valuenow', '340');
  await split.press('Enter');
  const box = await split.boundingBox();
  await page.mouse.move(box.x + 4, box.y + 185);
  await page.mouse.down();
  await page.mouse.move(box.x + 54, box.y + 185);
  await page.mouse.up();
  await expect(split).toHaveAttribute('aria-valuenow', '284');
  await page.setViewportSize({ width: 800, height: 720 });
  await expect
    .poll(() => page.locator('.desk').evaluate((el) => el.getBoundingClientRect().width))
    .toBeGreaterThanOrEqual(580);
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(split).toHaveAttribute('aria-valuenow', '284');
  await page.locator('[data-q-split]').evaluate((el) => (el.dir = 'rtl'));
  await split.press('ArrowRight');
  await expect(split).toHaveAttribute('aria-valuenow', '276');
});

test('offline palette mirrors generated themes and exports Linux and Windows values', async ({ page }) => {
  await page.goto(pathToFileURL('catalog.html').href + '?theme=forest-light#portable');
  await expect(page.locator('#palette-role option')).toHaveCount(112);
  await page.selectOption('#palette-role', 'shell');
  await expect(page.locator('#copy-hex')).toHaveText('#ffffff80');
  await expect(page.locator('#rust-color')).toContainText('Platform::Linux, "shell"');
  const [name, theme] = await downloadJSON(page, page.locator('#save-theme'));
  expect(name).toBe('forest-light-linux.json');
  expect(theme.metrics.contentRadius).toBe(8);
  expect(theme.colors.shell).toBe('#ffffff80');
  expect(theme.colors['window-top']).toBe('#00000000');
  await page.selectOption('#palette-platform', 'windows');
  await expect(page.locator('#copy-hex')).toHaveText('#f6f6f6ff');
  await page.evaluate(() => QTheme.set('dark', { animate: false }));
  const [other, win] = await downloadJSON(page, page.locator('#save-theme'));
  expect(other).toBe('forest-dark-windows.json');
  expect(win.metrics.contentRadius).toBe(12);
  expect(win.colors).toEqual(data.themes['forest-dark'].colors);
  expect(win.web).toEqual(data.web.dark);
  expect(await page.evaluate(() => QDesignData)).toEqual(data);
});

test('copy block handles success, denied clipboard and native disclosure', async ({ page }) => {
  await page.goto('/catalog.html#component-snippet');
  const block = page.locator('#component-snippet [data-q-snippet]');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (t) => {
          window.copied = t;
        },
      },
    });
  });
  await block.locator('button').click();
  await expect(block).toHaveAttribute('data-copy-state', 'done');
  expect(await page.evaluate(() => window.copied)).toBe('cargo run --offline --example preview');
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error('Not allowed');
    };
    document.execCommand = () => false;
  });
  await block.locator('button').click();
  await expect(block).toHaveAttribute('data-copy-state', 'failed');
  expect(await page.evaluate(() => getSelection().toString())).toBe('cargo run --offline --example preview');
  await page.locator('#component-disclosure summary').press('Enter');
  await expect(page.locator('#component-disclosure details p')).toBeVisible();
});

test('preview switches platform without losing a draft, including file URLs', async ({ page }) => {
  for (const url of ['/', pathToFileURL('index.html').href]) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await expect(page.locator('.qwb-panel')).toHaveCSS('border-top-left-radius', '8px');
    await page.locator('textarea').fill('未提交');
    await page.locator('[data-platform-switch]').click();
    await expect(page.locator('.qwb-panel')).toHaveCSS('border-top-left-radius', '12px');
    await expect(page.locator('textarea')).toHaveValue('未提交');
    await page.locator('[data-platform-switch]').click();
    await expect(page.locator('html')).toHaveAttribute('data-platform', 'linux');
    expect(errors).toEqual([]);
  }
});

for (const protocol of ['file', 'http']) {
  test(`library ${protocol} creates, edits, archives, restores and exports projects locally`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('requestfailed', (r) => errors.push(r.url()));
    await page.goto(protocol === 'file' ? pathToFileURL('examples/library.html').href : '/examples/library.html');
    await page.locator('#add').click();
    const title = page.locator('[name=title]');
    await expect(title).toBeFocused();
    await title.fill('   ');
    await page.locator('#details [type=submit]').click();
    await expect(page.locator('#editor')).toBeVisible();
    await title.fill('日程 <App>');
    await page.selectOption('[name=kind]', 'tool');
    await page.locator('[name=memo]').fill('导出日历');
    await page.locator('[name=star]').check();
    await page.locator('#details [type=submit]').click();
    await expect(page.locator('.pin-card').first()).toContainText('日程 <App>');
    await page.reload();
    await page.keyboard.press('/');
    const query = page.locator('[data-q-filter]');
    await expect(query).toBeFocused();
    await query.fill('导出日历');
    await expect(page.locator('tbody tr:visible')).toHaveCount(1);
    await page.locator('.item-title:visible').click();
    await expect(title).toHaveValue('日程 <App>');
    await title.fill('日程');
    await page.locator('#details [type=submit]').click();
    await page.locator('.pin-card').first().click();
    await page.locator('#archive').click();
    await expect(page.locator('[data-page=archive]')).toHaveAttribute('aria-current', 'page');
    const [name, items] = await downloadJSON(page, page.locator('#export'));
    expect(name).toBe('songjian-projects.json');
    expect(items.find((i) => i.title === '日程')).toMatchObject({
      archive: true,
      star: true,
      memo: '导出日历',
      kind: 'tool',
    });
    await page.locator('.item-title').filter({ hasText: '日程' }).click();
    await page.locator('#archive').click();
    await expect(page.locator('[data-page=all]')).toHaveAttribute('aria-current', 'page');
    await page.locator('[data-page=star]').click();
    await page.getByRole('button', { name: '收藏 日程', exact: true }).click();
    await expect(page.locator('tbody')).not.toContainText('日程');
    await page.locator('#appearance').click();
    await expect(page.locator('#palettes button')).toHaveCount(9);
    await page.locator('#palettes').getByText('薄荷暗色').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'mint-dark');
    expect(errors).toEqual([]);
  });
}

test('library keeps edits exportable on a narrow screen when storage is denied', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 676 });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('Unavailable');
      },
    });
  });
  await page.goto('/examples/library.html');
  await expect(page.locator('#storage-failure')).toBeVisible();
  await page.selectOption('#mobile', 'tool');
  await page.locator('#add').click();
  await expect(page.locator('[name=kind]')).toHaveValue('tool');
  await page.locator('[name=title]').fill('离线工具');
  await page.locator('#details [type=submit]').click();
  const [, items] = await downloadJSON(page, page.locator('#save-file'));
  expect(items[0].title).toBe('离线工具');
  await page.selectOption('#filter', '计划中');
  await expect(page.locator('tbody tr:visible')).toHaveCount(0);
  await page.locator('#clear').click();
  await expect(page.locator('[data-q-count]')).toHaveText('1–7 / 11');
  for (const width of [320, 390, 631, 768, 791, 835, 1024, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            [document.documentElement, ...document.querySelectorAll('.desk,.q-grid__viewport')].every(
              (el) => el.scrollWidth <= el.clientWidth + 1
            )
          ),
        { message: `overflow at ${width}px` }
      )
      .toBeTruthy();
  }
});
