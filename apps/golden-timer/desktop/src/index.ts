// aGoldenTimer's Electron main process, shared by its Windows and Linux shells (../windows, ../linux-appimage): they
// call clean() first, then start().
export { clean } from '@agoldenhub/electron';
export { start } from './start.js';
