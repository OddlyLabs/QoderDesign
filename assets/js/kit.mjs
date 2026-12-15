/**
 * Qoder Design Kit · framework-independent entry points.
 * Include assets/css/kit.css and qoder-icons.js + qoder-ui.js in a browser page.
 */
export const version = '1.0.0';
export const themeNames = Object.freeze([
  'forest-light', 'forest-dark', 'mint-light', 'mint-dark', 'bee-light',
  'bee-dark', 'light-parchment', 'parchment-dark', 'light', 'dark'
]);
export const QTheme = Object.freeze({
  get: () => globalThis.QTheme?.get() ?? globalThis.document?.documentElement.dataset.theme ?? 'forest-light',
  info: (name = QTheme.get()) => globalThis.QTheme?.info(name) ?? { id: name, mode: name.endsWith('dark') ? 'dark' : 'light' },
  set: (name, options) => {
    if (!themeNames.includes(name)) throw new RangeError(`Unknown Qoder theme: ${name}`);
    if (globalThis.QTheme) return globalThis.QTheme.set(name, options);
    if (globalThis.document) document.documentElement.dataset.theme = name;
    return name;
  },
  toggle: () => {
    if (globalThis.QTheme) return globalThis.QTheme.toggle();
    const name = QTheme.get();
    const index = themeNames.indexOf(name);
    return QTheme.set(index < 0 ? 'forest-light' : themeNames[index ^ 1]);
  },
  list: () => globalThis.QTheme?.list() ?? themeNames.map(id => ({ id }))
});
export function icon(name, className = '') {
  if (typeof globalThis.QIcon !== 'function') throw new Error('Load assets/js/qoder-icons.js before calling icon().');
  return globalThis.QIcon(name, className);
}
