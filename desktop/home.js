/* Shared file: kept the same in every app that uses it (one source, copied out to each). */
/* Where an aGolden app keeps everything: C:\Users\<you>\aGolden\<app> on Windows, ~/aGolden/<app> on Linux.
 *   <app>\Settings   the app's settings, and the caches and logs Windows/Linux apps keep beside them
 *   <app>\Files      what the app saves for you (unless you picked another folder in Settings)
 *   <app>\bin        helper programs it needs (copied there from the app and checked before each start)
 * Nothing depends on where the .exe / .AppImage itself sits: it runs from any folder and can be moved any time.
 * <app> is the app's plain name (aGoldenNoise), the same for every copy; a test copy keeps "… Test".
 * The first time, the settings folder the app used before (%APPDATA%\<name> on Windows, ~/.config/<name> on Linux) is
 * copied here, the copy is checked file by file, and only then is the old folder removed. If anything goes wrong the
 * old folder stays and is used for this run, and the move is tried again next time.
 *   require("./home").setup();      at the very top of main.js, right after require("electron"), before single.js */
"use strict";
const { app } = require("electron");
const fs = require("fs"), path = require("path"), os = require("os");

// rebuilt by Chromium by itself, and the lock files of the copy that was running: not copied
const SKIP = new Set(["Cache", "Code Cache", "GPUCache", "DawnCache", "DawnGraphiteCache", "DawnWebGPUCache", "GrShaderCache", "ShaderCache", "Crashpad",
  "SingletonLock", "SingletonCookie", "SingletonSocket", "lockfile", "LOCK", "running.json"]);
const NOTE = "moved-from.txt";

let root = "";
/** The app's own name for its folder: the plain name, the same for your own copy and any other copy (a test copy keeps "Test") */
function appName() { return app.getName().replace(/ Private$/, ""); }
/** C:\Users\<you>\aGolden (or Documents\aGolden when that can't be made), ~/aGolden on Linux */
function base() {
  const c = path.join(os.homedir(), "aGolden");
  if (process.platform !== "win32") return c;
  try { fs.mkdirSync(c, { recursive: true }); fs.accessSync(c, fs.constants.W_OK); return c; } catch {}
  try { return path.join(app.getPath("documents"), "aGolden"); } catch { return c; }
}
/** C:\Users\<you>\aGolden\<app> */
function dir() { return root || (root = path.join(base(), appName())); }
const sub = (n) => path.join(dir(), n);

// every file under a folder (relative path → size), the skipped ones left out
function list(d) {
  const out = new Map();
  (function walk(p, rel) {
    let es = []; try { es = fs.readdirSync(p, { withFileTypes: true }); } catch { return; }
    for (const e of es) {
      if (SKIP.has(e.name)) continue;
      const q = path.join(p, e.name), r = rel ? rel + "/" + e.name : e.name;
      if (e.isDirectory()) walk(q, r); else if (e.isFile()) { try { out.set(r, fs.statSync(q).size); } catch {} }
    }
  })(d, "");
  return out;
}
function oldPlaces() {
  const names = [app.getName()];                     // "aGoldenX Private" / "aGoldenX" / "aGoldenX Test"
  try { return names.map((n) => path.join(app.getPath("appData"), n)); } catch { return []; }   // %APPDATA% on Windows, ~/.config on Linux
}
const empty = (d) => { try { return !fs.readdirSync(d).some((n) => n !== NOTE && !SKIP.has(n)); } catch { return true; } };

