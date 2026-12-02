// The app's own updates (@agoldenhub/page-parts): the update line at the top and Settings → Updates, over the host's
// updateCheck / updateInstall calls.
import { SelfUpdates } from '@agoldenhub/page-parts';
import { call } from '#lib/bridge.js';
import { hostInfo } from './host.svelte.js';

export const updater = new SelfUpdates({ appName: 'aGoldenSpecs', call, host: () => hostInfo });
