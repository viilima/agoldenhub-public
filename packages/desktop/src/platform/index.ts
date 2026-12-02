// The way in to this folder from outside it. One file per operating-system concern. Imports only base/ (and the
// shared @agoldenhub/electron: this app's own file, one copy at a time). Files inside the folder import each other
// directly; other folders import from here.

export * as aghelper from './aghelper.js';
export * as linux from './linux.js';
export { claim, clean, file, self } from '@agoldenhub/electron';
export { stop } from './aghelper.js';
export { parseRegQuery, runEntryExe } from '@agoldenhub/electron/base';
