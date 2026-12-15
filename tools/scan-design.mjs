import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspect, resources, root, sha256 } from './qoder-source.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const dir = resources(args.find(s => !s.startsWith('--')));
const { build, source, fonts, styles } = inspect(dir);
const linux = build.platform === 'linux';
const load = file => readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n');
const json = obj => JSON.stringify(obj, null, 2) + '\n';
const evidence = { build, files: {}, fonts, recipes: {}, roles: {} };
for (const [id, { name, text }] of Object.entries(source)) {
  evidence.files[id] = { name, bytes: Buffer.byteLength(text), sha256: sha256(text) };
}
function sample(id, chunk, pattern) {
  const body = source[chunk].text;
  const m = pattern.exec(body);
  if (!m) throw Error(`${id}: review ${source[chunk].name} before synchronizing`);
  evidence.recipes[id] = { chunk, byteOffset: Buffer.byteLength(body.slice(0, m.index)), match: m[0] };
  return m.slice(1).map(Number);
}
const [sidebarMinWidth, sidebarMaxWidth, sidebarWidth] = sample('sidebar', 'workbench',
  /\w+=(\d+),\w+=(\d+),\w+="qoder\.workbench\.sidebarWidth";function \w+\(\w+=(\d+)\)/);
const [dockWidth, dockMaxWidth] = sample('dock', 'workbench', /\w+=(\d+),\w+=(\d+),\w+="qoder\.workbench\.sidebarDockWidth"/);
const [dockInset] = sample('dock clearance', 'dock', /calc\(([\d.]+)rem \* var\(--q\w+, 1\) \+ var\(--q\w+\)\)/);
const [unit] = sample('spacing', 'theme', /--spacing:([.\d]+)rem/);
const px = unit * 16;
const [title] = sample('title bar', 'shared', /flex h-(\d+) shrink-0 items-center pl-2 pr-3/);
const [windowsRadius] = sample('content corner', 'theme', /html\[data-platform=win32\]:not\(\[data-surface\]\) \.loop-chrome-shell main\[data-layout-region=b\]\{border-radius:([.\d]+)rem/);
const [chatWidth] = sample('content width', 'theme', /--q[\da-f]+:(\d+)px;--q[\da-f]+:calc\(var\(--spacing\) \* 5\)/);
const [chatWidthWide] = sample('wide content', 'theme', /html\[data-chat-width=wide\]\{--q\w+:(\d+)px/);
const [composerMinHeight] = sample('composer', 'home', /min-h-\[(\d+)px\] flex-col overflow-visible border border-border-tertiary bg-bg-base/);
const [composerRadius] = sample('composer corner', 'home', /rounded-2xl shadow-none":"rounded-\[(\d+)px\] shadow-sm/);
const [width, height, minWidth, minHeight] = sample('window', 'window', /workbench:\{width:(\d+),height:(\d+),minWidth:(\d+),minHeight:(\d+)\}/);
const [activityHeight, activityWidth] = sample('activity', 'home', /h-\[(\d+)px\] w-full max-w-\[(\d+)px\] min-w-0 overflow-hidden rounded-2xl border border-border-tertiary bg-bg-base px-4 py-4/);
const [weeks, rows, gap] = sample('activity cells', 'home', /grid-flow-col grid-cols-\[repeat\((\d+),minmax\(0,1fr\)\)\] grid-rows-\[repeat\((\d+),minmax\(0,1fr\)\)\] gap-\[(\d+)px\]/);
const [frameWidth, frameHeight] = sample('greeting', 'shared', /DOODLE_FRAME_WIDTH=(\d+),DOODLE_FRAME_HEIGHT=(\d+)/);
sample('default theme', 'resolver', /"dark"\?"forest-dark":"forest-light"/);
sample('navigation row', 'home', /flex h-7 w-full items-center squircle-lg pr-1 text-left font-normal transition-colors hover:text-text/);
sample('dock surface', 'workbench', /sidebar-navigation-dock-surface flex w-9 flex-col items-center gap-1 squircle-full p-1/);
sample('panel', 'workbench', /\[&_\[data-layout-region=b\]\]:shadow-\[-4px_0_12px_-8px_var\(--q\w+\)\]/);
sample('heading', 'home', /mt-4 text-center text-\[20px\] font-medium leading-8 text-text/);
sample('welcome spacing', 'home', /px-6 pb-1\.5 pt-\[clamp\(64px,14dvh,220px\)\]/);
sample('activity width', 'home', /absolute right-1 top-1 w-\[726px\]/);
sample('activity colors', 'home', /"bg-fill-secondary","bg-success-bg","bg-success-border","bg-success-border-hover","bg-success","bg-success-hover"/);
sample('composer toolbar', 'home', /min-h-11 gap-1 px-1\.5 pb-2/);
sample('button', 'shared', /h-7 gap-1\.5 text-\[13px\] font-medium leading-4/);
sample('button feedback', 'shared', /focus-visible:shadow-button-raised-focus active:scale-\[0\.96\]/);
sample('input', 'shared', /sm:"h-5 px-2 text-xs leading-4",md:"h-7 px-3 text-\[13px\] leading-4",lg:"h-9 px-4 text-sm leading-5"/);
sample('switch', 'shared', /switchSizeClassNames=\{md:\{root:"h-5 w-8",thumb:"size-4",visual:"h-4 [^"]+",checkedTranslate:"translate-x-\[13px\]",uncheckedTranslate:"translate-x-px"\},sm:\{root:"h-4 w-7",thumb:"size-3",visual:"h-3 [^"]+"/);
sample('switch timing', 'controls', /\.qoder-switch\[data-switch-motion\] \[data-switch-thumb\]\{transition-delay:60ms;transition-duration:90ms\}/);
sample('checkbox', 'shared', /checkboxSizeClassNames=\{sm:\{root:"size-3\.5",indicator:"size-2"\},md:\{root:"size-4",indicator:"size-\[10px\]"\},lg:\{root:"size-5 rounded-md",indicator:"size-3"\}/);
sample('radio', 'shared', /size-4 shrink-0 rounded-full border border-\[var\(--q\w+\)\] outline-offset-2 cursor-pointer/);
sample('slider', 'shared', /"size-3 border":"size-5 border-2"/);
sample('theme preview', 'home', /relative block aspect-\[8\/5\] overflow-hidden rounded-lg border bg-fill-tertiary/);

const radiusPx = linux ? sample('default content corner', 'theme', /\.workbench-content-corner\{border-radius:(\d+)px/)[0] : windowsRadius * 16;
const layout = { titlebarHeight: title * px, sidebarWidth, sidebarMinWidth, sidebarMaxWidth, dockWidth, dockMaxWidth,
  dockClearance: dockInset * 16, contentRadius: radiusPx, chatWidth, chatWidthWide, composerMinHeight, composerRadius,
  activityHeight, activityWidth, greetingWidth: frameWidth, greetingHeight: frameHeight,
  minWindow: [minWidth, minHeight], defaultWindow: [width, height] };
const scales = JSON.parse(load('tools/foundations.json'));
scales.components.activity = { weeks, rows, gap, levels: 6 };
scales.components.checkbox.sizes.sm = { size: 14, radius: 4, indicatorSize: 8 };
scales.components.button = { heights: [20, 28, 36], text: [12, 13, 14], pressScale: .96, radius: 16 };
scales.components.input = { heights: [20, 28, 36], paddingInline: [8, 12, 16], radius: 16 };
const labels = { 'forest-light': '森林亮色', 'forest-dark': '森林暗色', 'mint-light': '薄荷亮色', 'mint-dark': '薄荷暗色',
  'bee-light': '蜜色亮色', 'bee-dark': '蜜色暗色', 'light-parchment': '羊皮纸亮色', 'parchment-dark': '羊皮纸暗色', light: '基础亮色' };
const themeIds = Object.keys(labels);
const css = source.theme.text;
const utilities = new Map();
for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
  const match = body.match(/(?:background-color|border-color|color|--tw-shadow):var\((--q[\da-f]{6})/);
  if (!match) continue;
  for (const selector of selectors.split(',')) {
    const name = selector.match(/(?:\.|:|!)((?:bg|text|border|shadow)-[a-z][-a-z0-9]+)(?:\\\/60)?(?::[\w-]+)?$/)?.[1];
    if (name && !utilities.has(name)) utilities.set(name, match[1]);
  }
}
const names = `bg-layout bg-container bg-elevated bg-base bg-highlight bg-highlight-hover bg-spotlight bg-mask
  fill fill-secondary fill-tertiary fill-tertiary-glass fill-quaternary text text-secondary text-tertiary text-quaternary
  text-on-primary link border border-secondary border-tertiary border-quaternary primary primary-hover primary-active
  primary-text primary-text-active primary-bg primary-bg-hover primary-border primary-border-hover success success-hover
  success-bg success-bg-hover success-border success-border-hover error error-hover error-bg error-bg-hover error-border
  warning warning-hover warning-bg warning-bg-hover warning-border info info-hover info-bg info-border info-border-hover
  button-raised-bg button-raised-bg-hover forge-card usage-level-0 usage-level-1 usage-level-2 usage-level-3 usage-level-4 usage-level-5`.split(/\s+/);
const colors = 'blue orange yellow pink purple teal sage mauve lavender slate mint'.split(' ');
for (const family of colors) names.push(family, family + '-bg', family + '-border');
for (const name of names) {
  const utility = ['bg-', 'text-', 'border-'].map(prefix => prefix + name).find(key => utilities.has(key));
  if (!utility) throw Error('Missing utility for ' + name);
  const role = colors.some(color => name === color || name.startsWith(color + '-')) ? 'accent-' + name : name;
  evidence.roles[role] = { property: utilities.get(utility), utility };
}
for (const [role, key] of Object.entries({ border: 'border', raised: 'button-raised', 'raised-focus': 'button-raised-focus',
  focus: 'input-focus', 'forge-card': 'forge-card', 'forge-card-hover': 'forge-card-hover' })) {
  const utility = 'shadow-' + key;
  evidence.roles['shadow-' + role] = { property: utilities.get(utility), utility };
}
// Roles without a named Tailwind utility are traced to a concrete component or rule.
function refs(chunk, pattern, roles) {
  const m = pattern.exec(source[chunk].text);
  if (!m || m.length !== roles.length + 1) throw Error('Re-map ' + roles.join(', '));
  roles.forEach((role, i) => { evidence.roles[role] = { property: m[i + 1], chunk, byteOffset: Buffer.byteLength(source[chunk].text.slice(0, m.index)) }; });
}
refs('theme', /\.loop-chrome-shell\{background:var\((--q\w+)\)/, ['shell']);
refs('theme', /\.loop-chrome-content\{background:var\((--q\w+)\)/, ['content']);
refs('theme', /\.loop-chrome-window\{background:var\((--q\w+)\)!important/, ['window']);
refs('home', /"compact"\?"var\(--q\w+\)":"var\((--q\w+)\)":"var\((--q\w+)\)"/, ['sidebar-active','sidebar-hover']);
refs('shared', /border-\[var\((--q\w+)\)\] bg-\[var\((--q\w+)\)\]",\w+\.root/, ['switch-off-border','switch-off-bg']);
refs('theme', /\.shadow-natural-sm\{--tw-shadow:0 1px 1px var\(--tw-shadow-color,var\((--q\w+)\)\), 0 4px 12px -6px var\(--tw-shadow-color,var\((--q\w+)\)\), inset 0 1px 0 var\(--tw-shadow-color,var\((--q\w+)\)/, ['shadow-color-1','shadow-color-2','shadow-color-3']);
refs('shared', /drop-shadow-\[0_2px_2px_var\((--q\w+)\)\]",\w+\.visual,\w+==="on"/, ['shadow-color-4']);
refs('theme', /(--q\w+):-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;(--q\w+):"Instrument Sans"/, ['font-ui','font-brand']);
refs('theme', /(--q\w+):ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas/, ['font-code']);
refs('theme', /--q[0-9a-f]{6}:#f7cec9;(--q\w+):#f2a7a1/, ['error-border-hover']);

if (linux) {
  sample('large content corner', 'theme', /\[data-native-window-corner-profile=large\] \.workbench-content-corner\{border-radius:1rem/);
  sample('dark window backing', 'theme', /html\[data-theme\$=-dark\]\[data-platform=linux\]:not\(\[data-surface\]\) \.loop-chrome-window\{background:var\(--q\w+\)!important/);
  sample('panel margin', 'workbench', /\[&_\[data-layout-region=b\]\]:m-1 /);
  refs('theme', /(--q\w+):24px;--q\w+:url\(\.\/noise-/, ['chrome-blur']);
  refs('theme', /:root:not\(\[data-platform=win32\]\)\{(--q\w+):blur\(40px\) saturate\(150%\);(--q\w+):linear-gradient/, ['glass-blur-strong','glass-gradient']);
  refs('theme', /:root:not\(\[data-platform=win32\]\)\{(--q\w+):blur\(20px\) saturate\(110%\)/, ['glass-blur']);
  evidence.asarSha256 = sha256(readFileSync(join(dir, 'app.asar')));
}
// Resolve media queries, platform selectors, aliases and dark families in Chromium.
// Only styles are supplied to a blank page. No application JS or external resources run.
const browser = await chromium.launch({ channel: 'chromium' });
let themes, serif;
try {
  const page = await browser.newPage();
  await page.route('**/*', route => route.abort());
  await page.setContent(`<!doctype html><html data-platform="${build.platform}"><head></head><body></body></html>`);
  for (const style of styles) await page.addStyleTag({ content: style.text });
  ({ themes, serif } = await page.evaluate(({ labels, roles }) => {
    const html = document.documentElement;
    const themes = {};
    for (const [id, label] of Object.entries(labels)) {
      html.dataset.theme = id;
      const style = getComputedStyle(html);
      const tokens = {};
      for (const [key, binding] of Object.entries(roles)) {
        const value = style.getPropertyValue(binding.property).trim();
        if (!value || /var\(|url\(/.test(value)) throw Error(`Invalid ${id}/${key} (${binding.property}): ${value}`);
        tokens[key] = value;
      }
      themes[id] = { label, colorScheme: id.endsWith('-dark') ? 'dark' : 'light', tokens };
    }
    html.dataset.fontStyle = 'serif';
    return { themes, serif: getComputedStyle(html).getPropertyValue(roles['font-ui'].property).trim() };
  }, { labels, roles: evidence.roles }));
} finally { await browser.close(); }
if (!serif.includes('Crimson Pro')) throw Error('Missing serif style');
const meta = { name: 'Qoder Design Kit', source: `${build.product} ${build.productVersion} · ${linux ? 'Linux' : 'Windows'} renderer`,
  version: build.productVersion, build: build.buildNumber, defaultTheme: 'forest-light', aliases: { dark: 'forest-dark' },
  evidence: linux ? 'source-evidence/linux.json' : 'source-evidence/design.json' };
const variables = Object.entries(layout).filter(([, value]) => typeof value === 'number')
  .map(([key, value]) => `  --q-${key.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}: ${value}px;`).join('\n');
const themeCSS = themeIds.map(id => {
  const { colorScheme, tokens } = themes[id];
  const selectors = [`[data-theme="${id}"]`, `[data-q-theme="${id}"]`];
  if (id === 'forest-light') selectors.unshift(':root');
  if (id === 'forest-dark') selectors.push('[data-theme="dark"]', '[data-q-theme="dark"]');
  const declarations = Object.entries(tokens).map(([key, value]) => `  --q-${key}: ${value};`);
  return `${selectors.join(',\n')} {\n  color-scheme: ${colorScheme};\n${declarations.join('\n')}\n}`;
}).join('\n\n');
const generated = `/* Generated by npm run sync:design · ${meta.source} · see ${meta.evidence} */
${load('tools/foundations.css').trim()}

:root {
  --q-font-serif: ${serif};
${variables}
}

${themeCSS}

${load('tools/roles.css').trim()}
`;
const outputs = linux ? linuxOutputs() : {
  'tokens.json': json({ meta, ...scales, layout, themes }),
  'assets/css/tokens.css': generated,
  [meta.evidence]: json(evidence)
};
for (const [file, text] of Object.entries(outputs)) {
  if (check) {
    if (load(file) !== text) throw Error('Design drift: ' + file);
  } else writeFileSync(join(root, file), text);
}
console.log(`${check ? 'Verified' : 'Synchronized'} ${meta.source}: ${themeIds.length} themes × ${Object.keys(evidence.roles).length} roles, ${Object.keys(evidence.recipes).length} recipes, ${Object.keys(fonts).length} fonts.`);

// Keep the base kit portable. Only opt-in surfaces use the Linux chrome treatment.
function linuxOutputs() {
  const base = JSON.parse(load('tokens.json'));
  const win = JSON.parse(load(base.meta.evidence));
  const overrides = {};
  const shared = Object.keys(evidence.files).filter(key => win.files[key]?.sha256 === evidence.files[key].sha256);
  for (const id of themeIds) {
    const values = themes[id].tokens;
    overrides[id] = Object.fromEntries(Object.entries(values).filter(([role, value]) => base.themes[id].tokens[role] !== value));
  }
  const css = themeIds.map(id => {
    const selectors = [id, ...(id === 'forest-dark' ? ['dark'] : [])].flatMap(key =>
      ['data-theme','data-q-theme'].map(attr => `[${attr}="${key}"]`));
    if (id === 'forest-light') selectors.push(':not([data-theme],[data-q-theme])');
    const rules = Object.entries(overrides[id]).map(([role, value]) => `  --q-${role}: ${value};`);
    return `:root[data-platform="linux"]:is(${selectors.join(', ')}) {\n${rules.join('\n')}\n}`;
  }).join('\n\n');
  return {
    [meta.evidence]: json({ ...evidence, sharedWithWindows: shared }),
    'linux-tokens.json': json({ meta, base: 'tokens.json', layout, overrides }),
    'assets/css/linux.css': `/* Generated from ${meta.source}. Load after tokens.css. */
:root[data-platform="linux"] { --q-content-radius: ${layout.contentRadius}px; }
:root[data-platform="linux"][data-native-window-corner-profile="large"] { --q-content-radius: 16px; }
${css}
:root[data-platform="linux"][data-visual-effects="off"] {
  --q-glass-blur: none; --q-glass-blur-strong: none; --q-chrome-blur: 0px;
  --q-glass-gradient: var(--q-bg-container);
}
`
  };
}
