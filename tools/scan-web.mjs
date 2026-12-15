// Read only the public SSR document, its linked CSS and named presentation assets.
// No page scripts, cookies, browser profiles, authenticated requests or service APIs.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { root, sha256 } from './qoder-source.mjs';

const origin = 'https://qoder.com/zh';
const checking = process.argv.includes('--check');
async function get(url, type) {
  const target = new URL(url);
  assert.equal(target.protocol, 'https:');
  assert.ok(['qoder.com', 'g.alicdn.com', 'img.alicdn.com'].includes(target.host), 'Unexpected origin ' + target.host);
  const response = await fetch(target, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  assert.ok(response.ok && response.headers.get('content-type')?.includes(type), 'Recheck ' + url);
  return Buffer.from(await response.arrayBuffer());
}
const html = (await get(origin, 'text/html')).toString().replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const urls = [...new Set([...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+\.css)"/g)].map(m => m[1]))];
assert.ok(urls.length);
const release = urls[0].match(/\/qoder-web\/([\d.]+)\//)?.[1];
assert.ok(release && urls.every(url => url.includes('/qoder-web/' + release + '/')));
const sheets = await Promise.all(urls.map(async url => {
  const bytes = await get(url, 'text/css');
  return { url, sha256: sha256(bytes), css: bytes.toString() };
}));
// Resolve CSS Modules by the tokens actually present in the SSR DOM, including streamed templates.
const classes = new Set([...html.matchAll(/\bclass="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)));
const sources = {};
function selector(moduleName) {
  const hits = [...classes].filter(name => name.startsWith(moduleName + '__'));
  assert.equal(hits.length, 1, 'Check active class ' + moduleName);
  return '.' + hits[0];
}
const rules = sheets.flatMap(({ css, url }) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({
  selectors: m[1].split(',').map(s => s.trim()), declarations: m[2], url
})));
function readRule(key, sel, property) {
  const rule = rules.find(r => r.selectors.includes(sel) && r.declarations.split(';').some(p => p.startsWith(property + ':')));
  assert.ok(rule, 'Check rule ' + sel + ' / ' + property);
  sources[key] = { selector: sel, property, sheet: urls.indexOf(rule.url) };
  return rule.declarations.split(';').find(p => p.startsWith(property + ':')).slice(property.length + 1);
}
const colors = 'primary primary-btn primary-btn-hover primary-border text text-base text-secondary text-tertiary text-on-primary border-secondary border-tertiary border-quaternary bg-layout bg-base bg-elevated fill-secondary fill-tertiary forest forest-bg'.split(' ');
const themes = {};
for (const [mode, scope] of [['light', '[data-theme=light]'], ['dark', ':root']]) {
  themes[mode] = Object.fromEntries(colors.map(key => {
    const value = readRule(mode + '.' + key, scope, '--ant-color-' + key);
    assert.match(value, /^#[a-f\d]{3,8}$/i);
    return [key, value.toLowerCase()];
  }));
}
const demo = 'NewQoderLiveDemo_';
// The nested product demo overrides the marketing palette in both modes.
const viewport = selector(demo + 'new-qoder-demo-viewport');
const product = {};
const roles = 'bg-base bg-container bg-elevated bg-spotlight bg-highlight text text-secondary text-tertiary text-quaternary text-on-primary border-secondary border-tertiary border-quaternary primary primary-hover primary-border fill-secondary fill-tertiary fill-quaternary success success-bg success-border success-border-hover success-hover'.split(' ');
for (const mode of ['light', 'dark']) {
  const scope = mode === 'light' ? viewport : '[data-theme=dark] ' + viewport;
  const fields = Object.fromEntries(roles.map(role => [role, '--color-' + role]));
  Object.assign(fields, { shell: '--nq-window-tint', content: '--loop-chrome-content-bg',
    'chrome-shell': '--loop-chrome-shell-bg', 'highlight-lg': '--color-highlight-lg',
    'highlight-md': '--color-highlight-md', 'highlight-xs': '--color-highlight-xs',
    'sidebar-active': '--loop-sidebar-active-bg', 'sidebar-hover': '--loop-sidebar-hover-bg',
    'device-active': '--loop-sidebar-switcher-active-bg' });
  product[mode] = Object.fromEntries(Object.entries(fields).map(([role, property]) => {
    let value = readRule('product.' + mode + '.' + role, scope, property);
    if (value === 'var(--ant-color-bg-elevated)') value = readRule('product.' + mode + '.bg-elevated', scope, '--color-bg-elevated');
    assert.match(value, /^(?:#[a-f0-9]{3,8}|rgba\([\d.,]+\)|color-mix\(in srgb,#[a-f0-9]+ [\d.]+%,white\))$/i);
    return [role, value];
  }));
}
const dimensions = {
  'chrome-blur': [demo + 'new-qoder-demo-viewport', '--loop-chrome-blur'],
  'nav-padding': ['FullHeader_fullHeader', 'padding'], 'logo-height': ['Logo_logoImage', 'height'],
  'hero-gap': ['HeroSection_heroHeader', 'column-gap'], 'metric-height': ['HeroMetricCarousel_metricSlotLoading', 'min-height'],
  'metric-bottom': ['HeroSection_heroMetric', 'margin-bottom'],
  'dock-button': ['new-qoder-dock_surface', '--dock-button-size'], 'dock-spacing': ['new-qoder-dock_surface', '--dock-spacing'],
  'activity-padding': [demo + 'nq-activity-card', 'padding'], 'activity-radius': [demo + 'nq-activity-cell', 'border-radius'],
  'nav-height': ['FullHeader_fullHeader', 'height'], 'nav-gap': ['HeaderNav_headerNav', 'gap'],
  'hero-width': ['HeroSection_container', 'max-width'], 'hero-padding': ['HeroSection_container', 'padding'],
  'hero-size': ['HeroSection_heroTitle', 'font-size'], 'hero-leading': ['HeroSection_heroTitle', 'line-height'],
  'hero-weight': ['HeroSection_heroTitle', 'font-weight'], 'copy-width': ['HeroSection_heroDescription', 'max-width'],
  'copy-size': ['HeroSection_heroDescription', 'font-size'], 'copy-leading': ['HeroSection_heroDescription', 'line-height'],
  'actions-gap': ['HeroSection_heroActions', 'gap'], 'actions-top': ['HeroSection_heroActions', 'margin-top'],
  'button-height': ['Button_medium', 'height'], 'button-padding': ['Button_medium', 'padding'], 'button-radius': ['Button_round', 'border-radius'],
  'stage-height': ['HeroMotionEmbed_qoder-hero-motion-embed', 'height'], 'stage-width': ['HeroMotionEmbed_qoder-hero-motion-stage', 'width'],
  'frame-width': ['NewQoderLanding_productFrame', 'width'], 'frame-height': ['NewQoderLanding_productFrame', 'height'],
  'canvas-width': ['NewQoderLanding_productCanvas', 'width'], 'canvas-height': ['NewQoderLanding_productCanvas', 'height'],
  'dock-width': [demo + 'new-qoder-demo-viewport', '--nq-dock-width'], 'dock-gap': [demo + 'new-qoder-demo-viewport', '--nq-dock-gap'],
  'sidebar-width': [demo + 'new-qoder-demo-viewport', '--nq-sidebar-width'], 'column-width': [demo + 'new-qoder-demo-viewport', '--nq-content-width'],
  'window-radius': [demo + 'new-qoder-demo-viewport', '--nq-macos-corner-radius'], 'header-height': ['new-qoder-header_chrome', 'height'],
  'row-height': ['new-qoder-sidebar_row', 'height'], 'device-size': ['new-qoder-sidebar_device', 'width'],
  'greeting-width': [demo + 'nq-forest-doodle-wrap', 'width'], 'greeting-height': [demo + 'nq-forest-doodle-wrap', 'height'],
  'activity-height': [demo + 'nq-activity-card', 'height'], 'activity-top': [demo + 'nq-activity-card', 'margin-top'],
  'activity-width': [demo + 'nq-activity-surface', 'width'], 'cell-gap': [demo + 'nq-activity-grid', 'gap'],
  'composer-height': [demo + 'nq-composer', 'height'], 'composer-radius': [demo + 'nq-composer', 'border-radius'],
  'toolbar-height': [demo + 'nq-composer-toolbar', 'height'], 'send-size': [demo + 'nq-send-button', 'width']
};
const layout = {};
for (const [name, [moduleName, property]] of Object.entries(dimensions)) {
  const value = readRule(name, selector(moduleName), property);
  assert.match(value, /^[\d.]+(?:px)?(?: [\d.]+px)*$/);
  layout[name] = value;
}
const grid = selector(demo + 'nq-activity-grid');
const transform = readRule('canvas-transform', selector('NewQoderLanding_productCanvas'), 'transform');
assert.match(transform, /^scale\([\d.]+,[\d.]+\)$/);
layout['canvas-transform'] = transform;
for (const axis of ['columns', 'rows']) {
  const value = readRule(axis, grid, 'grid-template-' + axis);
  layout[axis] = Number(value.match(/^repeat\((\d+),/)?.[1]);
}
assert.deepEqual([layout.columns, layout.rows], [53, 7]);
const activity = html.split(grid.slice(1) + '">')[1]?.split('</div></div></div></section>')[0];
assert.ok(activity);
const days = [...activity.matchAll(/data-day="(\d+)"[^>]*?level-([0-5])[^>]*?aria-label="[^"<>]+?, (\d+) 个对话"/g)];
assert.equal(days.length, layout.columns * layout.rows);
assert.ok(days.every((day, i) => Number(day[1]) === i));
const months = [...activity.matchAll(/grid-column-start:(\d+)">(\d+)月/g)].map(m => [+m[1], +m[2]]);
assert.equal(months.length, 12);
const dates = [...activity.matchAll(/aria-label="[A-Za-z]+, ([A-Za-z]+) (\d+), \d+ 个对话"/g)]
  .map(([, month, day]) => ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(month) + 1 + '月' + day + '日');
assert.equal(dates.length, days.length);
assert.ok(dates.every(date => !date.startsWith('0月')));
const sample = { levels: days.map(m => m[2]).join(''), counts: days.map(m => Number(m[3])), months, dates };
const build = { url: origin, release, sheets: sheets.map(({ url, sha256 }) => ({ url, sha256 })), sources, assets: {} };
const outputs = new Map();
const webFamily = sheets.map(s => s.css).join(' ').match(/@font-face[{]font-family:Instrument Sans;[^}]*?url[(](https:[^)]+InstrumentSans[.]woff2)[)]/);
assert.ok(webFamily, 'Review website font source');
const webFont = await get(webFamily[1], 'font/woff2');
assert.equal(webFont.subarray(0, 4).toString(), 'wOF2');
build.font = { url: webFamily[1], file: 'assets/fonts/web/InstrumentSans.woff2', sha256: sha256(webFont) };
outputs.set(build.font.file, webFont);
const dock = html.split(selector('new-qoder-dock_rail').slice(1))[1]?.split(selector('new-qoder-dock_panel').slice(1))[0];
const dockIcons = [...dock.matchAll(/<button [^>]*aria-label="([^"]+)"[^>]*>.*?(<svg .*?<\/svg>).*?<\/button>/gs)];
assert.deepEqual(dockIcons.map(m => m[1]), ['新的任务', '首页', 'Bot', '讨论', '项目', '需要你', '扩展', '更多']);
const masks = ['/* Preview only. Inline mask URLs also work when opened from disk. */'];
for (const [i, [, label, graphic]] of dockIcons.entries()) {
  // These monochrome SVGs are loaded as CSS masks, never inserted as executable markup.
  assert.doesNotMatch(graphic, /<(?!\/?(?:svg|rect|path|g|circle|defs|clipPath)\b)|\son\w+\s*=|\bhref\s*=|\bstyle\s*=|url\((?!#[\w-]+\))|var\(/i);
  const name = 'dock-' + i + '.svg';
  build.assets[name] = { url: origin, sha256: sha256(graphic), field: label };
  outputs.set('assets/web-demo/' + name, graphic);
  masks.push(`[data-dock="${i}"] .qdk-dock-icon { mask-image: url("data:image/svg+xml;base64,${Buffer.from(graphic).toString('base64')}"); }`);
}
outputs.set('assets/web-demo/dock.css', masks.join('\n') + '\n');
const devices = html.split(selector('new-qoder-sidebar_deviceBar').slice(1) + '">')[1]?.split('</section>')[0];
const icons = [...devices.matchAll(/<button [^>]*aria-label="([^"]+)"[^>]*>(<svg .*?<\/svg>)<\/button>/gs)];
assert.deepEqual(icons.map(m => m[1]), ['本机', '云端', 'Mac mini', 'Windows PC']);
for (const [i, [, label, markup]] of icons.entries()) {
  // Standalone images need concrete colors in place of the inline SVG's inherited CSS variables.
  const graphic = markup.replace(/var\(--sidebar-device-[\w-]+, var\(--ant-color-([\w-]+)\)\)/g, 'var(--ant-color-$1)')
    .replaceAll('var(--ant-color-fill-tertiary)', '#f6f6f6').replaceAll('var(--ant-color-fill-secondary)', '#dededd')
    .replaceAll('var(--ant-color-text-secondary)', '#636261').replaceAll('var(--ant-color-bg-base)', '#fff');
  assert.doesNotMatch(graphic, /<(?!\/?(?:svg|rect|path|g|circle)\b)|\son\w+=|\bhref=|\bstyle=|url\(|var\(/i);
  const name = 'device-' + i + '.svg';
  build.assets[name] = { url: origin, sha256: sha256(graphic), field: label };
  outputs.set('assets/web-demo/' + name, graphic);
}
const illustration = html.match(/<div [^>]*data-demo-window="true"[^>]*>/)?.[0] || '';
const art = [...illustration.matchAll(/--nq-apple-tree-(gray|color|stamp)-image:url\(&quot;(https:[^&]+)&quot;\)/g)].map(m => ['apple-' + m[1] + '.webp', m[2]]);
for (const m of html.matchAll(/<img src="([^"]+)"[^>]*ThemeImg_(light|dark)Only__[^>]+Logo_logoImage[^>]+>/g)) art.push(['logo-' + m[2] + '.png', m[1]]);
assert.equal(art.length, 5);
const images = await Promise.all(art.map(([name, url]) => get(url, name.endsWith('.png') ? 'image/png' : 'image/webp')));
for (const [i, [name, url]] of art.entries()) {
  const bytes = images[i];
  build.assets[name] = { url, sha256: sha256(bytes) };
  outputs.set('assets/web-demo/' + name, bytes);
}
// Keep the original path coordinates. Rebuild SVG using only numeric geometry and flat fills.
const base = decodeURIComponent(html.match(/--hero-motion-paths-base-url:url\(&quot;data:image\/svg\+xml;charset=utf-8,([^&]+)&quot;/)?.[1] || '');
const bands = [...base.matchAll(/<path [^>]*?d="(M[\d., eECcMLlQqzZ+-]+)" fill="(#[\da-fA-F]{6})"(?: fill-opacity="([\d.]+)")?/g)];
const lines = [...(html.match(/<svg class="HeroMotionEmbed_qoder-hero-motion-dashes__[^>]+>(.*?)<\/svg>/s)?.[1] || '').matchAll(/<path d="(M[\d., CcMLlQqzZ+-]+)"/g)];
assert.deepEqual([bands.length, lines.length], [4, 4], 'Recheck motion artwork');
const paths = bands.map(([, d, fill, opacity]) => '    <path d="' + d + '" fill="' + fill + '" fill-opacity="' + (opacity || 1) + '"/>');
const dashes = lines.map(([, d]) => '    <path d="' + d + '"/>');
const animation = readRule('dash-motion', selector('HeroMotionEmbed_qoder-hero-motion-dashes') + ' path', 'animation');
const focusMotion = readRule('focus-motion', selector('HeroMotionEmbed_focusBreathe'), 'animation');
const times = [...animation.matchAll(/ ([0-9.]+s) /g)].map(m => m[1]);
const focusTime = focusMotion.match(/ ([0-9.]+s) /)?.[1];
assert.ok(times.length === 2 && focusTime, 'Recheck motion timings');
const backdrop = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 800" fill="none">',
  '  <style>',
  '    @media (prefers-reduced-motion: no-preference) {',
  '      .track { animation: flow ' + times[0] + ' linear infinite, light ' + times[1] + ' ease-in-out infinite }',
  '      .point { transform-box: fill-box; transform-origin: center; animation: focus ' + focusTime + ' cubic-bezier(.4,0,.2,1) infinite }',
  '      .right { animation-delay: -1.3s }',
  '    }',
  '    @keyframes flow { from { stroke-dashoffset: 160 } to { stroke-dashoffset: -160 } }',
  '    @keyframes light { 0%,100% { stroke-opacity: .0595 } 45%,58% { stroke-opacity: .1445 } }',
  '    @keyframes focus { 0%,100% { opacity: .7; transform: scale(.82) } 48% { opacity: 1; transform: scale(1) } }',
  '  </style>',
  '  <g transform="translate(-215.56 -261.264)">', ...paths, '  </g>',
  '  <g class="track" transform="translate(-134 -257.004)" stroke="white" stroke-opacity=".12" stroke-dasharray="8 8">', ...dashes, '  </g>',
  '  <g stroke="#91d59a" stroke-width=".7"><circle class="point" cx="2" cy="309" r="27.5"/><circle class="point right" cx="1305.5" cy="302.5" r="18"/></g>',
  '  <g fill="#91d59a"><circle cx="2" cy="309" r="5"/><circle cx="1305.5" cy="302.5" r="3.3"/></g>', '</svg>', ''].join('\n');
build.assets['paths.svg'] = { url: origin, sha256: sha256(backdrop), field: '--hero-motion-paths-base-url + inline dash paths' };
outputs.set('assets/web-demo/paths.svg', backdrop);
const tokens = { source: origin, release, themes, product, layout };
const vars = values => Object.entries(values).map(([name, value]) => '  --qw-' + name + ': ' + value + ';').join('\n');
const css = ['/* Generated by npm run sync:web from ' + origin + ' · qoder-web ' + release + ' */',
  ':root {', vars(layout), vars(themes.light), '}', ':root:is([data-theme="dark"], [data-theme$="-dark"]) {', vars(themes.dark), '}',
  '.qw-product {', vars(product.light).replaceAll('--qw-', '--q-'), '}',
  ':root:is([data-theme="dark"], [data-theme$="-dark"]) .qw-product {', vars(product.dark).replaceAll('--qw-', '--q-'), '}', ''].join('\n');
outputs.set('assets/css/web-tokens.css', css);
outputs.set('web-tokens.json', JSON.stringify(tokens, null, 2) + '\n');
outputs.set('source-evidence/web.json', JSON.stringify(build, null, 2) + '\n');
outputs.set('assets/web-demo/activity.js', '// Public demo only. Generated by npm run sync:web.\nwindow.QWebActivity = ' + JSON.stringify(sample) + ';\n');
for (const [name, content] of outputs) {
  const location = join(root, name);
  if (checking) {
    const current = await readFile(location);
    const actual = typeof content === 'string' ? current.toString().replaceAll('\r\n', '\n') : current;
    assert.ok(sha256(actual) === sha256(content), 'Website drift in ' + name + ' — review the source before syncing.');
  } else {
    await mkdir(dirname(location), { recursive: true });
    await writeFile(location, content);
  }
}
console.log((checking ? 'Verified' : 'Synced') + ' qoder-web ' + release + ' · ' + sheets.length + ' CSS files · ' + colors.length + ' page + ' + Object.keys(product.light).length + ' product colors × 2 modes · ' + Object.keys(layout).length + ' layout values · ' + days.length + ' demo cells.');
if (process.argv.includes('--layout')) {
  const { compareWeb } = await import('./compare-web.mjs');
  await compareWeb({ origin, html, sheets, selector, assets: build.assets, font: build.font });
}
