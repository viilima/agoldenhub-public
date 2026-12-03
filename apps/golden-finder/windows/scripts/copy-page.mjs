// Copies the built page from ../svelte-app (@agoldenhub/golden-finder-svelte-app, built first by turbo: "dependsOn":
// ["^build"]) into page/, the folder src/main.ts loads it from and electron-builder packs.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const here = path.resolve(import.meta.dirname, '..');
const app = path.dirname(
	createRequire(import.meta.url).resolve('@agoldenhub/golden-finder-svelte-app/package.json')
);
const built = path.join(app, 'build');
const page = path.join(here, 'page');

if (!fs.existsSync(path.join(built, 'index.html'))) {
	console.error(
		`copy-page: ${built}/index.html is missing: build the svelte-app first (turbo run build does)`
	);
	process.exit(1);
}
fs.rmSync(page, { recursive: true, force: true });
fs.cpSync(built, page, { recursive: true });
console.log(`copy-page: ${path.relative(here, built)} -> page/`);
