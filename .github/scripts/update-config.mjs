// Writes <app folder>/update-config.json, the GitHub token a desktop build carries for its update checks
// ({"token": UPDATE_TOKEN, or "" without it}). Run by .github/workflows/release.yml before each desktop build
// (the .exe and the AppImage); see packages/desktop/docs/packaging.md#releases.
//
//   node .github/scripts/update-config.mjs <app folder>      e.g. apps/app-store/windows
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir] = process.argv.slice(2);
if (!dir) {
	console.error('usage: node update-config.mjs <app folder>');
	process.exit(2);
}
writeFileSync(
	join(dir, 'update-config.json'),
	JSON.stringify({ token: process.env.UPDATE_TOKEN || '' })
);
