// The way in to this folder from outside it. The logic with no windows: settings, versions, where apps are, GitHub, status. Imports base/ and platform/.
// Files inside the folder import each other directly; other folders import from here.

export { APPS, adminCan, findApp, folderKey, installable, isHere, loadCatalog } from './catalog.js';
export { confirmBox } from './confirm.js';
export { events } from './events.js';
export { CHECK_EVERY, failMessage, fetchLatest, gh, ghFetch } from './github.js';
export {
	C_ROOT,
	DEFAULT_ROOT,
	defaultPath,
	exeOf,
	fileSig,
	findExe,
	findExeAnywhere,
	findSelf,
	installRoot,
	lockDown,
	selfExe
} from './locations.js';
export { clearLog, logged, readLog, ulog, ulogFile } from './log.js';
export { pageRun, refreshPage } from './page.js';
export { NOT_ELECTRON, exeBase, helperAsk, helperStart, isRunning, runningKeys } from './procs.js';
export { askClaude, readClaudeKey, saveClaudeKey } from './secret.js';
export { D, bucket, loadData, parseSettings, save, saved, saveNow } from './settings.js';
export { status } from './status.js';
export {
	forgetUsage,
	lastUsed,
	noteOpened,
	pruneUse,
	saveUsage,
	stopTracking,
	trackUse
} from './usage.js';
