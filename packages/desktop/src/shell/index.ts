// The way in to this folder from outside it. The Electron side: window, tray, danger zone, start and quit. Imports every
// folder below it.
// Files inside the folder import each other directly; other folders import from here.

export { start } from './start.js';
