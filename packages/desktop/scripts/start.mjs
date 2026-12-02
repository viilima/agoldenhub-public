#!/usr/bin/env node
// agoldenhub-start <app>: builds and runs an app's desktop shell for this computer's system (apps/<app>/windows on
// Windows, apps/<app>/linux-appimage elsewhere), through turbo's persistent `start` task. Run from the repo root (the
// root `npm start` does: `agoldenhub-start app-store`); every app made by `turbo gen app` has the same two shells.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * The package name of an app's desktop shell for a system.
 * @param {string} app the app's folder under apps/ (kebab-case, e.g. "app-store")
 * @param {NodeJS.Platform} platform process.platform
 * @returns {string}
 */
export function desktopWorkspace(app, platform) {
	if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(app))
		throw new Error(`agoldenhub-start: "${app}" is not an app folder name (kebab-case)`);
	return `@agoldenhub/${app}-${platform === 'win32' ? 'windows' : 'linux-appimage'}`;
}

/**
 * Runs turbo's `start` for that shell and returns its exit code.
 * @param {string} app
 * @returns {number}
 */
export function startDesktop(app) {
	const { status } = spawnSync(
		'npx',
		['turbo', 'run', 'start', `--filter=${desktopWorkspace(app, process.platform)}`],
		{ stdio: 'inherit', shell: process.platform === 'win32' }
	);
	return status ?? 1;
}

// run as a program (npm links it as node_modules/.bin/agoldenhub-start: the real path is compared, not the link)
const argv1 = process.argv[1];
if (argv1 && realpathSync(argv1) === fileURLToPath(import.meta.url)) {
	const app = process.argv[2];
	if (!app) {
		console.error('usage: agoldenhub-start <app>   (an apps/<app> folder, e.g. app-store)');
		process.exit(2);
	}
	try {
		process.exit(startDesktop(app));
	} catch (e) {
		console.error(e instanceof Error ? e.message : String(e));
		process.exit(2);
	}
}
