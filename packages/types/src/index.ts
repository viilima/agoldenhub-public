// The way in to this package. Everything here runs unchanged in the page (browser), the Electron main process and Node,
// and knows nothing about any app: app-specific types live in the app (see README.md#rules).
export * from './guards.js';
export * from './time.js';
export * from './versions.js';
export * from './random.js';
