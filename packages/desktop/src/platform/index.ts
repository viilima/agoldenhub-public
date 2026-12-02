// The way in to this folder from outside it. One file per operating-system concern. Imports only base/.
// Files inside the folder import each other directly; other folders import from here.

export * as aghelper from './aghelper.js';
export * as linux from './linux.js';
export * as self from './self.js';
export { stop } from './aghelper.js';
export { clean, file } from './self.js';
export { parseRegQuery, runEntryExe } from './registry.js';
export { claim } from './single.js';
