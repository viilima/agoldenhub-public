// The way in to this package from outside it: apps/golden-finder/windows and apps/golden-finder/linux-appimage call
// clean() then start() from their own main.ts. Folders import each other through their own index.ts (base, platform,
// core, actions, shell, from the bottom up); this file is the top of that.
export { clean } from './platform/index.js';
export { start } from './shell/index.js';
