// The part of this package that needs no Electron: the trust checks and the file helpers. A main process's lowest layer
// (and its tests, which run without Electron) imports this: @agoldenhub/electron/base.
export * from './files.js';
export * from './security.js';
