import { nativeImage, type NativeImage } from 'electron';
import { ICON } from '../base/index.js';

/** the app's icon at tray size */
export const trayIcon = (): NativeImage =>
	nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 });
