/* aGolden kit: this app's OWN file (the portable .exe you run on Windows, the AppImage on Linux).
 * The portable .exe and the AppImage tell the program inside where they are through settings in its environment
 * (PORTABLE_EXECUTABLE_FILE / APPIMAGE …). A program started BY such an app inherits those settings, so an app opened
 * from another app saw that app's file as its own (its Uninstall, updates and pop-ups pointed at the other app's file).
 *   - portable() / appimage() / file(): the setting only when it really is this app's own (checked), else ""
 *   - clean(): call at the very top of main.js: keeps this app's own values here, and removes them from the
 *     environment, so nothing this app starts (Open, shell.openPath, spawn…) can inherit them
 * Copy next to main.js; the other shared files (danger.js, single.js, tray.js) use it. */
"use strict";
const fs = require("fs"), path = require("path");
const KEYS = ["PORTABLE_EXECUTABLE_FILE", "PORTABLE_EXECUTABLE_DIR", "PORTABLE_EXECUTABLE_APP_FILENAME", "APPIMAGE", "APPDIR", "ARGV0", "OWD"];
const saved = {}; for (const k of KEYS) saved[k] = process.env[k] || "";      // read once, when this file is first loaded
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
function ownNames() {
  const n = [path.basename(process.execPath).replace(/\.exe$/i, "").toLowerCase()];
  try { const p = require(path.join(require("electron").app.getAppPath(), "package.json")); if (p.name) n.push(String(p.name).toLowerCase()); if (p.productName) n.push(String(p.productName).toLowerCase()); } catch {}
  return n;
}
// Windows: the portable launcher names the program it unpacked (PORTABLE_EXECUTABLE_APP_FILENAME); another app's doesn't match ours
exports.portable = () => {
  if (process.platform !== "win32") return "";
  const f = saved.PORTABLE_EXECUTABLE_FILE, n = saved.PORTABLE_EXECUTABLE_APP_FILENAME.toLowerCase();
  if (!f || !n || !ownNames().includes(n) || !isFile(f)) return "";
  return f;
};
// Linux: the AppImage's own files are mounted at APPDIR; this program has to run from inside it
exports.appimage = () => {
  if (process.platform !== "linux") return "";
  const f = saved.APPIMAGE, d = saved.APPDIR;
  if (!f || !d || !path.resolve(process.execPath).startsWith(path.resolve(d) + path.sep) || !isFile(f)) return "";
  return f;
};
exports.file = () => exports.portable() || exports.appimage();
exports.dir = () => { const f = exports.file(); return f ? path.dirname(f) : ""; };
exports.clean = () => { for (const k of KEYS) delete process.env[k]; };
