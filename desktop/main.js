// aGoldenHub for Windows: every aGolden app in one window, the version installed on this PC, the newest version
// on GitHub, one-click install / update, and a Windows notification when something has an update.
// The screen is web/index.html (shared with the Android app); this file is the Windows side of it.
// this app's own portable/AppImage settings: kept (checked) in self.js, removed from the environment so nothing it
// starts (apps it opens, tools, games) takes this app's file for its own
require("./self").clean();
const { app, BrowserWindow, WebContentsView, session, ipcMain, shell, Notification, Tray, Menu, dialog, nativeImage, safeStorage } = require("electron");
require("electron").app.on("session-created", (s) => { try { s.setSpellCheckerEnabled(false); s.setSpellCheckerLanguages([]); } catch (e) {} });   // no spelling dictionary downloaded from Google when the app opens
require("./home").setup();      // everything in C:\Users\<you>\aGolden\<app> (Settings, Files, bin), wherever the .exe is; the old settings folder is moved there once

// Ctrl + / Ctrl - / Ctrl 0 change the text size (each aGolden page handles it), instead of Electron's own zoom
app.on("web-contents-created", (_e, wc) => {
  wc.on("before-input-event", (e, i) => {
    if (i.type === "keyDown" && (i.control || i.meta) && !i.alt && ["+", "=", "-", "_", "0"].includes(i.key)) {
      e.preventDefault();
      wc.executeJavaScript(`window.agTextSize && agTextSize.key(${JSON.stringify(i.key)})`).catch(() => {});
    }
  });
});

const net = require("net");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile, spawn } = require("child_process");
const { APPS, EXTRAS } = require("./catalog");
/* Linux: the same window and the same steps, with each app's AppImage in place of its exe (lnx.js does the Linux side).
   Each app keeps the systems it has (for the "Windows and Android only" label); a.win then means "the file for this
   computer", so the rest of this file works unchanged for both. Apps without a Linux version show as not available. */
const LNX = process.platform === "linux";
const lnx = LNX ? require("./lnx") : null;
const OSN = LNX ? "Linux" : "Windows";
for (const a of APPS) {
  a.on = [a.win && "Windows", a.linux && "Linux", a.android && "Android"].filter(Boolean);
  if (LNX) a.win = a.linux && a.source !== "self" ? { exe: a.linux.file, folder: a.linux.data, data: a.linux.data, home: a.linux.home } : null;
}

const OWNER = "SirGoldenTaco";
const CHECK_EVERY = 3 * 3600 * 1000;
let token = "";
try { token = JSON.parse(fs.readFileSync(path.join(__dirname, "update-config.json"), "utf8")).token || ""; } catch {}

// started by "Move to its own folder" from the copy it replaces: wait (20 s at most) until that copy has closed, so it
// isn't found "already open"; that copy's .exe is deleted once this one runs (cleanAfterMove)
{
  const i = process.argv.findIndex((x) => /^--wait-pid=\d+$/.test(x)), pid = i >= 0 ? Number(process.argv[i].slice(11)) : 0;
  const nap = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { } };
  for (let t = 0; pid && pid !== process.pid && t < 80; t++) { try { process.kill(pid, 0); } catch (e) { if (e.code !== "EPERM") break; } nap(250); }
}
if (!require("./single").claim(app, "aGoldenHub")) return;      // one copy at a time: a second one offers to show or force-close the open one
app.setAppUserModelId("ca.sirgoldentaco.agoldenhub.public");

let win = null, tray = null, quitting = false;
const startHidden = process.argv.includes("--hidden");
const selfExe = (LNX ? require("./self").appimage() : require("./self").portable()) || "";

/* ------------------------------------------------------------------ saved settings */
const dataFile = () => path.join(app.getPath("userData"), "hub.json");
let D = { notify: false, useTrack: false, shortcut: false, startup: false, paths: {}, latest: {}, checkedAt: 0, notified: {}, installedVer: {} };
function loadData() { try { D = Object.assign(D, JSON.parse(fs.readFileSync(dataFile(), "utf8"))); } catch {} }
function save() { try { fs.mkdirSync(path.dirname(dataFile()), { recursive: true }); fs.writeFileSync(dataFile(), JSON.stringify(D)); } catch {} }

/* ------------------------------------------------------------------ versions */
const nums = (v) => String(v || "").replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
function cmp(a, b) { const x = nums(a), y = nums(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1; return 0; }
const tidy = (v) => { const p = String(v || "").trim().split("."); while (p.length > 2 && p[p.length - 1] === "0") p.pop(); return p.join("."); };

/* Each app's exe, or a copy of it found elsewhere. exeOf(a): the exe name of whichever copy is on this PC (for "is it open", stop, force close). */
// The file a release offers for this computer: the app's exe, or (Windows, a.win.zip) a zip of its whole folder
const assetOf = (a) => !a.win ? "" : !LNX && a.win.zip ? a.win.zip : a.win.exe;
const exeOf = (a) => { const p = findExe(a); return p ? path.basename(p) : a.win.exe; };
const born = () => Infinity, RENAMED = 0;
const isOld = () => false;                                    // there are no older copies to move from
/* Where apps are installed (Windows): Settings → Install new apps in (D.installDir), or this Windows account's own
   C:\Users\<you>\aGolden (made when the first app goes in; if it can't be made, the usual per-user folder
   %LOCALAPPDATA%\Programs). Each app gets its own folder there, C:\Users\<you>\aGolden\<app>\<app>.exe, and keeps its
   saved files beside it in ...\<app>\Files. Each account on a shared PC has its own (only that account can open it, like
   the rest of its user folder). Apps already installed elsewhere (C:\aGolden\<app> or %LOCALAPPDATA%\Programs\<app>,
   from before) stay and are updated where they are. */
const LEGACY = () => path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "Programs");
const C_ROOT = () => path.join((process.env.SystemDrive || "C:") + "\\", "aGolden");          // the place before (kept for apps already there)
const DEFAULT_ROOT = () => path.join(os.homedir(), "aGolden");
// a new, empty folder you pick right in a drive (D:\aGolden) would let every account on the PC change the apps in it:
// only this account, SYSTEM and the administrators keep access (Windows' own icacls; nothing inherited from the drive)
function lockDown(d) {
  try { const who = (process.env.USERDOMAIN ? process.env.USERDOMAIN + "\\" : "") + process.env.USERNAME;
    require("child_process").execFileSync(path.join(process.env.SystemRoot || "C:\\Windows", "System32", "icacls.exe"),
      [d, "/inheritance:r", "/grant:r", who + ":(OI)(CI)F", "*S-1-5-18:(OI)(CI)F", "*S-1-5-32-544:(OI)(CI)F"], { windowsHide: true, timeout: 15000, stdio: "ignore" });
  } catch (e) { alogSafe("couldn't lock " + d + ": " + e.message); }
}
let rootOk = null;
function installRoot(make) {
  if (D.installDir) return D.installDir;
  const c = DEFAULT_ROOT();
  if (rootOk === null || (make && !rootOk)) {
    try { if (fs.statSync(c).isDirectory()) { fs.accessSync(c, fs.constants.W_OK); rootOk = true; } } catch (e) { rootOk = e.code === "ENOENT" ? null : false; }
    if (rootOk === null && make) { try { fs.mkdirSync(c); fs.accessSync(c, fs.constants.W_OK); rootOk = true; } catch { rootOk = false; } }
  }
  return rootOk === false ? path.join(app.getPath("documents"), "aGolden") : c;      // never the hidden Programs folder
}
const legacyPath = (a) => LNX || a.win.service ? "" : path.join(LEGACY(), a.win.folder, a.win.exe);
const cRootPath = (a) => LNX || a.win.service ? "" : path.join(C_ROOT(), a.win.folder, a.win.exe);      // installed in C:\aGolden before
// a new install goes in the app's own folder, C:\Users\<you>\aGolden\<app> (the same folder where the app keeps its
// Settings, Files and bin); one already installed is updated where it is
const defaultPath = (a) => LNX ? path.join(lnx.APPS_DIR, a.win.exe) : a.win.service ? path.join(process.env.ProgramFiles || "C:\\Program Files", a.win.folder, a.win.exe)
  : path.join(installRoot(), a.name, a.win.exe);
const prevPath = (a) => LNX || a.win.service || a.win.folder === a.name ? "" : path.join(installRoot(), a.win.folder, a.win.exe);      // where it went before

/** Where is this app's exe on this PC? The place you picked, the usual place, or Desktop / Downloads / Documents
 *  (and their folders one level down). Those three folders used to be listed again for every app on every refresh,
 *  which froze the window while Windows read them; now they're read once (in the background) and kept for 5 minutes. */
