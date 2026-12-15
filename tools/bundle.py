"""Build the two local ZIP archives from the project directory without Git."""
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
DIST = ROOT / 'dist'
CORE = {'Cargo.lock', 'Cargo.toml', 'LICENSE', 'RUST.md', 'docs/themes.svg',
        'portable.json', 'licenses/MIT-Tabler-Icons.txt'}
SOURCE = {'.gitattributes', '.gitignore', 'package.json', 'package-lock.json',
          'playwright.config.mjs', 'tokens.json', 'linux-tokens.json',
          'web-tokens.json', 'index.html', 'catalog.html', 'web.html',
          'BRAND.md', 'CONTRIBUTING.md', 'GUIDE.md', 'INTEGRATION.md',
          'PATTERNS.md', 'README.md', 'SOURCE-MAPPING.md'}


def files(folder, suffixes):
    for path in (ROOT / folder).rglob('*'):
        if path.is_file() and path.suffix in suffixes and not path.is_symlink():
            yield path.relative_to(ROOT).as_posix()


def write(kind, entries):
    target = DIST / f'qoder-design-kit-{VERSION}-{kind}.zip'
    with ZipFile(target, 'w', compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for name in sorted(entries):
            archive.write(ROOT / name, f'qoder-design-kit/{name}')
    with ZipFile(target) as archive:
        if archive.testzip() is not None:
            raise ValueError(f'Archive integrity error in {target}')
    print(target.name, len(entries), 'files', hashlib.sha256(target.read_bytes()).hexdigest())


def main():
    DIST.mkdir(exist_ok=True)
    rust = CORE.union(files('rust', {'.rs'}))
    data = json.loads((ROOT / 'portable.json').read_text(encoding='utf-8'))
    rust.update(item['path'] for item in data['icons'])
    write('rust', rust)
    source = SOURCE.union(rust)
    for folder in ('assets', 'docs', 'examples', 'licenses', 'source-evidence', 'tests', 'tools'):
        source.update(files(folder, {'.md', '.txt', '.html', '.css', '.svg', '.png', '.webp', '.woff2',
                                     '.json', '.py', '.js', '.mjs', '.jsx', '.vue'}))
    write('source', source)


if __name__ == '__main__':
    main()
