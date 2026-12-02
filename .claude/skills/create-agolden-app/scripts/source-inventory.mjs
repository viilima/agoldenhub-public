#!/usr/bin/env node
// What is in an existing aGolden app's repository, so it can be rebuilt here without reading its one-file page whole.
// Usage: node .claude/skills/create-agolden-app/scripts/source-inventory.mjs <app-dir> [--split <out-dir>]
//   <app-dir>   a checkout of the app (outside this repository: it is somebody else's code, read it, never run it)
//   --split     also writes every <script> / <style> block of the page to its own file in <out-dir>, with the
//               base64 assets replaced by a short marker, so each block can be read on its own
// Prints Markdown. Reads only; nothing in <app-dir> is executed.
import fs from 'node:fs';
import path from 'node:path';

const [dir, ...rest] = process.argv.slice(2);
if (!dir || !fs.existsSync(dir)) {
	console.error('usage: source-inventory.mjs <app-dir> [--split <out-dir>]');
	process.exit(2);
}
const splitDir = rest[0] === '--split' ? rest[1] : undefined;

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', 'out', '.gradle']);
const TEXT = /\.(html?|js|cjs|mjs|ts|java|kt|xml|gradle|json|css|md|txt|yml|yaml|properties)$/i;

/** every file under `from`, as paths relative to it */
function walk(from, under = '') {
	const found = [];
	for (const entry of fs.readdirSync(path.join(from, under), { withFileTypes: true })) {
		const rel = path.join(under, entry.name);
		if (entry.isDirectory()) {
			if (!SKIP_DIRS.has(entry.name)) found.push(...walk(from, rel));
		} else if (entry.isFile()) found.push(rel);
	}
	return found;
}
const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const unique = (list) => [...new Set(list)].sort();
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const all = (text, regex, group = 1) => [...text.matchAll(regex)].map((m) => m[group]);
const out = [];
const say = (line = '') => out.push(line);

const files = walk(dir);
say(`# Inventory of ${path.basename(path.resolve(dir))}`);
say();
say(`${files.length} files. Text files by size:`);
say();
for (const rel of files
	.filter((f) => TEXT.test(f))
	.map((f) => ({ f, size: fs.statSync(path.join(dir, f)).size }))
	.sort((a, b) => b.size - a.size)
	.slice(0, 25))
	say(`- \`${rel.f}\` ${kb(rel.size)}`);

