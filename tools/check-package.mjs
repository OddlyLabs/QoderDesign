// Run from npm so the check uses the same package manager as the consumer.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { root } from './qoder-source.mjs';

const consumer = await mkdtemp(join(tmpdir(), 'qdk-consumer-'));
const npm = (cwd, ...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
  cwd, encoding: 'utf8', env: { ...process.env, npm_config_offline: 'true', npm_config_ignore_scripts: 'true' }
});
let browser;
try {
  const [pkg] = JSON.parse(npm(root, 'pack', '--json', '--pack-destination', consumer));
  assert.ok(!pkg.files.some(({ path }) => /^(assets\/(brand|web-demo)\/|assets\/(js|css)\/(preview|showcase)|node_modules\/)/.test(path)), 'Preview assets in package');
  const manifest = join(consumer, 'package.json');
  await writeFile(manifest, JSON.stringify({ private: true, type: 'module' }));
  npm(consumer, 'install', '--no-audit', '--no-fund', './' + pkg.filename);
  const resolve = createRequire(manifest).resolve;
  const metadata = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const imports = {};
  for (const key of Object.keys(metadata.exports)) {
    if (key.includes('*')) continue;
    const name = key.replace(/^\./, pkg.name);
    const path = relative(consumer, resolve(name)).split(sep).join('/');
    assert.ok(path.startsWith(`node_modules/${pkg.name}/`), name);
    imports[name] = '/' + path;
  }
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <link rel="stylesheet" href="${imports['qoder-design-kit/workbench.css']}">
    <script type="importmap">${JSON.stringify({ imports })}</script>
    <main style="height:90vh"></main>
    <script type="module">
      import 'qoder-design-kit/icons';
      import 'qoder-design-kit/ui';
      import { version, QTheme } from 'qoder-design-kit';
      import { bindTable } from 'qoder-design-kit/patterns';
      if (typeof bindTable !== 'function') throw new Error('Missing table module');
      import { createWorkbench } from 'qoder-design-kit/workbench';
      if (version !== '${pkg.version}') throw new Error('Wrong module version');
      QTheme.set('mint-light', { animate: false });
      createWorkbench(document.querySelector('main'), { title: '研究笔记', sections: ['随手记', '摘录'] });
    </script></html>`;
  browser = await chromium.launch({ channel: 'chromium' });
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.url()));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://consumer.test') return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
    if (!url.pathname.startsWith('/node_modules/')) return route.abort();
    return route.fulfill({ path: join(consumer, url.pathname) });
  });
  await page.goto('http://consumer.test/');
  assert.deepEqual(errors, []);
  const input = page.locator('textarea');
  await input.fill('第一条笔记');
  await input.press('Enter');
  assert.equal(await page.locator('.qwb-thread p').innerText(), '第一条笔记');
  assert.equal(await page.locator('.qwb').evaluate(root => getComputedStyle(root).display), 'grid');
  await page.locator('[data-wb-theme]').click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'mint-dark');
  await page.evaluate(() => document.fonts.ready);
  assert.deepEqual(errors, []);
  // All resources, incl. CSS imports and images, have to exist in the installed package.
  await page.goto(`http://consumer.test/node_modules/${pkg.name}/examples/library.html`);
  assert.equal(await page.locator('.q-grid').evaluate(root => getComputedStyle(root).display), 'grid');
  await page.locator('#add').click();
  await page.locator('[name=title]').fill('本地示例项目');
  await page.locator('#details [type=submit]').click();
  await page.reload();
  await page.locator('[data-q-filter]').fill('示例项目');
  assert.deepEqual(await page.locator('tbody tr:visible .item-title').allTextContents(), ['本地示例项目']);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#export').click()]);
  const rows = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.ok(rows.some(row => row.title === '本地示例项目'));
  assert.deepEqual(errors, []);
  console.log(`Verified ${pkg.filename} in an offline consumer · ${pkg.files.length} files, ${Object.keys(imports).length} imports, workbench, themes, project creation, persistence, search and JSON export.`);
} finally {
  await browser?.close();
  await rm(consumer, { recursive: true, force: true });
}
