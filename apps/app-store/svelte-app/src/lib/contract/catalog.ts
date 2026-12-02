// The shape of apps/app-store/svelte-app/static/catalog.json: the list of aGolden apps the desktop app (core/catalog.ts) and the Android
// app (Hub.java) both read.

/** the file an app ships for Windows ("win"; on Linux the desktop app makes one from "linux") */
export interface WinFile {
	exe: string;
	folder: string;
	data?: string;
	home?: string | undefined;
	/** the release gives the app's whole folder, zipped */
	zip?: string;
	/** runs as a Windows service: no stopping or moving it from here */
	service?: boolean;
}

/** the AppImage an app ships for Linux, and its settings folder */
export interface LinuxFile {
	file: string;
	data: string;
	home?: string | undefined;
}

/** the Android app: its package id and the APK file in its GitHub release */
export interface AndroidFile {
	package: string;
	apk: string;
}

/** one entry of catalog.json */
export interface CatalogEntry {
	key: string;
	name: string;
	/** an emoji, shown when there is no icon file */
	icon: string;
	desc: string;
	/** the GitHub repo its releases come from */
	repo: string;
	/** "self": the app updates itself */
	source?: string;
	installUrl?: string;
	installHint?: string;
	win?: WinFile | null;
	linux?: LinuxFile;
	android?: AndroidFile | false;
}
