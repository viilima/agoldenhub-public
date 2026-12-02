// Copies the built page from the ui workspace (@agoldenhub/app-store-svelte-app, built first by turbo: "dependsOn": ["^build"]) into
// page/, the folder the app loads it from (src/base/index.ts) and each desktop app packages (electron-builder.base.cjs "files").
// The app icons go along: the page has them inlined, but the tray menu and the Linux app menu need the files.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const here = path.resolve(import.meta.dirname, '..');
const ui = path.dirname(
	createRequire(import.meta.url).resolve('@agoldenhub/app-store-svelte-app/package.json')
);
const built = path.join(ui, 'build');
const page = path.join(here, 'page');

if (!fs.existsSync(path.join(built, 'index.html'))) {
	console.error(
		`copy-page: ${built}/index.html is missing: build @agoldenhub/app-store-svelte-app first (turbo run build does)`
	);
	process.exit(1);
}
fs.rmSync(page, { recursive: true, force: true });
fs.cpSync(built, page, { recursive: true });
fs.cpSync(path.join(ui, 'src', 'lib', 'assets', 'apps'), path.join(page, 'apps'), {
	recursive: true
});
console.log(`copy-page: ${path.relative(here, built)} -> page/`);
