// Freeze resolved sRGB, layout and typography. No build script or browser in the Rust consumer.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { root } from './qoder-source.mjs';
const read = (file) => readFileSync(join(root, file), 'utf8');
const json = (file) => JSON.parse(read(file));
const check = process.argv.includes('--check');
function output(file, text) {
  if (!check) writeFileSync(join(root, file), text);
  else if (read(file).replaceAll('\r\n', '\n') !== text) throw Error(`Outdated ${file}`);
}
const base = json('tokens.json');
const linux = json('linux-tokens.json');
const web = json('web-tokens.json');
const { version } = json('package.json');
const icons = ['outline', 'filled']
  .flatMap((style) =>
    readdirSync(join(root, 'assets/icons', style))
      .filter((f) => f.endsWith('.svg'))
      .map((file) => ({
        name: file.slice(0, -4) + (style === 'filled' ? '-filled' : ''),
        path: `assets/icons/${style}/${file}`,
      }))
  )
  .sort((a, b) => (a.name < b.name ? -1 : 1));
const browser = await chromium.launch({ channel: 'chromium' });
let themes;
try {
  const page = await browser.newPage();
  await page.route('**/*', (r) => r.abort());
  await page.setContent(
    '<!doctype html><body class="q-ui"><button class="q-btn q-btn--primary">Test</button><i></i>'
  );
  for (const name of ['tokens', 'components', 'linux'])
    await page.addStyleTag({ content: read(`assets/css/${name}.css`) });
  await page.addStyleTag({ content: '* {transition:none!important;animation:none!important}' });
  themes = await page.evaluate(
    ({ base, linux }) => {
      const button = document.querySelector('button'),
        probe = document.querySelector('i');
      function color(value) {
        const css = `color(from ${value} srgb r g b / alpha)`;
        if (!CSS.supports('color', css)) throw Error(value);
        probe.style.color = css;
        const channels = getComputedStyle(probe)
          .color.match(/^color\(srgb (.+)\)$/)?.[1]
          .split(/\s+(?:\/\s+)?/)
          .map(Number);
        if (!channels || channels.some((n) => !Number.isFinite(n))) throw Error(value);
        if (channels.length === 3) channels.push(1);
        return (
          '#' +
          channels
            .map((x) =>
              Math.round(Math.min(1, Math.max(x, 0)) * 255)
                .toString(16)
                .padStart(2, '0')
            )
            .join('')
        );
      }
      const root = document.documentElement,
        style = getComputedStyle(root);
      const result = {};
      for (const [id, theme] of Object.entries(base.themes)) {
        root.dataset.theme = id;
        root.dataset.platform = 'win32';
        const colors = {},
          shadows = {};
        for (const key of Object.keys(theme.tokens)) {
          const value = style.getPropertyValue('--q-' + key).trim();
          if (key.startsWith('font-')) continue;
          if (key.startsWith('shadow-') && !key.startsWith('shadow-color-')) {
            probe.style.boxShadow = '';
            probe.style.boxShadow = value;
            if (!probe.style.boxShadow) throw Error(key);
            shadows[key] = getComputedStyle(probe)
              .boxShadow.split(/, (?=rgba?\(|color\()/)
              .map((layer) => {
                const match = layer.match(
                  /^(rgba?\(.*?\)|color\(.*?\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px (-?[\d.]+)px( inset)?$/
                );
                if (!match) throw Error(layer);
                return {
                  rgba: color(match[1]),
                  x: +match[2],
                  y: +match[3],
                  blur: +match[4],
                  spread: +match[5],
                  inset: !!match[6],
                };
              });
          } else if (key === 'window') {
            const stops = value.match(/#[a-f\d]+/gi);
            colors['window-top'] = color(stops[0]);
            colors['window-bottom'] = color(stops.at(-1));
          } else colors[key] = color(value);
        }
        colors['action-fill'] = color(getComputedStyle(button).backgroundColor);
        colors['action-text'] = color(getComputedStyle(button).color);
        for (const state of ['hover', 'active'])
          colors['action-' + state] = color(
            style.getPropertyValue('--q-action-' + state).trim() || theme.tokens['primary-' + state]
          );
        root.dataset.platform = 'linux';
        const overrides = {};
        for (const key of Object.keys(linux.overrides[id])) {
          if (key === 'window')
            overrides['window-top'] = overrides['window-bottom'] = color(linux.overrides[id].window);
          else if (key in colors) overrides[key] = color(style.getPropertyValue('--q-' + key));
        }
        result[id] = {
          label: theme.label,
          dark: theme.colorScheme === 'dark',
          colors,
          shadows,
          linux: { colors: overrides, chromeBlur: parseInt(style.getPropertyValue('--q-chrome-blur')) },
        };
      }
      return result;
    },
    { base, linux }
  );
} finally {
  await browser.close();
}
const palette = Object.fromEntries(
  Object.entries(web.themes).map(([mode, colors]) => [
    mode,
    Object.fromEntries(
      Object.entries(colors).map(([key, value]) => {
        if (!/^#[0-9a-f]{6}$/i.test(value)) throw Error(`Unexpected site color ${key}`);
        return [key, value + 'ff'];
      })
    ),
  ])
);
const sizes = base.components;
const metrics = {
  ...base.layout,
  linuxContentRadius: linux.layout.contentRadius,
  buttonHeights: sizes.button.heights,
  buttonFontSizes: sizes.button.text,
  inputPadding: sizes.input.paddingInline,
  space: base.spacing.scale,
  spacingUnit: base.spacing.base,
  tableRow: 40,
  tableHeader: 36,
  splitHandle: 8,
  searchHeight: 32,
};
const fields = {
  radii: base.radii,
  font: base.typography.sizes,
  weight: base.typography.weights,
  duration: base.motion.durations,
};
for (const [prefix, group] of Object.entries(fields))
  for (const [k, num] of Object.entries(group)) if (typeof num === 'number') metrics[prefix + '_' + k] = num;
for (const [name, spec] of Object.entries(sizes))
  for (const [size, part] of Object.entries(spec.sizes || {}))
    for (const [key, num] of Object.entries(part))
      if (typeof num === 'number') metrics[`${name}_${size}_${key}`] = num;
const data = {
  version,
  sourceVersion: base.meta.version,
  format: 'sRGB #RRGGBBAA · logical px · ms',
  defaultTheme: base.meta.defaultTheme,
  aliases: base.meta.aliases,
  metrics,
  themes,
  web: palette,
  icons,
};
output('portable.json', JSON.stringify(data, null, 2) + '\n');
// Classic script mirror for file:// previews where JSON requests are blocked.
output(
  'assets/js/showcase-data.js',
  `// Generated with npm run sync:portable
window.QDesignData=${JSON.stringify(data)};
`
);
const snake = (name) =>
  name
    .replace(/[A-Z]/g, (l) => '_' + l.toLowerCase())
    .replaceAll('-', '_')
    .toUpperCase();
const rgba = (hex) => `Color(0x${hex.slice(1)})`;
const themeRows = Object.entries(themes).map(([id, t]) => {
  const roles = Object.keys(t.colors)
    .sort()
    .map((k) => `    ("${k}", ${rgba(t.colors[k])}),`);
  const layers = Object.entries(t.shadows).map(
    ([k, arr]) =>
      `    ("${k}", &[${arr.map((l) => `Shadow { color:${rgba(l.rgba)}, x:${l.x}, y:${l.y}, blur:${l.blur}, spread:${l.spread}, inset:${l.inset} }`).join(', ')}]),`
  );
  return `  Theme { id:"${id}", label:"${t.label}", dark:${t.dark}, chrome_blur:${t.linux.chromeBlur},
  colors:&[\n${roles.join('\n')}\n  ],
  linux:&[${Object.entries(t.linux.colors)
    .map(([k, v]) => `("${k}", ${rgba(v)})`)
    .join(', ')}],
  shadows:&[\n${layers.join('\n')}\n  ] },`;
});
const webColors = Object.keys(web.themes.light)
  .sort()
  .map((k) => `    ("${k}", ${rgba(palette.light[k])}, ${rgba(palette.dark[k])}),`);
output(
  'rust/generated.rs',
  `// Generated with npm run sync:portable. Edit the design sources instead.
use super::{Color, Shadow, Theme};
pub mod metrics {
${Object.entries(metrics)
  .map(
    ([name, value]) =>
      `    pub const ${snake(name)}: ${Array.isArray(value) ? `[u16; ${value.length}]` : 'u16'} = ${JSON.stringify(value)};`
  )
  .join('\n')}
}
pub static THEMES: &[Theme] = &[
${themeRows.join('\n')}
];
pub static WEB: &[(&str,Color,Color)] = &[
${webColors.join('\n')}
];
#[cfg(feature = "icons")]
pub static ICONS: &[(&str, &str)] = &[
${icons.map((i) => `    ("${i.name}", include_str!("../${i.path}")),`).join('\n')}
];
`
);
console.log(
  `${check ? 'Checked' : 'Generated'} ${version} · ${Object.keys(themes).length} themes · ${Object.keys(themes['forest-light'].colors).length} RGBA colors · ${Object.keys(metrics).length} metrics · ${icons.length} icons`
);
