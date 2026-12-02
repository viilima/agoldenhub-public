/* aGolden kit: the language on the app's own side (tray menu, pop-ups, notifications, files it writes). The page tells
 * it which language is in use (kit i18n.html → trayOpt {__x:"lang"}); the texts come from the same files as the page
 * (lang/<code>.json and lang/kit/<code>.json next to the page). English is the key: t("Quit"), t("{1} files", n). */
"use strict";
const fs = require("fs"), path = require("path");
let CODE = "en", D = {};
const listeners = [];
function read(f) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return {}; } }
exports.set = (code, pageDir) => {
  code = String(code || "en"); if (code === CODE && Object.keys(D).length) return;
  CODE = code; D = {};
  if (code !== "en" && pageDir) Object.assign(D, read(path.join(pageDir, "lang", "kit", code + ".json")), read(path.join(pageDir, "lang", code + ".json")));
  for (const f of listeners) { try { f(CODE); } catch {} }
};
exports.code = () => CODE;
// "{1} min ago"-style keys, and whole texts line by line (the same as the page's agI18n.text)
let PAT = [], PATFOR = null;
function pats() {
  if (PATFOR === D) return PAT; PATFOR = D; PAT = [];
  for (const k of Object.keys(D)) if (/\{\d\}/.test(k) && k[0] !== "_") {
    try { PAT.push([new RegExp("^" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{(\d)\\\}/g, "([\\s\\S]*?)") + "$"), k, (k.match(/\{\d\}/g) || []).map((m) => +m[1])]); } catch {}
  }
  PAT.sort((a, b) => b[1].replace(/\{\d\}/g, "").length - a[1].replace(/\{\d\}/g, "").length);
  return PAT;
}
const look = (s) => {
  const n = String(s).replace(/\s+/g, " ").trim(); if (!n || CODE === "en") return null;
  if (Object.prototype.hasOwnProperty.call(D, n)) return D[n];
  for (const [re, k, nums] of pats()) { const m = re.exec(n); if (!m) continue; const vals = {}; nums.forEach((num, j) => { const v = m[j + 1]; vals[num] = Object.prototype.hasOwnProperty.call(D, v) ? D[v] : v; }); return D[k].replace(/\{(\d)\}/g, (x, d) => (vals[d] != null ? vals[d] : x)); }
  return null;
};
exports.look = look;
exports.text = (s) => {
  if (CODE === "en" || s == null) return s;
  return String(s).split("\n").map((line) => {
    const m = /^(\s*[-•*#=]*\s*)(.*?)(\s*)$/.exec(line), lead = m[1], body = m[2], tail = m[3]; if (!body) return line;
    const ex = Object.prototype.hasOwnProperty.call(D, body.replace(/\s+/g, " ")) ? D[body.replace(/\s+/g, " ")] : null; if (ex != null) return lead + ex + tail;
    const kv = /^([^:]{2,60}):(\s+)(.*)$/.exec(body);
    if (kv && Object.prototype.hasOwnProperty.call(D, kv[1].trim())) { const v = look(kv[3]); return lead + D[kv[1].trim()] + (CODE === "fr" ? " :" : ":") + kv[2] + (v != null ? v : kv[3]) + tail; }
    const tr = look(body); if (tr != null) return lead + tr + tail;
    return line;
  }).join("\n");
};
exports.onChange = (f) => listeners.push(f);
exports.t = (s, ...vals) => {
  s = String(s); const key = s.replace(/\s+/g, " ").trim();
  const tr = CODE !== "en" && Object.prototype.hasOwnProperty.call(D, key) ? D[key] : key;
  return s.match(/^\s*/)[0] + tr.replace(/\{(\d)\}/g, (m, n) => (vals[n - 1] != null ? String(vals[n - 1]) : m)) + (key ? s.match(/\s*$/)[0] : "");
};
// remembered, so what the app writes before its page opens (a report made while it starts hidden) is in the language too
const memo = () => { try { return path.join(require("electron").app.getPath("userData"), "lang.json"); } catch { return ""; } };
let pageDirSeen = "";
try { const m = JSON.parse(fs.readFileSync(memo(), "utf8")); if (m && m.code && m.dir) { pageDirSeen = m.dir; exports.set(m.code, m.dir); } } catch {}
const setOnly = exports.set;
exports.set = (code, pageDir) => { setOnly(code, pageDir || pageDirSeen); try { if (pageDir) pageDirSeen = pageDir; fs.writeFileSync(memo(), JSON.stringify({ code: String(code), dir: pageDirSeen })); } catch {} };
// global tl() for the app's own files (the same words as the page)
if (typeof global !== "undefined" && !global.tl) global.tl = exports.t;
