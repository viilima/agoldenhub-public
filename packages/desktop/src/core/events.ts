import { EventEmitter } from 'node:events';

/**
 * What the lower layers tell the upper ones without importing them:
 *   'apps'  the list of apps, or how much they are used, changed (the tray menu draws itself again)
 */
export const events = new EventEmitter();

/** tells the tray menu (and whatever else listens) the list or the use counts changed, once the current work is done */
export const notifyApps = (): void => {
	setImmediate(() => events.emit('apps'));
};
