import { createHash } from 'node:crypto';
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function resources(argument) {
  if (argument) {
    const dir = resolve(argument);
    return existsSync(join(dir, 'app.asar')) ? dir : join(dir, 'resources');
  }
  const base = join(process.env.LOCALAPPDATA || '', 'Programs', 'Qoder', '.qoder-versions');
  if (existsSync(base)) {
    const versions = readdirSync(base).filter(s => /^\d+\.\d+\.\d+$/.test(s))
      .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
    for (const id of versions) {
      const dir = join(base, id, 'resources');
      if (existsSync(join(dir, 'app.asar')) && existsSync(join(dir, 'build-manifest.json'))) return dir;
    }
  }
  throw Error('找不到本机 Qoder，请传入包含 app.asar 的 resources 目录');
}

// Read the header and selected packed entries. Never load app code as a module.
export function inspect(dir) {
  const manifest = join(dir, 'build-manifest.json');
  const fd = openSync(join(dir, 'app.asar'), 'r');
  const read = (position, length) => {
    const buf = Buffer.alloc(length);
    if (readSync(fd, buf, 0, length, position) !== length) throw Error('Incomplete ASAR entry');
    return buf;
  };
  try {
    const prefix = read(0, 16);
    const start = 8 + prefix.readUInt32LE(4);
    const header = JSON.parse(read(16, prefix.readUInt32LE(12)));
    const bytes = name => {
      const node = name.split('/').reduce((entry, part) => entry?.files?.[part], header);
      if (!node || node.unpacked || !node.offset) throw Error(`Missing packed file: ${name}`);
      return read(start + Number(node.offset), node.size);
    };
    const { version, name: packageName } = JSON.parse(bytes('package.json'));
    let build;
    if (existsSync(manifest)) {
      build = JSON.parse(readFileSync(manifest, 'utf8'));
    } else {
      // Linux .deb has no Windows build number. Keep its actual metadata separate.
      const product = JSON.parse(readFileSync(join(dir, 'product.json'), 'utf8'));
      const installerType = readFileSync(join(dir, 'package-type'), 'utf8').trim();
      if (packageName !== product.packageName || installerType !== 'deb') throw Error('Expected Qoder .deb resources');
      build = { productId: product.productId, product: product.displayName, productVersion: version,
        releaseChannel: product.channel, platform: 'linux', installerType };
    }
    if (version !== build.productVersion || !['win32', 'linux'].includes(build.platform)) throw Error('Build manifest mismatch or unsupported platform');
    const html = bytes('out/renderer/index.html').toString();
    const files = [...new Set([...html.matchAll(/(?:src|href)="\.\/assets\/([\w.-]+\.(?:css|js))"/g)].map(m => m[1]))];
    const chunks = files.map(name => ({ name, text: bytes('out/renderer/assets/' + name).toString() }));
    const find = (suffix, key) => {
      const match = chunks.find(f => f.name.endsWith(suffix) && f.text.includes(key));
      if (!match) throw Error('Missing UI marker: ' + key);
      return match;
    };
    const source = {
      theme: find('.css', '.bg-usage-level-5{'),
      controls: find('.css', '.qoder-switch-attract-on'),
      dock: find('.css', '.sidebar-dock-host{'),
      workbench: find('.js', 'qoder.workbench.sidebarWidth'),
      shared: find('.js', 'switchSizeClassNames='),
      home: find('.js', 'data-new-chat-b1-content'),
      resolver: find('.js', '"bee-dark")return"bee-light"'),
      window: { name: 'out/main/electronMain.js', text: bytes('out/main/electronMain.js').toString() }
    };
    const fonts = {};
    for (const file of readdirSync(join(root, 'assets/fonts')).filter(name => name.endsWith('.woff2'))) {
      const data = readFileSync(join(root, 'assets/fonts', file));
      const folder = header.files.out.files.renderer.files.assets.files;
      const match = Object.entries(folder).find(([name, info]) => name.endsWith('.woff2') && info.size === data.length && bytes('out/renderer/assets/' + name).equals(data));
      if (!match) throw Error('Re-check font: ' + file);
      fonts[file] = { asset: match[0], sha256: sha256(data) };
    }
    return { build, source, fonts, styles: chunks.filter(f => f.name.endsWith('.css')) };
  } finally { closeSync(fd); }
}
