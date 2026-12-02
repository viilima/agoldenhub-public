/* Builds the helper program (native/aghelper.exe) from its source, helper/AgHelper.cs, with the C# compiler that comes
 * with Windows (.NET Framework 4). Run from apps/app-store/windows: npm run helper
 * (Windows' paths are passed as they are: the old compiler misreads a "/" inside a file path as the start of an option.) */
const path = require('path'),
	fs = require('fs');
const root = path.join(__dirname, '..'),
	csc = path.join(
		process.env.WINDIR || 'C:\\Windows',
		'Microsoft.NET',
		'Framework64',
		'v4.0.30319',
		'csc.exe'
	);
fs.mkdirSync(path.join(root, 'native'), { recursive: true });
require('child_process').execFileSync(
	csc,
	[
		'/nologo',
		'/optimize',
		'/target:winexe',
		'/platform:x64',
		`/out:${path.join(root, 'native', 'aghelper.exe')}`,
		'/r:System.Windows.Forms.dll',
		path.join(__dirname, 'AgHelper.cs')
	],
	{ stdio: 'inherit' }
);
if (!fs.existsSync(path.join(root, 'native', 'aghelper.exe'))) {
	console.error("helper: aghelper.exe wasn't made");
	process.exit(1);
}
console.log('helper built from helper/AgHelper.cs');
