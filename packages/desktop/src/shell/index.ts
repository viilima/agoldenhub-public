// The way in to this folder from outside it. The Electron side: the window, the tray menu, start and quit (the window/tray options and the danger zone are
// @agoldenhub/electron's). Imports every
// folder below it.
// Files inside the folder import each other directly; other folders import from here.

export { start } from './start.js';
