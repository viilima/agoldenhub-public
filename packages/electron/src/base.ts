// The part of this package that needs no Electron: the trust checks, the file helpers, and reading Windows registry
// output and Linux .desktop entries. A main process's lowest layer
// (and its tests, which run without Electron) imports this: @agoldenhub/electron/base.
export * from './files.js';
export * from './security.js';
export * from './desktop-entry.js';
export * from './registry.js';