// ---- the page: one big index.html with everything inlined ----
const ASSET = /data:([a-z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)/g;
const PAGE_GLOBALS = new Set(
	'AudioContext Audio Blob Date Error Event File FileReader Image Intl JSON Math Notification Number Object Promise URL'.split(
		' '
	)
);

for (const rel of files.filter(
	(f) => /\.html?$/i.test(f) && fs.statSync(path.join(dir, f)).size > 20_000
)) {
	const raw = read(rel);
	const assets = {};
	const page = raw.replace(ASSET, (_, mime, data) => {
		const bytes = Math.floor((data.length * 3) / 4);
		(assets[mime] ??= []).push(bytes);
		return `data:${mime};base64,[${bytes} bytes left out]`;
	});
	say();
	say(`## Page: \`${rel}\``);
	say();
	say(
		`${kb(raw.length)} in the file, ${kb(page.length)} of it code and markup, the rest inlined assets:`
	);
	say();
	for (const [mime, sizes] of Object.entries(assets))
		say(`- ${sizes.length} × \`${mime}\`, ${kb(sizes.reduce((a, b) => a + b, 0))} decoded`);
	say();
	say(
		'Blocks, in page order. An id starting with `ag-` is the shell every aGolden app carries (start setup, danger zone, updates card, name bar, themes): look for its Svelte version in this repository before porting it. The others are this app.'
	);
	say();
	say('| # | Block | id | Starts at line | Size | Whose |');
	say('| - | ----- | -- | -------------- | ---- | ----- |');
	const blocks = [...page.matchAll(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/g)];
	blocks.forEach((block, index) => {
		const [, tag, attributes, body] = block;
		const id = /\bid\s*=\s*["']?([\w-]+)/.exec(attributes)?.[1] ?? '';
		say(
			`| ${index + 1} | ${tag} | ${id || '—'} | ${lineOf(page, block.index)} | ${kb(body.length)} | ${id.startsWith('ag-') ? 'shared aGolden shell' : 'this app'} |`
		);
		if (splitDir) {
			fs.mkdirSync(splitDir, { recursive: true });
			const name = `${String(index + 1).padStart(2, '0')}-${id || `line${lineOf(page, block.index)}`}.${tag === 'script' ? 'js' : 'css'}`;
			fs.writeFileSync(path.join(splitDir, name), body);
		}
	});
	if (splitDir) {
		const skeleton = page.replace(
			/<(script|style)\b([^>]*)>[\s\S]*?<\/\1>/g,
			'<$1$2>/* in its own file */</$1>'
		);
		fs.writeFileSync(path.join(splitDir, '00-markup.html'), skeleton);
		say();
		say(
			`Blocks written to \`${splitDir}\` (\`00-markup.html\` is the page without them). Read them one at a time.`
		);
	}
	const scripts = blocks
		.filter((b) => b[1] === 'script')
		.map((b) => b[3])
		.join('\n');
	const styles = blocks
		.filter((b) => b[1] === 'style')
		.map((b) => b[3])
		.join('\n');
	const set = unique(all(scripts, /\bwindow\.([A-Za-z_$][\w$]*)\s*=[^=]/g));
	const usedHostNames = unique(all(scripts, /\bwindow\.([A-Z][\w$]*)/g)).filter(
		(name) => !set.includes(name) && !PAGE_GLOBALS.has(name)
	);
	const keys = unique([
		...all(scripts, /localStorage\.(?:getItem|setItem|removeItem)\(\s*["']([^"']+)["']/g),
		...all(scripts, /["']([a-z]{2,4}\.[A-Za-z][\w.]*)["']/g).filter(
			(k) => !/\.(png|jpe?g|svg|js|css|json|html?|mp3|ogg|wav|ttf|woff2?)$/i.test(k)
		)
	]);
	say();
	say(
		`**Names the host gives the page** (read on \`window\`, never set by the page; each one is a call the new hosts must answer or the feature must drop): ${usedHostNames.map((n) => `\`${n}\``).join(', ') || 'none found'}`
	);
	say();
	say(
		`**Names the page puts on \`window\`** (some are called by the host): ${
			set
				.slice(0, 80)
				.map((n) => `\`${n}\``)
				.join(', ') || 'none found'
		}${set.length > 80 ? ` … ${set.length} in all` : ''}`
	);
	say();
	say(
		`**Probable saved-data keys** (${keys.length}; people who already use the app have these on their device, so the new page must read the same keys and shapes): ${keys.map((k) => `\`${k}\``).join(', ') || 'none found'}`
	);
	const colours = unique(all(styles, /(--[\w-]+)\s*:/g));
	say();
	say(
		`**CSS variables defined** (${colours.length}; map each to one of the thirteen in packages/svelte-components/docs/components.md, do not bring them over): ${colours
			.slice(0, 60)
			.map((c) => `\`${c}\``)
			.join(', ')}${colours.length > 60 ? ' …' : ''}`
	);
}

// ---- Android ----
const gradle = files.filter((f) => /build\.gradle(\.kts)?$/.test(f));
const manifests = files.filter((f) => f.endsWith('AndroidManifest.xml'));
const java = files.filter((f) => /\.(java|kt)$/.test(f));
if (gradle.length || manifests.length || java.length) {
	say();
	say('## Android');
	say();
	for (const rel of gradle) {
		const text = read(rel);
		for (const field of [
			'applicationId',
			'namespace',
			'versionName',
			'minSdk',
			'targetSdk',
			'compileSdk'
		]) {
			const value = new RegExp(`\\b${field}\\s*=?\\s*(.+)`).exec(text)?.[1];
			if (value) say(`- \`${rel}\`: ${field} ${value.trim()}`);
		}
	}
	for (const rel of manifests) {
		const text = read(rel);
		const permissions = unique(all(text, /uses-permission[^>]*android:name="([^"]+)"/g));
		say();
		say(
			`Permissions (${permissions.length}; each needs a feature that still uses it): ${permissions.map((p) => `\`${p.replace('android.permission.', '')}\``).join(', ')}`
		);
		say();
		for (const part of text.matchAll(
			/<(activity|service|receiver|provider)\b[^>]*android:name="([^"]+)"/g
		))
			say(`- ${part[1]}: \`${part[2]}\``);
	}
	say();
	say('| File | Lines | Class | Methods the page can call |');
	say('| ---- | ----- | ----- | ------------------------- |');
	for (const rel of java) {
		const text = read(rel);
		const cls = /class\s+(\w+)(?:\s+extends\s+([\w.]+))?/.exec(text);
		const methods = all(text, /@JavascriptInterface\s+public\s+[\w<>[\]]+\s+(\w+)\s*\(/g);
		say(
			`| \`${rel}\` | ${text.split('\n').length} | ${cls ? `${cls[1]}${cls[2] ? ` (extends ${cls[2]})` : ''}` : '?'} | ${methods.join(', ') || '—'} |`
		);
	}
	const bridges = unique(
		java.flatMap((rel) => all(read(rel), /addJavascriptInterface\([^,]+,\s*"([^"]+)"/g))
	);
	say();
	say(
		`Objects injected into the page: ${bridges.map((b) => `\`window.${b}\``).join(', ') || 'none'}`
	);
}

// ---- desktop (Electron) ----
const packages = files.filter((f) => path.basename(f) === 'package.json');
for (const rel of packages) {
	let pkg;
	try {
		pkg = JSON.parse(read(rel));
	} catch {
		continue;
	}
	const electron = pkg.devDependencies?.electron ?? pkg.dependencies?.electron;
	if (!electron) continue;
	const folder = path.dirname(rel);
	say();
	say(`## Desktop: \`${folder}\``);
	say();
	say(
		`name \`${pkg.name}\`, productName \`${pkg.productName}\`, appId \`${pkg.build?.appId}\`, electron ${electron}, runtime dependencies: ${Object.keys(pkg.dependencies ?? {}).join(', ') || 'none'}`
	);
	say();
	say('| File | Lines | IPC channels handled | Exposed to the page |');
	say('| ---- | ----- | -------------------- | ------------------- |');
	for (const file of files.filter((f) => path.dirname(f) === folder && /\.(c|m)?js$/.test(f))) {
		const text = read(file);
		const channels = unique(all(text, /ipcMain\.(?:handle|on)\(\s*["']([^"']+)["']/g));
		const exposed = unique(all(text, /exposeInMainWorld\(\s*["']([^"']+)["']/g));
		say(
			`| \`${file}\` | ${text.split('\n').length} | ${channels.join(', ') || '—'} | ${exposed.map((e) => `window.${e}`).join(', ') || '—'} |`
		);
	}
}

// ---- licences that travel with the assets ----
const licences = files.filter((f) => /licen[sc]e|notice|copying/i.test(path.basename(f)));
say();
say('## Licences');
say();
say(
	licences.length
		? `${licences.map((l) => `\`${l}\``).join(', ')}: an asset (font, sound, image) may be brought over only together with its licence file.`
		: 'No licence files found: ask the owner before bringing any font, sound or image over.'
);

console.log(out.join('\n'));
