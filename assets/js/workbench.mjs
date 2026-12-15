// Bundler and native ESM entry. The classic script also works over file://.
import './workbench.js';
export const { createWorkbench, bindSidebar, bindComposer, renderActivity } = globalThis.QWorkbench;
