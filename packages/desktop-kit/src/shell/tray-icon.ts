import { nativeImage, type NativeImage } from 'electron';

/** the app's icon (a .png file) at tray size */
export const trayIcon = (file: string): NativeImage =>
	nativeImage.createFromPath(file).resize({ width: 16, height: 16 });