let scan = { at: 0, map: null, busy: null };
async function scanFolders() {
  if (scan.map && Date.now() - scan.at < 5 * 60000) return scan.map;
  if (scan.busy) return scan.busy;
  scan.busy = (async () => {
    const want = new Set(APPS.filter((a) => a.win).flatMap((a) => [a.win.exe].map((x) => x.toLowerCase()))), map = {};
    const look = async (dir, deeper) => {
      let list; try { list = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
      const subs = [];
      for (const d of list) {
        const n = d.name.toLowerCase();
        if (d.isFile() && want.has(n) && !map[n]) map[n] = path.join(dir, d.name);
        else if (deeper && d.isDirectory()) subs.push(path.join(dir, d.name));
      }
      await Promise.all(subs.map((x) => look(x, false)));
    };
    await Promise.all([app.getPath("desktop"), app.getPath("downloads"), app.getPath("documents")].map((b) => look(b, true)));
    scan = { at: Date.now(), map, busy: null };
    return map;
  })();
  return scan.busy;
}
const fileSig = (p) => { try { const st = fs.statSync(p); return st.size + ":" + Math.round(st.mtimeMs); } catch { return ""; } };
const isFile = async (p) => { try { return !!p && (await fs.promises.stat(p)).isFile(); } catch { return false; } };
async function findExeAsync(a) {
  if (a.key === "hub" && selfExe) return selfExe;
  for (const p of [D.paths[a.key], defaultPath(a), prevPath(a), cRootPath(a), legacyPath(a)]) if (await isFile(p) && !isOld(a, p)) return p;
  const m = await scanFolders(), p = m[a.win.exe.toLowerCase()];
  if (p && (await isFile(p))) return p;
  return "";
}
/** Same, without waiting (install / open / uninstall): the picked or usual place, else what the last scan found. */
function findExe(a) {
  if (a.key === "hub" && selfExe) return selfExe;
  for (const p of [D.paths[a.key], defaultPath(a), prevPath(a), cRootPath(a), legacyPath(a), scan.map && scan.map[a.win.exe.toLowerCase()]]) { try { if (p && !isOld(a, p) && fs.statSync(p).isFile()) return p; } catch {} }
  return "";
}

/* ------------------------------------------------------------------ the helper program (no PowerShell)
 * Windows questions go to native\aghelper.exe (kit helper/AgHelper.cs, built by this app's own GitHub build): one
 * small program with no window that runs nothing else. It answers in a few milliseconds:
 *   ps -> the names of every running program    fg -> the program whose window is in front
 *   front|<name> -> brings that app's window forward    ver|<path> -> the version stamped into that exe
 * If it isn't there, tasklist answers "ps", and the rest goes without (no version shown, no use tracking). */
const AH = require("./aghelper");
const helper = { get ready() { return AH.ready(); }, get fails() { return AH.available() ? 0 : 99; } };
const helperStart = () => AH.start();
const helperAsk = (cmd, ms) => AH.ask(cmd, ms);
/** Names of every running program (lower case, no ".exe"). Through the helper, else one tasklist. Shared for 1.5 s. */
let procsAt = 0, procsBusy = null, procsLast = null;
function procNames(fresh) {
  if (!fresh && procsLast && Date.now() - procsAt < 1500) return Promise.resolve(procsLast);
  if (LNX) { procsLast = lnx.names(); procsAt = Date.now(); return Promise.resolve(procsLast); }      // read straight from /proc (a few ms)
  if (procsBusy) return procsBusy;
  procsBusy = (async () => {
    let set = null;
    const ans = await helperAsk("ps", 3000);
    if (ans) set = new Set(ans.split("|").map((n) => n.toLowerCase()).filter(Boolean));
    if (!set || !set.size) set = await new Promise((resolve) => {
      execFile("tasklist.exe", ["/FO", "CSV", "/NH"], { windowsHide: true, timeout: 15000, maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
        if (err) return resolve(null);
        resolve(new Set(String(out || "").split(/\r?\n/).map((l) => (l.match(/^"([^"]+)"/) || [])[1]).filter(Boolean).map((n) => n.toLowerCase().replace(/\.exe$/, ""))));
      });
    });
    if (set) { procsLast = set; procsAt = Date.now(); }
    procsBusy = null;
    return set || new Set();
  })();
  return procsBusy;
}
const ADMIN_CAN = require("./admincan"), adminCan = (k) => (Array.isArray(ADMIN_CAN[k]) ? ADMIN_CAN[k] : []);     // what an app can do only as administrator
const NOT_ELECTRON = new Set([]);     // these don't answer a second launch by showing themselves
const exeBase = (exeName) => String(exeName || "").toLowerCase().replace(/\.(exe|appimage)$/, "");

/** The version number stamped into each exe file. Kept per file (path + size + date), so the helper is only asked when
 *  an exe actually changed. */
async function fileVersions(paths) {
  D.verCache = D.verCache || {};
  const out = {}, todo = [], sig = {};
  await Promise.all(paths.map(async (p) => {
    try { const st = await fs.promises.stat(p); sig[p] = st.size + ":" + Math.round(st.mtimeMs); } catch { return; }
    const c = D.verCache[p];
    if (c && c.sig === sig[p] && c.v) out[p] = c.v; else todo.push(p);
  }));
  if (todo.length) {
    const got = await psVersions(todo);
    for (const p of todo) if (got[p]) { out[p] = got[p]; D.verCache[p] = { sig: sig[p], v: got[p] }; }
    save();
  }
  return out;
}
async function psVersions(paths) {
  if (!paths.length || LNX) return {};             // an AppImage has no version stamped in it: the one aGoldenHub installed is used
  const res = {};
  for (const p of paths) { const v = /[\r\n|]/.test(p) ? null : await helperAsk("ver|" + p, 4000); if (v && /^\d+\.\d+\.\d+$/.test(v.trim())) res[p] = v.trim(); }
  return res;
}


/* ------------------------------------------------------------------ GitHub: newest version of each app */
const gh = (accept) => ({ Accept: accept, ...(token ? { Authorization: "Bearer " + token } : {}), "User-Agent": "aGoldenHub-" + OSN, "X-GitHub-Api-Version": "2022-11-28" });
let latestBusy = null;
function fetchLatest() { return latestBusy || (latestBusy = fetchLatestNow().finally(() => { latestBusy = null; })); }
async function fetchLatestNow() {
  await Promise.all(APPS.filter((a) => a.source !== "self").map(async (a) => {
    try {
      // a slow or dropped answer is asked for once more before this app is marked "couldn't reach GitHub"
      // "If-None-Match": when nothing changed GitHub answers 304 with no body (faster, and doesn't use up the hourly limit)
      const prev = D.latest[a.key] || {};
      const ask = () => fetch(`https://api.github.com/repos/${OWNER}/${a.repo}/releases/latest`, { headers: Object.assign(gh("application/vnd.github+json"), prev.etag && prev.version && prev.url && a.win && prev.asset === assetOf(a) && prev.sha !== undefined ? { "If-None-Match": prev.etag } : {}), signal: AbortSignal.timeout(15000) });
      let res;
      try { res = await ask(); if (res.status >= 500 || res.status === 429) throw new TypeError("retry"); }
      catch (e) { if (e.name !== "TimeoutError" && e.name !== "TypeError") throw e; await new Promise((r) => setTimeout(r, 1200)); res = await ask(); }
      if (res.status === 304) { D.latest[a.key] = Object.assign({}, prev, { at: Date.now() }); delete D.latest[a.key].error; return; }
      if (!res.ok) throw new Error(res.status === 404 || res.status === 401 || res.status === 403 ? "GitHub couldn't find this app's releases." : "GitHub answered " + res.status);
      const rel = await res.json();
      const asset = a.win && (rel.assets || []).find((x) => x.name === assetOf(a));
      // asset: which file name this answer was for. The answer GitHub said was unchanged ("304") was reused even after the
      // apps' Windows file names changed, so it kept "no Windows file" for the new names: it's only reused for the same name now.
      D.latest[a.key] = { version: String(rel.tag_name || "").replace(/^v/, ""), url: asset ? asset.url : "", size: asset ? asset.size : 0, sha: asset && asset.digest ? String(asset.digest).replace(/^sha256:/, "").toLowerCase() : "", at: Date.now(), etag: res.headers.get("etag") || "", asset: assetOf(a) };
    } catch (e) {
      D.latest[a.key] = Object.assign({}, D.latest[a.key], { error: e.name === "TimeoutError" || e.name === "TypeError" ? "Couldn't reach GitHub." : e.message });
      return;
    }
    delete D.latest[a.key].error;
  }));
  D.checkedAt = Date.now();
  save();
}

/* Everything below is asked at the same time (GitHub, the exe files, which apps are open), and a refresh asked for
   while one is already running (window focus, tray, the page) shares that one instead of starting another. */
let statusBusy = null, statusFreshBusy = null, staleAskedAt = 0;
function status(fresh) {
  if (fresh) return statusFreshBusy || (statusFreshBusy = statusNow(true).finally(() => { statusFreshBusy = null; }));
  return statusFreshBusy || statusBusy || (statusBusy = statusNow(false).finally(() => { statusBusy = null; }));
}
async function statusNow(fresh) {
  // also when an app was just added to the list and GitHub hasn't been asked about it yet (otherwise it shows no Install button)
  if (fresh) scan.at = 0;                     // Check for updates also looks in Desktop / Downloads / Documents again
  // "Check for updates" waits for GitHub. Any other look shows what's on this PC right away; if GitHub's answers are
  // old they're asked for in the background and the page is told when they're in (it used to wait up to 15 s for them).
  const stale = Date.now() - D.checkedAt > CHECK_EVERY || APPS.some((a) => a.source !== "self" && !D.latest[a.key]);
  let gitHub = null;
  if (fresh) gitHub = fetchLatest();
  else if (D.notify && stale && !latestBusy && Date.now() - staleAskedAt > 60000) {
    staleAskedAt = Date.now();
    fetchLatest().then(() => { if (win && !win.isDestroyed()) win.webContents.executeJavaScript("window.hubRefresh&&window.hubRefresh()").catch(() => {}); }).catch(() => {});
  }
  const running = runningKeys();
  const found = {};
  await Promise.all(APPS.filter((a) => a.win).map(async (a) => { found[a.key] = await findExeAsync(a); }));
  exeKeys(found);
  const [vers, ab, runList] = await Promise.all([fileVersions(Object.values(found).filter(Boolean)), "", running, gitHub]);
  const run = new Set(runList);
  const apps = APPS.map((a) => {
    const L = D.latest[a.key] || {};
    const p = a.win ? found[a.key] : "";
    let version = "";
    if (p) {
      version = a.key === "hub" ? app.getVersion() : vers[p] || "";
      if (!version || /^0(\.0)*$/.test(version)) version = D.installedVer[a.key] && D.installedVer[a.key].path === p ? D.installedVer[a.key].version : "";
      // Linux: an AppImage has no version inside it. The one aGoldenHub put there counts while the file is unchanged; an app
      // that updated itself since then is the newest when it's exactly the size of the newest release's file, else "unknown".
      if (LNX && a.key !== "hub") { const iv = D.installedVer[a.key], sg = fileSig(p);
        version = iv && iv.path === p && iv.sig === sg ? iv.version : L.size && sg && +sg.split(":")[0] === L.size ? L.version : ""; }
    }
    return { key: a.key, name: a.name, icon: a.icon, desc: a.desc, repo: a.repo, platforms: a.win && a.android ? "both" : a.win ? "windows" : "android", onlyOn: a.on.length ? a.on.join(" and ") + " only" : "",
      here: !!a.win, installed: !!p, path: p, version: tidy(version), latest: a.source === "self" ? "" : L.version || "", latestError: L.error || "",
      selfUpdates: a.source === "self", installUrl: a.installUrl || "", installHint: a.installHint || "", fixedPlace: !!(a.win && a.win.service) || a.key === "hub", homeDir: !LNX && a.win && !a.win.service && (a.key !== "hub" || selfExe) ? path.dirname(defaultPath(a)) : "", service: !!(a.win && a.win.service), use: useScore(a.key), last: a.win && a.key !== "hub" ? Math.round(lastUsed(a)) : 0, running: run.has(a.key), admin: !LNX && !!(D.admin && D.admin[a.key]) && adminCan(a.key).length > 0, adminCan: LNX ? [] : adminCan(a.key) };
  });
  lastApps = apps; setImmediate(() => { try { trayMenu(); } catch {} });
  return { platform: LNX ? "linux" : "windows", menu: !!D.menu, installDir: LNX ? "" : installRoot(), installCustom: !!D.installDir, installDefault: DEFAULT_ROOT(), version: app.getVersion(), hasToken: !!token, notify: D.notify, useTrack: D.useTrack, shortcut: D.shortcut, startup: D.startup, checkedAt: D.checkedAt, extras: EXTRAS, apps };
}
/* ------------------------------------------------------------------ the tray icon's right-click menu */
// Check for updates, update (one app or all), and every app installed on this PC to open in one click, with its icon.
let lastApps = [], trayIcons = null;
/* when an app was last used: opened from aGoldenHub, or (for apps that keep one) the time its window last saved where it was */
const usedCache = {};
// NOTE_USE: whether aGoldenHub keeps (saves) which apps you open and use. Off: apps opened from here this session are
// remembered in memory only (openedNow), and nothing about use is written.
const NOTE_USE = () => !!D.useTrack;
const openedNow = {};
const noted = (k) => Math.max(openedNow[k] || 0, NOTE_USE() ? Math.max((D.lastOpened && D.lastOpened[k]) || 0, (D.lastFront && D.lastFront[k]) || 0) : 0);
function lastUsed(x) {
  const hit = usedCache[x.key];
  const live = noted(x.key);
  if (hit && Date.now() - hit.at < 120000) return Math.max(hit.t, live);       // the files are looked at every 2 minutes at most
  const t = lastUsedNow(x); usedCache[x.key] = { at: Date.now(), t };
  return t;
}
function lastUsedNow(x) {
  let t = noted(x.key);                // opened from here, or last the window in front (only what's noted)
  const a = APPS.find((y) => y.key === x.key);
  for (const n of a ? [a.name, a.win && a.win.folder] : []) {
    if (!n) continue;
    for (const f of ["window.json", "tray.json"]) { try { t = Math.max(t, fs.statSync(path.join(app.getPath("appData"), n, f)).mtimeMs); } catch {} }
  }
  return t;
}
function noteOpened(key) {
  openedNow[key] = Date.now();
  if (NOTE_USE()) { D.lastOpened = D.lastOpened || {}; D.lastOpened[key] = Date.now(); useOf(key).opens++; save(); }
  setImmediate(trayMenu);
}

/* How much each app is really used, for the order of the list: the helper program says every 30 s which program
   is in front (the window you're using, not one sitting in the tray). Minutes in front count, and so does each time you
   come back to it after 10+ minutes away (an "open"). Kept for the last 60 days, day by day. */
const useOf = (key) => { D.use = D.use || {}; const day = new Date().toISOString().slice(0, 10), u = (D.use[key] = D.use[key] || {}); return (u[day] = u[day] || { min: 0, opens: 0 }); };
function useScore(key) {
  const u = (D.use || {})[key]; if (!u) return 0;
  const cut = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10); let s = 0;
  for (const [d, v] of Object.entries(u)) { if (d < cut) { delete u[d]; continue; } s += v.min + v.opens * 5; }
  return Math.round(s);
}
let fgProc = null, fgSince = {}, fgLast = "", fgDirty = 0;
// exe name (without .exe) -> app key, so the tracker doesn't search the folders every 30 s. Made again by status(),
// and after an install, uninstall or "Change location" (exeMap = null: made on the next tick).
let exeMap = null;
function exeKeys(found) {
  const m = {};
  for (const a of APPS) { if (!a.win || a.key === "hub") continue; const p = found ? found[a.key] : findExe(a); if (p) m[path.basename(p).replace(/\.exe$/i, "").toLowerCase()] = a.key; }
  return (exeMap = m);
}
function trackUse() {
  if (process.platform !== "win32" || fgProc) return;
  helperStart();
  fgProc = setInterval(async () => {
    const ans = await helperAsk("fg", 3000);
    if (ans === null) { if (!AH.available()) clearInterval(fgProc); return; }
    const name = ans.trim().toLowerCase();
    const key = (exeMap || exeKeys())[name]; if (!key) { fgLast = ""; return; }
    const u = useOf(key); u.min += 0.5;
    if (fgLast !== key && Date.now() - (fgSince[key] || 0) > 10 * 60000) u.opens++;
    fgSince[key] = Date.now(); fgLast = key; D.lastFront = D.lastFront || {}; if (D.lastFront[key] < Date.now() - 60000 || !D.lastFront[key]) { D.lastFront[key] = Date.now(); setImmediate(trayMenu); }
    if (++fgDirty >= 10) { fgDirty = 0; save(); }
  }, 30000);
}
function iconsFor() {
  if (trayIcons) return trayIcons;
  trayIcons = {};
  try {
    const html = fs.readFileSync(path.join(__dirname, "web", "index.html"), "utf8");
    for (const m of html.matchAll(/"([a-z-]+)": "(data:image\/png;base64,[A-Za-z0-9+/=]+)"/g)) {
      try { trayIcons[m[1]] = nativeImage.createFromDataURL(m[2]).resize({ width: 16, height: 16, quality: "best" }); } catch {}
    }
  } catch {}
  return trayIcons;
}
const pageDo = (js) => { showWindow(); if (win && !win.isDestroyed()) win.webContents.executeJavaScript(js).catch(() => {}); };
function trayMenu() {
  if (!tray) return;
  const ic = iconsFor(), apps = lastApps;
  const used = {};
  for (const x of apps) if (x.here && x.installed && x.key !== "hub") used[x.key] = lastUsed(x);      // once each, not on every comparison
  const ups = apps.filter(needsUpdate), mine = apps.filter((x) => x.key in used).sort((a, b) => used[b.key] - used[a.key]).slice(0, 4);      // the 4 most recently used
  const T = [{ label: "Open aGoldenHub", click: showWindow }, { type: "separator" }];
  T.push({ label: checkingTray ? "Checking for updates…" : "Check for updates", enabled: !checkingTray, click: trayCheck });
  if (ups.length) {
    T.push({ label: "Update all (" + ups.length + ")", click: () => pageDo("updateAll()") });
    for (const x of ups) T.push({ label: "    Update " + x.name + "  " + x.version + " → " + tidy(x.latest), icon: ic[x.key], click: () => pageDo("install(" + JSON.stringify(x.key) + ")") });
  } else if (apps.length) T.push({ label: "Everything is up to date", enabled: false });
  if (mine.length) {
    T.push({ type: "separator" }, { label: "Recent apps", enabled: false });
    for (const x of mine) T.push({ label: x.name, icon: ic[x.key], click: () => noteOpened(x.key) || (LNX ? lnx.launch(x.path) : shell.openPath(x.path).then((err) => { if (err) alogSafe("open " + x.key + ": " + err); })) });
  }
  T.push({ type: "separator" }, { label: "Quit", click: () => { if (!require("./tray").okToQuit()) return; quitting = true; app.quit(); } });
  try { tray.setContextMenu(Menu.buildFromTemplate(T)); } catch {}
}
let checkingTray = false;
async function trayCheck() {
  checkingTray = true; trayMenu();
  try {
    const s = await status(true); const n = s.apps.filter(needsUpdate);
    new Notification({ title: n.length ? (n.length === 1 ? n[0].name + " has an update" : n.length + " apps have updates") : "Everything is up to date",
      body: n.length ? n.map((x) => x.name + " " + tidy(x.latest)).join(", ") + ". Right-click the aGoldenHub icon to update." : "All your aGolden apps on this " + (LNX ? "computer" : "PC") + " are on the newest version.", icon: path.join(__dirname, "icon.png") }).show();
    if (win && !win.isDestroyed()) win.webContents.executeJavaScript("window.hubRefresh&&window.hubRefresh()").catch(() => {});
  } catch (e) { }
  checkingTray = false; trayMenu();
}
const alogSafe = (m) => { try { alog(m); } catch {} };
const needsUpdate = (x) => x.here && x.installed && !x.selfUpdates && x.latest && x.version && cmp(x.latest, x.version) > 0;

/* ------------------------------------------------------------------ install / update */
function progress(key, pct, text) { if (win && !win.isDestroyed()) win.webContents.executeJavaScript(`window.hubProgress&&window.hubProgress(${JSON.stringify(key)},${pct},${JSON.stringify(text)})`).catch(() => {}); }
async function download(key, url, dest) {
  // gives up when nothing arrives for 30 seconds (connecting, or in the middle), instead of hanging forever
  const stop = new AbortController(); let idle = null;
  const alive = () => { clearTimeout(idle); idle = setTimeout(() => stop.abort(), 30000); };
  let out = null;
  try {
    alive();
    let res = await fetch(url, { headers: gh("application/octet-stream"), redirect: "manual", signal: stop.signal });
    if (res.status >= 300 && res.status < 400) { alive(); res = await fetch(res.headers.get("location"), { signal: stop.signal }); }
    if (!res.ok) throw new Error("The download failed (" + res.status + ").");
    const total = Number(res.headers.get("content-length")) || 0;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    out = fs.createWriteStream(dest);
    let done = 0, last = -1;
    for await (const chunk of res.body) {
      alive();
      if (!out.write(chunk)) await new Promise((r) => out.once("drain", r));
      done += chunk.length;
      const pct = total ? Math.floor((done * 100) / total) : 0;
      if (pct !== last) { last = pct; progress(key, pct, "Downloading… " + pct + "%"); }
    }
    clearTimeout(idle);
    await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
  } catch (e) {
    if (out) out.destroy();
    if (stop.signal.aborted) throw new Error("The download stopped (no answer for 30 seconds). Check the connection and try again.");
    throw e;
  } finally { clearTimeout(idle); }
}
/* Linux: the app-menu entry, only while "Add apps to the app menu" is on (off at first). Its icon is the one this page shows. */
function iconPng(key) {
  try { const m = new RegExp('"' + key + '": "data:image/png;base64,([A-Za-z0-9+/=]+)"').exec(fs.readFileSync(path.join(__dirname, "web", "index.html"), "utf8")); return m ? Buffer.from(m[1], "base64") : null; } catch { return null; }
}
function applyMenu() {
  if (!LNX) return;
  for (const a of APPS) {
    if (!a.win || a.key === "hub") continue;
    const p = findExe(a) || defaultPath(a);
    if (D.menu && findExe(a)) lnx.menuAdd(a, p, iconPng(a.key)); else lnx.menuRemove(p);
  }
  const hub = APPS.find((a) => a.key === "hub");
  if (hub && selfExe) { if (D.menu) lnx.menuAdd(hub, selfExe, iconPng("hub")); else lnx.menuRemove(selfExe); }
}
function startMenuShortcut(a, target) {
  if (LNX) { if (D.menu) lnx.menuAdd(a, target, iconPng(a.key)); return; }
  try {
    const dir = path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", "aGolden"); fs.mkdirSync(dir, { recursive: true });
    shell.writeShortcutLink(path.join(dir, a.name.replace(/[<>:"/\\|?*]/g, "") + ".lnk"), "create", { target, cwd: path.dirname(target), description: a.name });
  } catch {}
}
/** Force-closes every copy of an app (and what it started). Resolves to true when one was running. */
function closeApp(exeName) {
  if (LNX) return (async () => { const hit = lnx.end(exeName, true); await new Promise((r) => setTimeout(r, 400)); return hit; })();
  return new Promise((resolve) => {
    // taskkill's exit code: 0 when it closed something (its text is translated on non-English Windows)
    execFile("taskkill.exe", ["/F", "/T", "/IM", exeName], { windowsHide: true, timeout: 15000 }, (err) => resolve(!err));
  });
}
/** Asks an app to close the normal way (like clicking its X): taskkill without /F on Windows, SIGTERM on Linux. */
function askClose(exeName) {
  if (LNX) { lnx.end(exeName, false); return Promise.resolve(); }
  return new Promise((res) => execFile("taskkill.exe", ["/T", "/IM", exeName], { windowsHide: true, timeout: 15000 }, () => res()));
}
/** Asks it to close the normal way (so it saves), then ends it if it's still there. */
function closeGently(exeName) {           // asks it to close the normal way (so it saves), then ends it if it's still there
  if (LNX) return (async () => { const was = await isRunning(exeName); await askClose(exeName); for (let i = 0; i < 12 && await isRunning(exeName); i++) await new Promise((r) => setTimeout(r, 500)); if (await isRunning(exeName)) await closeApp(exeName); return was; })();
  return new Promise((resolve) => execFile("taskkill.exe", ["/T", "/IM", exeName], { windowsHide: true, timeout: 15000 }, async (err) => {
    for (let i = 0; i < 12 && await isRunning(exeName); i++) await new Promise((r) => setTimeout(r, 500));
    if (await isRunning(exeName)) await closeApp(exeName);
    resolve(!err);
  }));
}
/** Is the app open right now? (tasklist's CSV lists the exe name in quotes; the "nothing found" text is translated) */
async function isRunning(exeName) { return (await procNames(true)).has(exeBase(exeName)); }
/* Every update and install is written down in update-log.txt beside aGoldenHub's settings (the last 500 lines), so what
   happened during an "Update all" can be read afterwards, even after aGoldenHub restarted itself. */
const ulogFile = () => path.join(app.getPath("userData"), "update-log.txt");
function ulog(m) {
  try {
    const line = new Date().toISOString().replace("T", " ").slice(0, 19) + "  " + m + "\n";
    fs.appendFileSync(ulogFile(), line);
    const L = fs.readFileSync(ulogFile(), "utf8").split("\n"); if (L.length > 560) fs.writeFileSync(ulogFile(), L.slice(-501).join("\n"));      // only the last 500 lines are kept
  } catch {}
}
async function install(key, all) {
  const t0 = Date.now(), L = D.latest[key] || {};
  ulog(key + ": " + (all ? "update all" : "update") + " to " + (L.version || "?") + " starts");
  try { const r = await installCore(key, all); ulog(key + ": done in " + Math.round((Date.now() - t0) / 1000) + " s · " + ((r && r.note) || "")); return r; }
  catch (e) { ulog(key + ": FAILED after " + Math.round((Date.now() - t0) / 1000) + " s · " + (e && e.message || e)); throw e; }
}
/* A new install (Windows): asks where the .exe goes, C:\Users\<you>\aGolden\<app>\<app>.exe by default (Choose another
   folder… to put it anywhere else), and offers a shortcut on the desktop (off until you tick it). An app already on
   this PC is updated where it is, never moved. */
async function askWhere(a) {
  const { dialog } = require("electron");
  let target = defaultPath(a);
  for (;;) {
    const r = await require("./agdialog").box(win, { type: "question", noLink: true, title: "Install " + a.name, message: "Install " + a.name + "?",
      detail: "It goes in:\n" + target + "\n\nIt runs from there; you can move the .exe later and it keeps working. Its settings and files are kept in " + path.join(installRoot(), a.name) + ".",
      buttons: ["Install", "Choose another folder…", "Cancel"], defaultId: 0, cancelId: 2, checkboxLabel: "Put a shortcut on my desktop", checkboxChecked: !!D.desktopLnk });
    if (r.response === 2) return null;
    D.desktopLnk = !!r.checkboxChecked; save();
    if (r.response === 0) return { target, desktop: !!r.checkboxChecked };
    const p = await dialog.showOpenDialog(win, { title: "Where should " + a.name + " go?", defaultPath: path.dirname(target), properties: ["openDirectory", "createDirectory"] });
    if (!p.canceled && p.filePaths[0]) target = path.join(p.filePaths[0], a.win.exe);
  }
}
function desktopShortcut(a, target) {
  try { shell.writeShortcutLink(path.join(app.getPath("desktop"), a.name.replace(/[<>:"/\\|?*]/g, "") + ".lnk"), "create", { target, cwd: path.dirname(target), description: a.name }); } catch {}
}
async function installCore(key, all) {
  const a = APPS.find((x) => x.key === key);
  if (!a || !a.win) throw new Error("There's no " + OSN + " version of that app.");
  let picked = null;
  if (!LNX && !a.win.service && key !== "hub" && !findExe(a)) { picked = await askWhere(a); if (!picked) return { note: a.name + " wasn't installed." }; }
  if (picked && D.admin) delete D.admin[key];      // a new install starts without "Run as administrator" (one left from before an uninstall included)
  // aGoldenTimer saves its timers with their end times, so it's closed and reopened like the others: they carry on.
  // It's first asked to close the normal way, so it saves the very last change, then ended if it's still there.
  let gentlyClosed = false;
  if (key === "flipfuse" && findExe(a) && await isRunning(exeOf(a))) {
    gentlyClosed = true;
    await askClose(exeOf(a));
    await new Promise((r) => setTimeout(r, 1500));
  }
  const L = D.latest[key] || {};
  if (!L.url) throw new Error("Couldn't find the " + OSN + " file in the newest release. Click Check for updates and try again.");
  const zipped = !LNX && !!a.win.zip;
  if (!LNX) installRoot(true);                             // C:\Users\<you>\aGolden made now, if it's the place and isn't there yet
  // a zipped app's file is downloaded beside where it goes (the install folder), not into Temp
  const tmp = zipped ? path.join(path.dirname(path.dirname(defaultPath(a))), "." + a.win.folder + "-update.zip") : path.join(os.tmpdir(), "aGoldenHub-" + a.win.exe);
  if (zipped && !L.sha) throw new Error("GitHub didn't give this file's SHA-256, so it isn't installed. Click Check for updates and try again.");
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  await download(key, L.url, tmp);
  try { ulog(key + ": downloaded " + path.basename(tmp) + " (" + fs.statSync(tmp).size + " bytes)"); } catch {}
  // it must be exactly the file GitHub lists for that release (its SHA-256), or it isn't used
  if (L.sha) {
    const got = await new Promise((r) => { const h = require("crypto").createHash("sha256"); fs.createReadStream(tmp).on("data", (d) => h.update(d)).on("end", () => r(h.digest("hex"))).on("error", () => r("")); });
    if (got !== L.sha) { try { fs.unlinkSync(tmp); } catch {} throw new Error("The download didn't match the SHA-256 GitHub lists for it, so it wasn't used. Try again."); }
  }
  if (key === "hub") {
    if (!selfExe) throw new Error("aGoldenHub can only update itself when it runs as its own " + (LNX ? "AppImage" : "exe") + " (not from the source).");
    if (LNX) {
      try { lnx.place(tmp, selfExe); } finally { try { fs.unlinkSync(tmp); } catch {} }
      lnx.restartInto(selfExe);
      quitting = true;
      setTimeout(() => app.quit(), 400);
      return { note: "aGoldenHub restarts with the new version in a few seconds." };
    }
    const script = path.join(os.tmpdir(), "aGoldenHub-update.cmd"), lg = ulogFile();
    ulog("hub: restarting into " + (L.version || "?") + " (" + selfExe + ")");
    fs.writeFileSync(script, ["@echo off", "set tries=0", ":wait", "timeout /t 1 /nobreak >nul", `copy /y "${tmp}" "${selfExe}" >nul 2>&1 && goto run`,
      "set /a tries+=1", "if %tries% lss 60 goto wait", `>>"${lg}" echo %date% %time%  hub: COULDN'T REPLACE the exe after 60 tries (still open?)`, "exit /b 1",
      ":run", `>>"${lg}" echo %date% %time%  hub: replaced after %tries% tries, starting it`, `start "" "${selfExe}"`, `del "${tmp}"`, 'del "%~f0"'].join("\r\n"));
    spawn("cmd.exe", ["/c", script], { detached: true, stdio: "ignore", windowsHide: true }).unref();
    quitting = true;
    setTimeout(() => app.quit(), 400);
    return { note: "aGoldenHub restarts with the new version in a few seconds." };
  }
  const found = findExe(a), moving = false;      // a copy under an old name is updated where it is: never moved
  // a zipped app replaces a whole folder: only one that already holds that app's folder (its resources beside the exe),
  // never the folder a single-file copy was sitting in (Downloads, the desktop): that one goes to %LOCALAPPDATA%\Programs
  const existing = moving ? "" : zipped && found && !fs.existsSync(path.join(path.dirname(found), "resources")) && path.basename(path.dirname(found)).toLowerCase() !== a.win.folder.toLowerCase() ? "" : found;
  const target = existing || (picked && picked.target) || defaultPath(a);
  // close the app if it's open (force, so it can't hold the file), and reopen it afterwards
  const running = found ? path.basename(found) : a.win.exe;
  const wasRunning = (found ? await closeApp(running) : false) || gentlyClosed;
  if (wasRunning) progress(key, 100, "Closed " + a.name + ", replacing it…");
  ulog(key + ": " + (wasRunning ? "was open (closed) · " : "") + "replacing " + target + (found && found !== target ? " (found at " + found + ")" : ""));
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    let lastErr = null;
    // zipped: unpacked by Windows' own tar.exe next to the app's folder, then copied over it (its settings folder, in
    // %APPDATA%, isn't touched)
    let unz = "";
    if (zipped) {
      unz = path.join(path.dirname(path.dirname(target)), "." + a.win.folder + "-new");
      fs.rmSync(unz, { recursive: true, force: true }); fs.mkdirSync(unz, { recursive: true });
      const tar = path.join(process.env.SystemRoot || process.env.WINDIR || "C:\\Windows", "System32", "tar.exe");
      const ok = await new Promise((r) => execFile(tar, ["-xf", tmp, "-C", unz], { windowsHide: true, timeout: 300000 }, (err) => r(!err)));
      const top = path.join(unz, a.win.folder);
      if (!ok || !fs.existsSync(path.join(top, a.win.exe))) { fs.rmSync(unz, { recursive: true, force: true }); throw new Error("Couldn't unpack " + a.win.zip + " (Windows' tar.exe, part of Windows 10 and 11)."); }
      unz = top;
    }
    for (let i = 0; i < 20; i++) {                         // Windows can take a moment to let go of a closed exe
      try { if (LNX) lnx.place(tmp, target); else if (zipped) fs.cpSync(unz, path.dirname(target), { recursive: true, force: true }); else fs.copyFileSync(tmp, target); lastErr = null; break; }
      catch (e) {
        lastErr = e;
        if (!["EBUSY", "EPERM", "EACCES"].includes(e.code)) throw e;
        if (i === 4) await closeApp(a.win.exe);
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    if (lastErr) throw new Error(LNX ? `Couldn't replace ${a.name} (${lastErr.code || lastErr.message}). Close it and click Update again.` : `Couldn't replace ${a.name}: Windows still has it open. Restart the PC and click Update again.`);
  } finally { try { fs.unlinkSync(tmp); } catch {} if (zipped) { try { fs.rmSync(path.join(path.dirname(path.dirname(target)), "." + a.win.folder + "-new"), { recursive: true, force: true }); } catch {} } }
  D.paths[key] = target; D.installedVer[key] = { version: L.version, path: target, sig: LNX ? fileSig(target) : undefined }; delete D.notified[key]; save(); exeMap = null;
  try { const st = fs.statSync(target); ulog(key + ": " + target + " is now " + st.size + " bytes, changed " + new Date(st.mtimeMs).toISOString()); } catch (e) { ulog(key + ": can't read the new file: " + e.message); }
  if (wasRunning) { try { if (LNX) lnx.launch(target); else spawn(target, [], { cwd: path.dirname(target), detached: true, stdio: "ignore" }).unref(); } catch {} }
  if ((!existing && D.shortcut) || LNX) startMenuShortcut(a, target);          // Windows: only when "Add a Start-menu shortcut when installing an app" is on (Linux: only when "Add apps to the app menu" is on, checked inside)
  if (!existing && picked && picked.desktop) desktopShortcut(a, target);
  return { note: existing ? `${a.name} is updated to ${tidy(L.version)}.` + (wasRunning ? " It was open, so it was closed and reopened." : "")
                          : LNX ? `${a.name} is installed in ${target}` + (D.menu ? " and added to your app menu." : ". Open it from here, or turn on \"Add apps to the app menu\" in Settings.")
                          : `${a.name} is installed.` + (D.shortcut ? " It's in your Start menu." : " Open it from here with Open.") };
}

/* ------------------------------------------------------------------ uninstall */
/** Removes an app from this PC: closes it, takes it out of "start with Windows" and the Start menu, deletes the exe
 *  (and its folder when it's the app's own folder), and, if asked, its settings and saved data. */
/** Which of the apps are open right now: one tasklist for all of them. */
async function runningKeys() {
  const names = await procNames();
  return APPS.filter((a) => a.win && a.key !== "hub" && (names.has(exeBase(a.win.exe)))).map((a) => a.key);
}
// the files you saved with an app in its own Files folder (<aGolden>\<app>\Files): how many and how big
function savedFiles(home) {
  const d = path.join(home, "Files"); let n = 0, bytes = 0;
  (function walk(p) { let es = []; try { es = fs.readdirSync(p, { withFileTypes: true }); } catch { return; }
    for (const e of es) { const q = path.join(p, e.name); if (e.isDirectory()) walk(q); else if (e.isFile()) { n++; try { bytes += fs.statSync(q).size; } catch {} } } })(d);
  return { dir: d, n, size: bytes >= 1073741824 ? (bytes / 1073741824).toFixed(1) + " GB" : bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB" };
}
// Uninstall: its settings, helpers and everything else it keeps go; the files you saved (its Files folder) stay unless
// you tick the box; a folder you picked yourself always stays. The app's own folder goes only if it ends up empty.
function wipeHome(home, alsoFiles, old) {
  let es = []; try { es = fs.readdirSync(home, { withFileTypes: true }); } catch {}
  for (const e of es) { if (e.name.toLowerCase() === "files" && !alsoFiles) continue; try { fs.rmSync(path.join(home, e.name), { recursive: true, force: true }); } catch {} }
  try { fs.rmdirSync(home); } catch {}
  for (const d of old) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
}
async function uninstall(key) {
  const a = APPS.find((x) => x.key === key);
  if (!a || !a.win || key === "hub") throw new Error("That can't be uninstalled from here.");
  const exe = findExe(a);
  if (!exe) throw new Error(a.name + " isn't installed on this " + (LNX ? "computer" : "PC") + ".");
  if (LNX) return uninstallLinux(a, exe);
  const dataDirs = [path.join(installRoot(), a.name), path.join(app.getPath("appData"), a.win.data || a.name)];
  const saved = savedFiles(dataDirs[0]);
  const extra = key === "flipfuse" ? "\n\nA timer that's running stops." : "";
  const r = await require("./agdialog").box(win, { type: "warning", title: "Uninstall " + a.name, noLink: true, defaultId: 1, cancelId: 1,
    message: "Uninstall " + a.name + " from this PC?",
    detail: "It's closed if it's open, removed from the Start menu, the desktop and from starting with Windows, and these are deleted:\n" + exe + "\n" + path.join(dataDirs[0], "Settings") + "  (its settings)\n" + path.join(dataDirs[0], "bin") + "  (its helpers)" + extra +
      "\n\nThese stay:\n" + (saved.n ? saved.dir + "  (" + saved.n + " saved files, " + saved.size + "; tick the box below to delete them too)\n" : "") + "A folder you picked yourself for its files.\n\nYou can install it again from aGoldenHub any time.",
    checkboxLabel: saved.n ? "Also delete my saved files (" + saved.n + " files, " + saved.size + ")" : undefined, checkboxChecked: false,
    buttons: ["Uninstall", "Cancel"] });
  if (r.response !== 0) return { cancelled: true };
  progress(key, 100, "Uninstalling " + a.name + "…");
  const exeName = path.basename(exe);
  await closeApp(exeName);
  // "start with Windows": Run entries that point at this exe
  await new Promise((res) => execFile("reg.exe", ["query", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run"], { windowsHide: true, timeout: 15000 }, (err, out) => {
    const names = []; const want = exeName.toLowerCase();
    for (const line of String(out || "").split(/\r?\n/)) { const m = /^\s{4}(.+?)\s{4}REG_\w+\s{4}(.*)$/.exec(line); if (m && m[2].toLowerCase().includes(want)) names.push(m[1]); }
    let left = names.length; if (!left) return res();
    for (const n of names) execFile("reg.exe", ["delete", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run", "/v", n, "/f"], { windowsHide: true, timeout: 15000 }, () => { if (--left === 0) res(); });
  }));
  // the Start menu and desktop shortcuts
  try { fs.unlinkSync(path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", "aGolden", a.name.replace(/[<>:"/\\|?*]/g, "") + ".lnk")); } catch {}
  try { const l = path.join(app.getPath("desktop"), a.name.replace(/[<>:"/\\|?*]/g, "") + ".lnk"); if (path.resolve(shell.readShortcutLink(l).target).toLowerCase() === path.resolve(exe).toLowerCase()) fs.unlinkSync(l); } catch {}
  // the exe (Windows can take a moment to let go of a closed one)
  let gone = false;
  for (let i = 0; i < 20 && !gone; i++) {
    try { fs.unlinkSync(exe); gone = true; } catch (e) { if (e.code === "ENOENT") gone = true; else { if (i === 4) await closeApp(exeName); await new Promise((res) => setTimeout(res, 500)); } }
  }
  if (!gone) throw new Error("Windows still has " + exeName + " open, so it couldn't be deleted. Restart the PC and try again.");
  // its own folder (only the app's usual folder, never Desktop / Downloads where you may have put it yourself), but
  // never its Files folder: what you saved with the app stays (<install folder>\<app>\Files), and so does the folder then
  const dir = path.dirname(exe);
  if (path.basename(dir).toLowerCase() === a.win.folder.toLowerCase()) {
    let list = []; try { list = fs.readdirSync(dir); } catch {}
    for (const n of list) if (n.toLowerCase() !== "files") { try { fs.rmSync(path.join(dir, n), { recursive: true, force: true }); } catch {} }
    try { fs.rmdirSync(dir); } catch {}
  }
  wipeHome(dataDirs[0], !!r.checkboxChecked, dataDirs.slice(1));
  delete D.paths[key]; delete D.installedVer[key]; delete D.notified[key]; if (D.admin) delete D.admin[key]; save(); exeMap = null;      // "Run as administrator" goes with it
  return { note: a.name + " is uninstalled" + (r.checkboxChecked || !saved.n ? "." : ". Your saved files stay in " + saved.dir + ".") };
}

/* Linux: closes it, takes it out of the app menu and out of starting when you sign in, deletes its AppImage, and, if
   asked (the box starts unticked), its settings and saved data in ~/.config (aGoldenTimer: ~/.local/share). */
async function uninstallLinux(a, exe) {
  const key = a.key;
  const dataDirs = [path.join(os.homedir(), "aGolden", a.name)].concat([...new Set([a.win.data, a.win.folder].filter(Boolean))].map((d) => path.join(a.win.home === "share" ? lnx.DATA_HOME : app.getPath("appData"), d)));
  const saved = savedFiles(dataDirs[0]);
  const r = await require("./agdialog").box(win, { type: "warning", title: "Uninstall " + a.name, noLink: true, defaultId: 1, cancelId: 1,
    message: "Uninstall " + a.name + " from this computer?",
    detail: "It's closed if it's open, removed from the app menu and from starting when you sign in, and these are deleted:\n" + exe + "\n" + path.join(dataDirs[0], "Settings") + "  (its settings)" + (key === "flipfuse" ? "\n\nA timer that's running stops." : "") +
      "\n\nThese stay:\n" + (saved.n ? saved.dir + "  (" + saved.n + " saved files, " + saved.size + "; tick the box below to delete them too)\n" : "") + "A folder you picked yourself for its files.\n\nYou can install it again from aGoldenHub any time.",
    checkboxLabel: saved.n ? "Also delete my saved files (" + saved.n + " files, " + saved.size + ")" : undefined, checkboxChecked: false,
    buttons: ["Uninstall", "Cancel"] });
  if (r.response !== 0) return { cancelled: true };
  progress(key, 100, "Uninstalling " + a.name + "…");
  await closeGently(path.basename(exe));
  lnx.autostartRemoveFor(exe);
  lnx.menuRemove(exe);
  try { fs.unlinkSync(exe); } catch (e) { if (e.code !== "ENOENT") throw new Error("Couldn't delete " + exe + " (" + (e.code || e.message) + ")."); }
  wipeHome(dataDirs[0], !!r.checkboxChecked, dataDirs.slice(1));
  delete D.paths[key]; delete D.installedVer[key]; delete D.notified[key]; if (D.admin) delete D.admin[key]; save(); exeMap = null;      // "Run as administrator" goes with it
  return { note: a.name + " is uninstalled" + (r.checkboxChecked || !saved.n ? "." : ". Your saved files stay in " + saved.dir + ".") };
}

/* ------------------------------------------------------------------ watching for updates */
async function backgroundCheck() {
  if (!D.notify) return;
  await fetchLatest();
  const s = await status(false);
  const fresh = s.apps.filter((x) => needsUpdate(x) && D.notified[x.key] !== x.latest);
  if (!fresh.length) return;
  for (const x of fresh) D.notified[x.key] = x.latest;
  save();
  const n = new Notification({ title: fresh.length === 1 ? `${fresh[0].name} has an update` : `${fresh.length} apps have updates`,
    body: fresh.map((x) => `${x.name} ${tidy(x.latest)}`).join(", ") + ". Click to open aGoldenHub.", icon: path.join(__dirname, "icon.png") });
  n.on("click", showWindow);
  n.show();
  if (win && !win.isDestroyed()) win.webContents.executeJavaScript("window.hubRefresh&&window.hubRefresh()").catch(() => {});
}
function applyStartup() {
  if (LNX) { lnx.autostart(app.getName(), selfExe, !!D.startup, ["--hidden"]); return; }
  try { app.setLoginItemSettings({ openAtLogin: !!D.startup, path: selfExe || process.execPath, args: ["--hidden"] }); } catch {}
}

/* ------------------------------------------------------------------ the page's calls */
const calls = {
  status: (a) => status(a && a.fresh),
  install: (a) => install(a.key, !!a.all),
  updateLog: (a) => { if (a && a.clear) { try { fs.unlinkSync(ulogFile()); } catch {} return ""; } if (a && a.note) { ulog("summary: " + String(a.note).slice(0, 2000)); return true; } try { return fs.readFileSync(ulogFile(), "utf8").split("\n").slice(-200).join("\n"); } catch { return ""; } },
  uninstall: (a) => uninstall(a.key),
  open: async (a) => { noteOpened(a.key); const x = APPS.find((y) => y.key === a.key); const p = x && x.win ? findExe(x) : ""; if (!p) throw new Error("It isn't installed on this " + (LNX ? "computer" : "PC") + "."); if (x.key === "hub") return {};
    // already open: bring its window to the front instead of starting a second copy (which would only ask what to do)
    if (LNX) {
      // already open: Electron apps show their window when a second copy knocks ("--hidden" makes it leave quietly)
      if (await isRunning(path.basename(p)).catch(() => false)) {
        if (NOT_ELECTRON.has(x.key)) return { note: x.name + " is already open (look for it in the tray)." };
        lnx.launch(p, ["--hidden"]); return { front: true };
      }
      lnx.launch(p); return {};
    }
    if (await isRunning(path.basename(p)).catch(() => false)) {
      // "1": its window is in front now. "2": it has a window but Windows wouldn't hand it the front. "0": no window (it sits in the tray).
      const front = () => helperAsk("front|" + exeBase(path.basename(p)), 3000).catch(() => null);
      const first = await front();
      if (first === "1") return { front: true };                       // it had a window: raised, nothing else to do
      if (!NOT_ELECTRON.has(x.key)) {
        // In the tray: a second copy knocks ("--hidden" makes that copy leave quietly) and the open one shows its window.
        // The knock takes a moment (the .exe unpacks first), and the window it shows can't take the front by itself,
        // so the window is asked for again every half second until it is in front (10 seconds at most).
        try {
          if (first !== "2") spawn(p, ["--hidden"], { detached: true, stdio: "ignore" }).unref();
          (async () => { for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 500)); if ((await front()) === "1") return; } alogSafe(`open ${x.key}: its window didn't come to the front`); })().catch(() => {});
          return { front: true };
        } catch {}
      } else if (first === "2") return { front: true };
    }
    // "Run as administrator" (its card, off at first): Windows' own prompt asks first, every time
    if (D.admin && D.admin[x.key] && adminCan(x.key).length && x.key !== "hub" && !(x.win && x.win.service)) {
      const r = await helperAsk("runas|" + p, 120000).catch(() => "0");
      if (r === "1") return {};
      if (r === "c") return { cancelled: true, note: "Cancelled in Windows' prompt: " + x.name + " wasn't opened." };
      throw new Error(x.name + " couldn't be started as administrator.");
    }
    const err = await shell.openPath(p); if (err) throw new Error(err); return {}; },
  link: async (a) => { if (/^https?:\/\//.test(a.url)) shell.openExternal(a.url); return {}; },
  // an installed app's card: Open folder (where it's installed) and Files (where it saves its files: the folder chosen
  // in its Settings, else beside it, else its default or an earlier default that has them)
  folder: async (a) => {
    const x = APPS.find((y) => y.key === a.key); if (!x || !x.win) return {};
    const exe = await findExeAsync(x); if (!exe) throw new Error(x.name + " isn't installed here.");
    let d = path.dirname(exe);
    if (a.kind === "files") {
      const isDir = (q) => { try { return !!q && fs.statSync(q).isDirectory(); } catch { return false; } };
      let chosen = "";
      for (const n of [x.win.data, x.win.folder, x.name].filter(Boolean)) { try { const j = JSON.parse(fs.readFileSync(path.join(app.getPath("appData"), n, "savedir.json"), "utf8")); if (j && typeof j.dir === "string" && isDir(j.dir)) { chosen = j.dir; break; } } catch {} }
      const own = x.win.folder;
      d = chosen || [path.join(path.dirname(exe), "Files"), path.join(os.homedir(), "aGolden", own, "Files"), path.join(C_ROOT(), own, "Files"),
        path.join(app.getPath("documents"), "aGolden", own, "Files")].find(isDir) || "";
      if (!d) return { note: x.name + " hasn't saved any files yet." };
    }
    const err = await shell.openPath(d); if (err) throw new Error(err); return {};
  },
  // "Move to its own folder": only when you press it (nothing moves an .exe by itself). The .exe goes to
  // C:\Users\<you>\aGolden\<app>\, its shortcuts and "start with Windows" follow, and its old folder goes if it's empty.
  moveHome: async (a) => {
    const x = APPS.find((y) => y.key === a.key); if (!x || !x.win || x.win.service || LNX) return {};
    if (x.key === "hub") return moveHubHome(x);
    const from = findExe(x), to = defaultPath(x); if (!from || path.resolve(from).toLowerCase() === path.resolve(to).toLowerCase()) return {};
    const r = await require("./agdialog").box(win, { type: "question", noLink: true, title: "Move " + x.name, message: "Move " + x.name + " to its own folder?",
      detail: "From:\n" + from + "\nTo:\n" + to + "\n\nIt's closed if it's open, and its shortcuts and \"start with Windows\" follow it. Its settings and files don't move (they're already in " + path.dirname(to) + ").", buttons: ["Move it", "Cancel"], defaultId: 0, cancelId: 1 });
    if (r.response !== 0) return {};
    const was = await isRunning(path.basename(from)); if (was) await closeGently(path.basename(from));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    let ok = false; for (let i = 0; i < 20 && !ok; i++) { try { fs.copyFileSync(from, to); ok = true; } catch { await new Promise((res) => setTimeout(res, 500)); } }
    if (!ok) throw new Error("Couldn't copy " + path.basename(from) + " (Windows still has it open). Close it and try again.");
    await retargetRun(from, to); retargetShortcuts(from, to, x);
    let gone = false; for (let i = 0; i < 20 && !gone; i++) { try { fs.unlinkSync(from); gone = true; } catch (e) { if (e.code === "ENOENT") gone = true; else await new Promise((res) => setTimeout(res, 500)); } }
    try { const d = path.dirname(from); if (/^agolden/i.test(path.basename(d)) && !fs.readdirSync(d).length) fs.rmdirSync(d); } catch {}
    D.paths[x.key] = to; if (D.installedVer[x.key]) D.installedVer[x.key].path = to; save(); exeMap = null;
    if (was) { try { spawn(to, [], { cwd: path.dirname(to), detached: true, stdio: "ignore" }).unref(); } catch {} }
    return { note: x.name + " is now in " + path.dirname(to) + "." + (gone ? "" : " The old copy couldn't be deleted yet: " + from) };
  },
  locate: async (a) => {
    const x = APPS.find((y) => y.key === a.key);
    const r = await dialog.showOpenDialog(win, { title: `Where is ${x.win.exe}?`, properties: ["openFile"], filters: [{ name: "Programs", extensions: [LNX ? "AppImage" : "exe"] }] });
    if (!r.canceled && r.filePaths[0]) { D.paths[a.key] = r.filePaths[0]; save(); exeMap = null; if (LNX && D.menu) lnx.menuAdd(x, r.filePaths[0], iconPng(x.key)); }
    return {};
  },
  settings: async (a) => {
    if ("notify" in a) D.notify = !!a.notify;
    if ("startup" in a) { D.startup = !!a.startup; applyStartup(); }
    if ("shortcut" in a) D.shortcut = !!a.shortcut;
    if ("useTrack" in a) { D.useTrack = !!a.useTrack; if (D.useTrack) trackUse(); else { try { clearInterval(fgProc); fgProc = null; if (fgOld) { fgOld.removeAllListeners("exit"); fgOld.kill(); fgOld = null; } } catch {} if (D.use || D.lastOpened || D.lastFront) { delete D.use; delete D.lastOpened; delete D.lastFront; save(); } } }
    if ("menu" in a && LNX) { D.menu = !!a.menu; save(); applyMenu(); }
    // an app's "Run as administrator" switch (its card): the page shows what that means first (its own pop-up) and sends
    // on only after "Turn it on"; an app that gains nothing from it has no switch
    if (a.admin && !LNX) {
      const x = APPS.find((y) => y.key === a.admin.key); if (!x || x.key === "hub" || !x.win || x.win.service) return {};
      D.admin = D.admin || {};
      if (a.admin.on && adminCan(x.key).length) D.admin[x.key] = true; else delete D.admin[x.key];
      save(); return { admin: !!D.admin[x.key] };
    }
    // Settings → Install new apps in: a folder you pick, or "" for the default (C:\Users\<you>\aGolden). Apps already installed stay
    // where they are and are updated there; only new installs go to the new place.
    if (a.installDir === "pick" && !LNX) {
      const r = await dialog.showOpenDialog(win, { title: "Where should new apps be installed?", defaultPath: installRoot(), buttonLabel: "Install new apps here", properties: ["openDirectory", "createDirectory"] });
      if (!r.canceled && r.filePaths[0]) { const d = r.filePaths[0]; D.installDir = path.resolve(d).toLowerCase() === DEFAULT_ROOT().toLowerCase() ? "" : d; rootOk = null;
        // a new, empty folder right in a drive (D:\aGolden): locked to this account like C:\aGolden
        try { if (D.installDir && /^[a-z]:\\[^\\]+$/i.test(path.resolve(d)) && !fs.readdirSync(d).length) lockDown(d); } catch {} }
    } else if (a.installDir === "default") { D.installDir = ""; rootOk = null; }
    save();
    return {};
  },
};
const reachable = () => Promise.resolve(false);

/* ✨ What's new: the commit messages between the version you have and the newest one (the page has Claude put them in plain words) */
calls.changes = async (a) => {
  const repo = String(a.repo || "").replace(/[^\w.-]/g, ""), from = String(a.from || "").replace(/[^\w.]/g, ""), to = String(a.to || "").replace(/[^\w.]/g, "");
  const r = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/compare/v${from}...v${to}`, { headers: gh("application/vnd.github+json"), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("GitHub answered " + r.status);
  const j = await r.json();
  return { commits: (j.commits || []).map((c) => String((c.commit && c.commit.message) || "").split("\n\nCo-Authored-By")[0].split("\nClaude-Session")[0].trim()).filter((m) => m && !/^Merge /.test(m)).slice(-80) };
};
calls.running = async () => ({ keys: await runningKeys() });
/* Stop: asks the app to close the normal way (like clicking its X). An app that closes to the tray only hides then,
   so if it's still open after a few seconds you're asked before it's ended (nothing it hasn't saved is kept). */
const forceNote = (x) => "It's ended right away, without saving anything it hasn't saved yet." + (x.key === "flipfuse" ? " A timer that's running on this PC stops." : "");
calls.stop = async (a) => {
  const x = APPS.find((y) => y.key === a.key);
  if (!x || !x.win || x.key === "hub") throw new Error("That can't be stopped from here.");
  if (x.win.service) throw new Error(x.name + " runs as a Windows service: stop it from its own window.");
  if (!(await isRunning(exeOf(x)))) return { note: x.name + " isn't running." };
  await askClose(exeOf(x));
  for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 500)); if (!(await isRunning(exeOf(x)))) return { note: x.name + " was stopped." }; }
  const r = await require("./agdialog").box(win, { type: "warning", title: "Stop " + x.name, noLink: true, defaultId: 1, cancelId: 1,
    message: x.name + " is still running. Force close it?",
    detail: "It didn't close by itself (it may have only gone to the tray, next to the clock: quit it from there to close it the normal way). " + forceNote(x),
    buttons: ["Force close", "Leave it running"] });
  if (r.response !== 0) return { cancelled: true, note: x.name + " is still running." };
  await closeApp(exeOf(x));
  return { note: (await isRunning(exeOf(x))) ? OSN + " couldn't stop " + x.name + " (it may need admin)." : x.name + " was force closed." };
};
/* Force close: ends every copy of an app (and what it started) right away, for when it's stuck or won't close */
calls.forceClose = async (a) => {
  const x = APPS.find((y) => y.key === a.key);
  if (!x || !x.win || x.key === "hub") throw new Error("That can't be force closed from here.");
  if (x.win.service) throw new Error(x.name + " runs as a Windows service: stop it from its own window.");
  if (!(await isRunning(exeOf(x)))) return { note: x.name + " isn't running." };
  const r = await require("./agdialog").box(win, { type: "warning", title: "Force close " + x.name, noLink: true, defaultId: 1, cancelId: 1,
    message: "Force close " + x.name + "?",
    detail: forceNote(x),
    buttons: ["Force close", "Cancel"] });
  if (r.response !== 0) return { cancelled: true };
  const ok = await closeApp(exeOf(x));
  return { note: ok ? x.name + " was force closed." : OSN + " couldn't close " + x.name + " (it may need admin)." };
};

ipcMain.handle("hub", async (_e, name, args) => {
  try { return calls[name] ? await calls[name](args || {}) : { error: "Not found" }; }
  catch (e) { return { error: e.message || "Something went wrong." }; }
});

/* ------------------------------------------------------------------ window + tray */
/* Bringing the window forward never changes its size: Windows' "show" un-maximizes a maximized window, so it's
   only used when the window is hidden, and a maximized window stays maximized. */
function agShow(w) { const max = w.isMaximized(); if (!w.isVisible()) w.show(); if (w.isMinimized()) w.restore(); if (max && !w.isMaximized()) w.maximize(); w.focus(); }
function showWindow() { if (!win || win.isDestroyed()) createWindow(); else agShow(win); }
function createWindow() {
  win = new BrowserWindow({ width: 620, height: 900, minWidth: 400, minHeight: 420, title: "aGoldenHub", autoHideMenuBar: true, backgroundColor: "#121417", show: !startHidden || !!win,
    icon: path.join(__dirname, "icon.png"), webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (String(url).split("#")[0] === String(win.webContents.getURL()).split("#")[0]) return;      // the page reloading itself (a new language): allowed
    if (!url.startsWith("file://")) e.preventDefault(); });
  win.loadFile(path.join(__dirname, "web", "index.html"));
  require("./tray").attach(win, { noStart: true, ownClose: true, name: "aGoldenHub", tray: () => tray, ui: {"row": "swb", "spots": [["#settings", "append"]]} });   // the "Minimize to the system tray" switch
  // the X: only "Close to the system tray" decides (off: it quits, whatever else is on)
  win.on("close", (e) => { if (!quitting && require("./tray").close()) { e.preventDefault(); win.hide(); } else if (!quitting && !require("./tray").okToQuit()) e.preventDefault(); });
  // coming back to the window looks at what's installed again, but not more than once a minute (it asks for versions and searches folders)
  let focusAt = 0;
  win.on("focus", () => { if (Date.now() - focusAt < 60000) return; focusAt = Date.now(); win.webContents.executeJavaScript("window.hubRefresh&&window.hubRefresh()").catch(() => {}); });
}
app.on("second-instance", showWindow);
app.whenReady().then(async () => {
  ulog("aGoldenHub " + app.getVersion() + " starts" + (process.argv.includes("--hidden") ? " (hidden)" : ""));
  helperStart();                               // warm by the time the window asks what's running
  setTimeout(() => { if (D.useTrack) trackUse(); else if (D.use || D.lastOpened || D.lastFront) { delete D.use; delete D.lastOpened; delete D.lastFront; save(); } }, 5000);          // only when "Sort my apps by how much I use them" is on; off: what an earlier version noted is forgotten
  loadData();
  if (LNX) { applyMenu(); if (D.startup) applyStartup(); }      // entries follow the AppImage if it was moved
  createWindow();
  try {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, "icon.png")).resize({ width: 16, height: 16 }));
    tray.setToolTip("aGoldenHub");
    trayMenu();
    tray.on("click", showWindow);
    // Windows opens the menu on right-click by itself (it's set with setContextMenu, so there's no right-click event to
    // catch): the mouse coming over the icon re-checks quietly instead, at most once a minute, so the menu is current
    let trayAt = 0;
    tray.on("mouse-move", () => { if (Date.now() - trayAt < 60000) return; trayAt = Date.now(); status(false).then(trayMenu).catch(() => {}); });
  } catch {}
  setTimeout(backgroundCheck, 8000);
  setInterval(backgroundCheck, CHECK_EVERY);
});
app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => { ulog("aGoldenHub quits");  quitting = true; try { clearInterval(fgProc); AH.stop(); } catch {} if (fgDirty) save(); });
