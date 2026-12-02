// `npm run build`: compiles the inlang project (project.inlang + messages/) into src/paraglide/ with Paraglide JS: one
// module per message (so each page keeps only the words it uses), the runtime, and their .d.ts. The message-format
// plugin comes from node_modules (`providePlugins`, `modules: []` in settings.json), so nothing is fetched from a CDN
// and a clean checkout builds offline. The output is generated: git-ignored, never edited by hand.
import fs from 'node:fs';
import path from 'node:path';
import { compileProject } from '@inlang/paraglide-js';
import messageFormat from '@inlang/plugin-message-format';
import { loadProjectFromDirectory } from '@inlang/sdk';

const root = path.join(import.meta.dirname, '..');
const outdir = path.join(root, 'src', 'paraglide');

const project = await loadProjectFromDirectory({
	path: path.join(root, 'project.inlang'),
	fs,
	providePlugins: [messageFormat]
});

const errors = await project.errors.get();
if (errors.length > 0) {
	for (const error of errors) console.error(error);
	process.exit(1);
}

const output = await compileProject({
	project,
	compilerOptions: {
		// the user's choice (custom-saved, defined in src/index.ts), else the system's language, else English
		strategy: ['custom-saved', 'preferredLanguage', 'baseLocale'],
		outputStructure: 'message-modules',
		emitTsDeclarations: true
	}
});
await project.close();

fs.rmSync(outdir, { recursive: true, force: true });
for (const [file, content] of Object.entries(output)) {
	const target = path.join(outdir, file);
	fs.mkdirSync(path.dirname(target), { recursive: true });
	fs.writeFileSync(target, content);
}
console.log(`paraglide: ${String(Object.keys(output).length)} files in src/paraglide`);
