// The way in to this folder from outside it (@agoldenhub/desktop-kit/shell). The Electron side every app shares.
// Imports every folder below it. Files inside the folder import each other directly; other folders import from here.

export { wire as wireDanger, type Extension } from './danger.js';
