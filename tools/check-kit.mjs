import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root, sha256 } from './qoder-source.mjs';
import { themeNames, version } from '../assets/js/kit.mjs';

const read = (path) => readFile(resolve(root, path), 'utf8');
const json = async (path) => JSON.parse(await read(path));
const pkg = await json('package.json');
const tokens = await json('tokens.json');
const desktop = await json(tokens.meta.evidence);
const web = await json('web-tokens.json');
const site = await json('source-evidence/web.json');
assert.equal(version, pkg.version);
assert.equal(pkg.private, true);
assert.equal(tokens.meta.build, desktop.build.buildNumber);
assert.equal(tokens.meta.version, desktop.build.productVersion);
assert.equal(web.release, site.release);
assert.equal(web.source, site.url);

const exportedFiles = Object.values(pkg.exports).filter(path => !path.includes('*'));
for (const path of [...exportedFiles, 'index.html', 'web.html', 'catalog.html']) {
  assert.ok((await stat(resolve(root, path))).isFile(), path);
}
for (const path of pkg.files) if (!/[*{}]/.test(path)) await stat(resolve(root, path));
for (const [entry, imports] of Object.entries({
  kit: ['tokens', 'linux', 'components', 'patterns'], workbench: ['kit', 'workbench-shell'], web: ['web-tokens']
})) {
  const css = await read(`assets/css/${entry}.css`);
  for (const name of imports) assert.ok(css.includes(`./${name}.css`), `${entry} must import ${name}.css`);
}

// Compare the checked-in CSS and JSON offline. The source scanners additionally verify upstream values.
function verifyBlock(css, selector, values, prefix = 'q') {
  const block = css.split(`${selector} {`)[1]?.split('}')[0];
  assert.ok(block, `Missing ${selector}`);
  for (const [key, value] of Object.entries(values)) {
    const declaration = `--${prefix}-${key}: ${value};`;
    assert.ok(block.includes(declaration), `${selector} missing ${declaration}`);
  }
}
const css = await read('assets/css/tokens.css');
const roles = Object.keys(desktop.roles).sort();
const ids = Object.keys(tokens.themes);
assert.deepEqual([...ids, ...Object.keys(tokens.meta.aliases)].sort(), [...themeNames].sort());
assert.equal(ids.length, 9);
assert.equal(roles.length, 116);
for (const [id, { tokens: values }] of Object.entries(tokens.themes)) {
  assert.deepEqual(Object.keys(values).sort(), roles, id);
  const lastId = Object.keys(tokens.meta.aliases).find(alias => tokens.meta.aliases[alias] === id) || id;
  verifyBlock(css, `[data-q-theme="${lastId}"]`, values);
}
const linux = await json('linux-tokens.json');
const linuxEvidence = await json(linux.meta.evidence);
const linuxArchive = await json('source-evidence/linux-package.json');
assert.equal(linuxArchive.version.split(':').at(-1), linux.meta.version);
assert.equal(linux.meta.version, linuxEvidence.build.productVersion);
assert.equal(linuxEvidence.build.platform, 'linux');
assert.deepEqual(Object.keys(linux.overrides), ids);
assert.deepEqual(linuxEvidence.fonts, desktop.fonts);
for (const key of linuxEvidence.sharedWithWindows) {
  assert.equal(linuxEvidence.files[key].sha256, desktop.files[key].sha256, key);
}
const linuxCss = await read('assets/css/linux.css');
verifyBlock(linuxCss, ':root[data-platform="linux"]', { 'content-radius': `${linux.layout.contentRadius}px` });
for (const [id, values] of Object.entries(linux.overrides)) {
  const all = { ...tokens.themes[id].tokens, ...values };
  assert.deepEqual(Object.keys(all).sort(), Object.keys(linuxEvidence.roles).sort(), id);
  const selector = linuxCss.split('\n').find(line => line.startsWith(`:root[data-platform="linux"]:is([data-theme="${id}"]`));
  assert.ok(selector, id);
  verifyBlock(linuxCss, selector.slice(0, -2), values);
}
const portable = await json('portable.json');
assert.equal(portable.version, version);
assert.equal(portable.sourceVersion, tokens.meta.version);
assert.deepEqual(Object.keys(portable.themes), ids);
assert.equal(portable.metrics.linuxContentRadius, linux.layout.contentRadius);
assert.equal(portable.metrics.contentRadius, tokens.layout.contentRadius);
for (const {colors, shadows, linux: platform} of Object.values(portable.themes)) {
  assert.equal(Object.keys(colors).length, 112);
  assert.equal(Object.keys(shadows).length, 6);
  for (const color of [...Object.values(colors), ...Object.values(platform.colors)]) assert.match(color, /^#[a-f0-9]{8}$/i);
}
const webCss = await read('assets/css/web-tokens.css');
const dark = ':root:is([data-theme="dark"], [data-theme$="-dark"])';
verifyBlock(webCss, ':root', { ...web.layout, ...web.themes.light }, 'qw');
verifyBlock(webCss, dark, web.themes.dark, 'qw');
verifyBlock(webCss, '.qw-product', web.product.light);
verifyBlock(webCss, `${dark} .qw-product`, web.product.dark);

const files = new Map([[site.font.file, site.font]]);
for (const [name, info] of Object.entries(desktop.fonts)) files.set(`assets/fonts/${name}`, info);
for (const [name, info] of Object.entries(site.assets)) files.set(`assets/web-demo/${name}`, info);
for (const [path, info] of files) {
  const bytes = await readFile(resolve(root, path));
  assert.equal(sha256(bytes), info.sha256, path);
}
const activity = await read('assets/web-demo/activity.js');
const sample = JSON.parse(activity.split('window.QWebActivity = ')[1].trim().slice(0, -1));
for (const key of ['dates', 'counts', 'levels']) assert.equal(sample[key].length, 53 * 7, key);
assert.match(sample.levels, /^[0-5]+$/);
const audit = await json('source-evidence/site-index.json');
const measures = await json('source-evidence/site-styles.json');
const byUrl = new Map(audit.entries.map(e => [e.url, e]));
assert.equal(byUrl.size, audit.entries.length);
for (const [host, counts] of Object.entries(audit.totals)) {
  const entries = audit.entries.filter(e => new URL(e.url).host === host);
  assert.equal(entries.filter(e => e.inMap).length, counts.mapped, host);
  assert.equal(entries.filter(e => e.inMap && e.sha256).length, counts.mappedRead, host);
  assert.equal(entries.filter(e => e.sha256).length, counts.read, host);
  assert.equal(entries.length, counts.read + counts.missing + counts.excluded, host);
}
const measuredGroups = new Set();
for (const {url, sizes} of measures) {
  const record = byUrl.get(url);
  assert.ok(record?.sha256, url);
  measuredGroups.add(record.group);
  assert.ok(Object.keys(sizes[1440]).length > 0, url);
  assert.deepEqual(Object.keys(sizes[390]), Object.keys(sizes[1440]), url);
}
for (const group of audit.groups) {
  assert.equal(group.measured, measuredGroups.has(group.id));
  assert.equal(audit.entries.filter(e => e.group === group.id).length, group.count);
  for (const index of group.sheets) assert.ok(audit.styles[index]?.sha256);
}
console.log(`Verified ${Object.keys(linuxEvidence.roles).length} Linux fields, ${measures.length} site samples in ${measuredGroups.size}/${audit.groups.length} CSS groups.`);
console.log(`Verified ${exportedFiles.length} package entry points, ${ids.length} themes × ${roles.length} roles, qoder-web ${web.release}, ${files.size} asset hashes and ${sample.dates.length} activity cells.`);
