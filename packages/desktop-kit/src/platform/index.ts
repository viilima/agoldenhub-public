// The way in to this folder from outside it (@agoldenhub/desktop-kit/platform). One file per operating-system concern.
// Imports only base/. Files inside the folder import each other directly; other folders import from here.

export * as self from './self.js';
export { clean, file } from './self.js';
export { parseRegQuery, runEntryExe } from './registry.js';
export { claim } from './single.js';