exports.setup = function () {
  if (!["win32", "linux"].includes(process.platform)) return "";
  const now = sub("Settings");
  let use = now;
  try {
    fs.mkdirSync(now, { recursive: true });
    for (const old of oldPlaces()) {
      if (path.resolve(old).toLowerCase() === path.resolve(now).toLowerCase() || !fs.existsSync(old) || empty(old)) continue;
      if (!empty(now) || fs.existsSync(path.join(now, NOTE))) continue;          // already moved once (the old folder is left as it is)
      try {
        fs.cpSync(old, now, { recursive: true, force: true, preserveTimestamps: true, filter: (src) => !SKIP.has(path.basename(src)) });
        const a = list(old), b = list(now);
        const good = [...a].every(([f, size]) => b.get(f) === size);
        if (!good) throw new Error("the copy didn't match");
        fs.writeFileSync(path.join(now, NOTE), "Moved here from " + old + " on " + new Date().toISOString() + "\r\n");
        try { fs.rmSync(old, { recursive: true, force: true, maxRetries: 3 }); } catch {}     // only after a good copy
      } catch (e) {
        use = old;                                    // the old folder keeps working for this run; tried again next start
      }
    }
  } catch { use = ""; }
  if (use) { try { app.setPath("userData", use); } catch {} }
  return use;
};
exports.dir = dir;                // C:\Users\<you>\aGolden\<app>
exports.base = base;              // C:\Users\<you>\aGolden
exports.name = appName;
exports.files = () => sub("Files");
exports.bin = () => sub("bin");

/* A helper program the app carries (inside its own files) is run from <app>\bin, never from Temp: copied there when
 * missing or different, and checked against the SHA-256 the build wrote next to it (<name>.sha256) before every start.
 * Gives the path to run, or "" (missing, or the check failed: nothing is run).
 *   const exe = require("./home").helper("native/aghelper.exe") */
exports.helper = function (rel) {
  try {
    const crypto = require("crypto"), hash = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
    const packed = app.isPackaged ? path.join(process.resourcesPath, rel) : path.join(__dirname, rel);
    if (!fs.existsSync(packed)) return "";
    let want = ""; try { want = fs.readFileSync(packed + ".sha256", "utf8").trim().toLowerCase().slice(0, 64); } catch {}
    if (!want) want = hash(packed);                    // no hash written by the build: the one inside the app itself
    if (!app.isPackaged) return hash(packed) === want ? packed : "";
    const dest = path.join(sub("bin"), path.basename(rel));
    let ok = false; try { ok = hash(dest) === want; } catch {}
    if (!ok) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(packed, dest); ok = hash(dest) === want; }
    return ok ? dest : "";
  } catch { return ""; }
};

/* Secrets (API keys, sign-in tokens, passwords): never written in plain text. Kept in <app>\Settings\vault.json, each one
 * encrypted by the system for this user (Windows: DPAPI, through Electron's safeStorage; Linux: the system keyring).
 * When the system can't encrypt (a Linux without a keyring), a secret is kept for this run only and not written at all.
 * The page reads and writes them through window.agVault (preload: ipcRenderer.sendSync("ag-vault", ...)). */
let vault = null, memOnly = {};
const vaultFile = () => path.join(app.getPath("userData"), "vault.json");
function canEncrypt() { try { return require("electron").safeStorage.isEncryptionAvailable(); } catch { return false; } }
function vaultLoad() { if (vault) return vault; try { vault = JSON.parse(fs.readFileSync(vaultFile(), "utf8")) || {}; } catch { vault = {}; } return vault; }
function vaultGet(k) {
  k = String(k); if (k in memOnly) return memOnly[k];
  const v = vaultLoad()[k]; if (typeof v !== "string" || !canEncrypt()) return null;
  try { return require("electron").safeStorage.decryptString(Buffer.from(v, "base64")); } catch { return null; }
}
function vaultSet(k, v) {
  k = String(k); vaultLoad();
  if (v == null || v === "") { delete vault[k]; delete memOnly[k]; }
  else if (!canEncrypt()) { memOnly[k] = String(v); delete vault[k]; }
  else { vault[k] = require("electron").safeStorage.encryptString(String(v)).toString("base64"); delete memOnly[k]; }
  try { fs.mkdirSync(path.dirname(vaultFile()), { recursive: true }); fs.writeFileSync(vaultFile(), JSON.stringify(vault)); } catch { return false; }
  return true;
}
try {
  require("electron").ipcMain.on("ag-vault", (e, op, k, v) => {
    try { e.returnValue = op === "get" ? vaultGet(k) : op === "set" ? vaultSet(k, v) : op === "safe" ? canEncrypt() : null; } catch { e.returnValue = null; }
  });
} catch {}
exports.vaultGet = vaultGet;
exports.vaultSet = vaultSet;

