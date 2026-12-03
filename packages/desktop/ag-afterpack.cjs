/* Build time only (electron-builder "afterPack"): writes resources\app-files.json, the exact list of the
 * files a Windows build ships with (relative path, size in bytes, SHA-256) and its folders. Danger zone → Uninstall in an
 * unzipped copy deletes exactly those (same name, same size, same SHA-256), never anything matched by a pattern.
 * Every Windows build uses it: afterPack, exported by electron-builder.base.cjs. Not used by an app when it runs. */
'use strict';
const fs = require('fs'),
	path = require('path'),
	crypto = require('crypto');
const LIST = 'resources/app-files.json';
/** @param {import('electron-builder').AfterPackContext} ctx */
module.exports = async function (ctx) {
	if (ctx.electronPlatformName !== 'win32') return;
	const root = ctx.appOutDir,
		files = [],
		dirs = [];
	(function walk(rel) {
		for (const n of fs.readdirSync(path.join(root, rel))) {
			const r = rel ? `${rel}/${n}` : n,
				st = fs.statSync(path.join(root, r));
			if (st.isDirectory()) {
				dirs.push(r);
				walk(r);
			} else if (r !== LIST)
				files.push([
					r,
					st.size,
					crypto
						.createHash('sha256')
						.update(fs.readFileSync(path.join(root, r)))
						.digest('hex')
				]);
		}
	})('');
	const exe = `${ctx.packager.appInfo.productFilename}.exe`;
	fs.writeFileSync(path.join(root, LIST), JSON.stringify({ exe, files, dirs }, null, 1));
	console.log(`  • app-files.json: ${files.length} files, ${dirs.length} folders`);
};
