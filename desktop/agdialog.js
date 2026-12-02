/* Shared file: kept the same in every app that uses it (one source, copied out to each). */
/* The app's own pop-ups, drawn by the app in its own colours (never Windows' or Linux's grey message boxes).
 *   const r = await require("./agdialog").box(win, { type, title, message, detail, buttons, defaultId, cancelId,
 *                                                    checkboxLabel, checkboxChecked })
 *   -> { response: <index of the button pressed>, checkboxChecked }      (the same answer as dialog.showMessageBox)
 * A small window of the app's own, centred on the app's window (or on the screen when it has none yet), that stays on
 * top of it until it's answered. Enter presses the default button, Esc the cancel one. Nothing in it can run code:
 * every text is put in as plain text. */
"use strict";
const { BrowserWindow, screen } = require("electron");

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
:root{--bg:#14161a;--panel:#1c1f25;--line:#2c3038;--text:#e8e6df;--dim:#9a9aa0;--gold:#e3b341;--bad:#e5534b}
html.light{--bg:#f3f4f6;--panel:#ffffff;--line:#d9dce1;--text:#1d2026;--dim:#5d636e;--gold:#b8860b}
html.amoled{--bg:#000;--panel:#0b0b0d;--line:#24262b}
html,body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 "Segoe UI",system-ui,sans-serif;overflow:hidden;user-select:none}
.b{border:1px solid var(--gold);background:var(--panel);margin:0;padding:18px 18px 14px;box-sizing:border-box;min-height:100vh;display:flex;flex-direction:column}
.h{display:flex;gap:8px;align-items:center;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--gold);font-weight:700;margin-bottom:8px;-webkit-app-region:drag}
h1{font-size:16px;margin:0 0 8px;font-weight:700}
.d{white-space:pre-wrap;word-wrap:break-word;color:var(--dim);font-size:13px;margin:0 0 12px;user-select:text;max-height:52vh;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--gold) transparent}
.d::-webkit-scrollbar{width:8px}.d::-webkit-scrollbar-thumb{background:var(--gold);border-radius:2px}
label{display:flex;gap:8px;align-items:flex-start;font-size:13px;margin:0 0 12px;cursor:pointer}
label input{accent-color:var(--gold);margin-top:3px}
.r{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:auto}
button{font:inherit;font-weight:600;padding:7px 14px;border-radius:3px;border:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer}
button.def{background:var(--gold);border-color:var(--gold);color:#14161a}
button.warn.def{background:var(--bad);border-color:var(--bad);color:#fff}
button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
</style></head><body><div class="b"><div class="h"><span id="t"></span></div><h1 id="m"></h1><div class="d" id="d"></div><label id="cl" hidden><input type="checkbox" id="c"><span id="ct"></span></label><div class="r" id="r"></div></div>
<script>
const O = JSON.parse(decodeURIComponent(location.hash.slice(1)));
document.documentElement.className = O.theme || "";
const $ = (i) => document.getElementById(i);
$("t").textContent = O.title || ""; $("m").textContent = O.message || ""; $("d").textContent = O.detail || ""; if (!O.detail) $("d").hidden = true;
if (O.checkboxLabel) { $("cl").hidden = false; $("ct").textContent = O.checkboxLabel; $("c").checked = !!O.checkboxChecked; }
const done = (i) => { document.title = "res:" + JSON.stringify({ response: i, checkboxChecked: $("c").checked }); };
(O.buttons || ["OK"]).forEach((t, i) => { const b = document.createElement("button"); b.textContent = t; if (i === O.defaultId) b.className = "def" + (O.type === "warning" ? " warn" : ""); b.onclick = () => done(i); $("r").appendChild(b); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") done(O.cancelId); if (e.key === "Enter" && !(document.activeElement && document.activeElement.tagName === "BUTTON")) done(O.defaultId); });
const def = $("r").children[O.defaultId]; if (def) def.focus();
requestAnimationFrame(() => { document.title = "size:" + Math.ceil(document.querySelector(".b").scrollHeight); });
</script></body></html>`;

async function themeOf(win) {
  try { if (win && !win.isDestroyed()) { const t = await win.webContents.executeJavaScript('(function(){try{return localStorage.getItem("agolden-theme")||""}catch(e){return ""}})()', true); if (t === "light" || t === "amoled") return t; } } catch {}
  return "";
}

exports.box = async function (win, opts) {
  if (win && !(win instanceof BrowserWindow) && typeof win === "object" && !opts) { opts = win; win = null; }
  opts = Object.assign({ buttons: ["OK"], defaultId: 0 }, opts || {});
  const buttons = opts.buttons && opts.buttons.length ? opts.buttons : ["OK"];
  const cancelId = typeof opts.cancelId === "number" ? opts.cancelId : buttons.length - 1;
  const parent = win && !win.isDestroyed() ? win : null;
  const o = { type: opts.type || "info", title: opts.title || "", message: opts.message || "", detail: opts.detail || "", buttons, defaultId: opts.defaultId || 0, cancelId,
    checkboxLabel: opts.checkboxLabel || "", checkboxChecked: !!opts.checkboxChecked, theme: await themeOf(parent) };
  const W = 520;
  const d = new BrowserWindow({ width: W, height: 220, useContentSize: true, parent: parent || undefined, modal: !!parent, show: false, frame: false, resizable: false,
    minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: !!parent, alwaysOnTop: !parent, title: o.title || o.message, backgroundColor: o.theme === "light" ? "#f3f4f6" : o.theme === "amoled" ? "#000000" : "#14161a",
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: true } });
  d.setMenu(null);
  return await new Promise((resolve) => {
    let answered = false;
    const finish = (r) => { if (answered) return; answered = true; resolve(r); try { if (!d.isDestroyed()) d.destroy(); } catch {} };
    d.webContents.on("will-navigate", (e) => e.preventDefault());
    d.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    d.on("page-title-updated", (e, title) => {
      e.preventDefault();
      if (title.startsWith("size:")) {
        const h = Math.min(Math.max(140, Number(title.slice(5)) || 220), 640);
        d.setContentSize(W, h);
        const area = parent ? parent.getBounds() : screen.getPrimaryDisplay().workArea;
        d.setPosition(Math.round(area.x + (area.width - W) / 2), Math.round(area.y + (area.height - h) / 2));
        if (!d.isVisible()) { d.show(); d.focus(); }
      } else if (title.startsWith("res:")) {
        let r = { response: cancelId, checkboxChecked: false }; try { r = JSON.parse(title.slice(4)); } catch {}
        finish(r);
      }
    });
    d.on("closed", () => finish({ response: cancelId, checkboxChecked: false }));
    d.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(PAGE) + "#" + encodeURIComponent(JSON.stringify(o)));
  });
};
