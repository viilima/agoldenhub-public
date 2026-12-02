// aGoldenNoise's updates: the shared Updater (@agoldenhub/page-parts) on this page's call transport and host.
import { Updater } from '@agoldenhub/page-parts';
import { call } from '#lib/bridge.js';
import { hostInfo } from '#lib/state/index.js';

export const APP_NAME = 'aGoldenNoise';

export const updater = new Updater({
	appName: APP_NAME,
	call: (name) => call(name),
	version: () => hostInfo.version,
	android: () => hostInfo.platform === 'android'
});
