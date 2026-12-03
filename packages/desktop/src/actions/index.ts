// The way in to this folder from outside it. What the page asks for: download, install, uninstall, closing apps, the page's calls. Imports base/, platform/ and core/.
// Files inside the folder import each other directly; other folders import from here.

export { calls, registerCalls } from './calls.js';
export { settled } from './install.js';
export { applyMenu, applyStartup, iconPng } from './system.js';
