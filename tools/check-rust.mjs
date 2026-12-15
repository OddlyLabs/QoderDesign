// Compile a fresh path consumer, including the exact snippet the offline catalog offers.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { root } from './qoder-source.mjs';

const consumer = await mkdtemp(join(tmpdir(), 'qdk-rust-'));
const kit = resolve(process.argv[2] || root);
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(pathToFileURL(join(root, 'catalog.html')).href + '?theme=forest-light#portable');
  await page.selectOption('#palette-role', 'shell');
  const snippet = await page.locator('#rust-color').innerText();
  // Compile each published quick start with its own feature flags and the selected local kit.
  const run = () => execFileSync('cargo', ['run', '--offline', '--quiet'], { cwd: consumer, encoding: 'utf8' });
  for (const [dir, file] of [[root, 'README.md'], [kit, 'RUST.md']]) {
    const guide = await readFile(join(dir, file), 'utf8');
    const dependencies = guide.match(/```toml\r?\n([\s\S]*?)```/)?.[1];
    const demo = guide.match(/```rust\r?\n([\s\S]*?)```/)?.[1];
    assert.ok(dependencies?.includes('"../qoder-design-kit"') && demo, `Missing quick start in ${file}`);
    await writeFile(join(consumer, 'Cargo.toml'), `[package]
name = "kit-consumer"
version = "0.1.0"
edition = "2021"
${dependencies.replace('"../qoder-design-kit"', () => JSON.stringify(kit))}
[[bin]]
name = "verify"
path = "main.rs"
`);
    await writeFile(join(consumer, 'main.rs'), demo);
    const output = run().trim();
    assert.match(output, /#[0-9a-f]{8}/);
    if (file === 'README.md') assert.ok(guide.includes('`' + output + '`'), `Undocumented result: ${output}`);
  }
  await writeFile(
    join(consumer, 'main.rs'),
    `use qoder_design_kit::{THEMES, Size, SwitchSize, State};
fn main() {
    ${snippet}
    assert_eq!(color, [255,255,255,128]);
    assert!(qoder_design_kit::icon("book-2").unwrap().contains("<svg"));
    for t in THEMES {
        for state in [State::Idle,State::Hover,State::Focus,State::Disabled] {
            for size in [Size::Small,Size::Medium,Size::Large] {
                for s in [t.primary_button(size,state),t.input(size,state)] {
                    println!("{} {} {} {} {:08x} {:08x} {:08x} {}",s.height,s.padding_x,s.radius,s.font_size,s.fill.0,s.text.0,s.border.0,s.opacity);
                }
            }
            for size in [SwitchSize::Small,SwitchSize::Medium] {
                for checked in [false,true] {
                    let s=t.switch(size,checked,state);
                    println!("{} {} {} {} {} {:08x} {:08x} {:08x} {}",s.width,s.height,s.thumb_width,s.thumb_height,s.thumb_x,s.track.0,s.thumb.0,s.border.0,s.opacity);
                }
            }
        }
    }
}`
  );
  const expected = run().trim().split(/\r?\n/);
  const svg = execFileSync('cargo', ['run', '--offline', '--quiet', '--example', 'preview'], {
    cwd: kit,
    encoding: 'utf8',
  });
  assert.equal(
    svg.replaceAll('\r\n', '\n'),
    (await readFile(join(kit, 'docs/themes.svg'), 'utf8')).replaceAll('\r\n', '\n')
  );
  const current = JSON.parse(await readFile(join(root, 'portable.json'), 'utf8'));
  // Match all variants in one document. Simulate pseudo classes using the same CSS rules, without transition frames.
  await page.setContent('<!doctype html><body class="q-ui"></body>');
  await page.addStyleTag({ path: join(root, 'assets/css/tokens.css') });
  const css = await readFile(join(root, 'assets/css/components.css'), 'utf8');
  await page.addStyleTag({
    content: css
      .replaceAll(':focus-visible', '.is-focus')
      .replaceAll(':focus', '.is-focus')
      .replaceAll(':hover', '.is-hover'),
  });
  await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
  const rows = await page.evaluate((ids) => {
    const samples = [];
    const hex = (value) => {
      const probe = document.querySelector('i');
      probe.style.color = `color(from ${value} srgb r g b / alpha)`;
      const rgb = getComputedStyle(probe)
        .color.match(/^color\(srgb (.+)\)$/)[1]
        .split(/\s+(?:\/\s+)?/)
        .map(Number);
      if (rgb.length === 3) rgb.push(1);
      return rgb
        .map((n) =>
          Math.round(n * 255)
            .toString(16)
            .padStart(2, '0')
        )
        .join('');
    };
    document.body.innerHTML = '<i></i>';
    for (const id of ids) {
      const parent = document.createElement('section');
      parent.dataset.theme = id;
      document.body.append(parent);
      for (const state of ['idle', 'hover', 'focus', 'disabled']) {
        function add(tag, control, variant, extra = '') {
          const node = document.createElement(tag);
          node.className = `q-${control} ${variant ? 'q-' + control + '--' + variant : ''} ${extra} is-${state}`;
          node.disabled = state === 'disabled';
          parent.append(node);
          samples.push({ label: `${id}/${state}/${control}/${variant}`, node });
          return node;
        }
        for (const size of ['sm', '', 'lg']) {
          add('button', 'btn', size, 'q-btn--primary');
          add('input', 'input', size);
        }
        for (const size of ['sm', ''])
          for (const checked of [false, true]) {
            const node = add('button', 'switch', size);
            node.setAttribute('aria-checked', String(checked));
            node.innerHTML = '<span class="q-switch__thumb"><span class="q-switch__visual"></span></span>';
          }
      }
    }
    return samples.map(({ label, node }) => {
      const style = getComputedStyle(node),
        thumb = node.querySelector('.q-switch__visual');
      const values = thumb
        ? [
            node.offsetWidth,
            node.offsetHeight,
            thumb.offsetWidth,
            thumb.offsetHeight,
            Math.round(thumb.getBoundingClientRect().x - node.getBoundingClientRect().x - 1),
            hex(style.backgroundColor),
            hex(getComputedStyle(thumb).backgroundColor),
          ]
        : [
            node.offsetHeight,
            parseFloat(style.paddingLeft),
            parseFloat(style.borderRadius),
            parseFloat(style.fontSize),
            hex(style.backgroundColor),
            hex(style.color),
          ];
      return { label, line: [...values, hex(style.borderTopColor), style.opacity].join(' ') };
    });
  }, Object.keys(current.themes));
  assert.equal(rows.length, expected.length);
  for (const [i, row] of rows.entries()) assert.equal(row.line, expected[i], row.label);
  console.log(
    `Offline Rust consumer, README and guide examples, catalog snippet, SVG preview and ${rows.length} CSS ↔ Rust style comparisons verified.`
  );
} finally {
  await browser.close();
  await rm(consumer, { recursive: true, force: true });
}
