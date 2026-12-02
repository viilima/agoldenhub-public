// The update line and Settings → Updates of this page (@agoldenhub/page-parts): what the last check said, and what
// checks and installs, through this page's host call and what the host said about itself.
import { SelfUpdates } from '@agoldenhub/page-parts';
import { call } from '#lib/bridge.js';
import { hostInfo } from './host.svelte.js';

export const updater = new SelfUpdates({ appName: 'aGoldenNoise', call, host: () => hostInfo });
