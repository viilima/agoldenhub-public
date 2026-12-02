/* aGolden kit: talks to the app's helper program (helper/AgHelper.cs, built into native\aghelper.exe by the app's own
 * GitHub build). Windows only. It's started once, when first needed, and asked one-line questions; it has no window
 * and runs nothing else. If it's missing or stops answering, ask() gives null and the app does without.
 *   const H = require("./aghelper");   await H.ask("fg")  ->  "brave"   (or null) */
"use strict";
const path = require("path"), fs = require("fs"), { spawn } = require("child_process");
const S = { proc: null, ready: false, queue: [], buf: "", fails: 0, quitting: false, waiters: [] };

// run from C:\Users\<you>\aGolden\<app>\bin, never from Temp: copied there and checked (SHA-256) by home.js
function exePath() {
  const { app } = require("electron");
  try { const p = require("./home").helper(path.join("native", "aghelper.exe")); if (p) return p; } catch {}
  const dev = path.join(__dirname, "native", "aghelper.exe");
  return !app.isPackaged && fs.existsSync(dev) ? dev : "";
}
function start() {
  if (process.platform !== "win32" || S.proc || S.quitting || S.fails > 5) return;
  const exe = exePath(); if (!exe) { S.fails = 99; return; }
  let pr; try { pr = spawn(exe, ["--agolden"], { stdio: ["pipe", "pipe", "ignore"] }); } catch { S.fails++; return; }
  S.proc = pr; S.ready = false; S.buf = ""; S.queue = [];
  pr.stdout.setEncoding("utf8");
  pr.stdout.on("data", (d) => {
    S.buf += d; let i;
    while ((i = S.buf.indexOf("\n")) >= 0) {
      const line = S.buf.slice(0, i).replace(/\r$/, ""); S.buf = S.buf.slice(i + 1);
      if (!S.ready) { if (line.trim() === "ready") { S.ready = true; S.fails = 0; for (const w of S.waiters.splice(0)) w(); } continue; }
      const q = S.queue.shift(); if (q) { clearTimeout(q.t); q.done(line); }
    }
  });
  const gone = () => {
    if (S.proc !== pr) return;
    S.proc = null; S.ready = false;
    for (const q of S.queue.splice(0)) { clearTimeout(q.t); q.done(null); }
    for (const w of S.waiters.splice(0)) w();
    if (!S.quitting) S.fails++;
  };
  pr.on("exit", gone); pr.on("error", gone); pr.stdin.on("error", () => {});
}
/** One question. Resolves to the one-line answer, or null when the helper can't answer. Starts it (and waits up to 5 s
 *  for it to be ready) the first time. */
async function ask(cmd, ms) {
  if (process.platform !== "win32" || /[\r\n]/.test(cmd)) return null;
  start();
  if (S.proc && !S.ready) await new Promise((r) => { S.waiters.push(r); setTimeout(r, 5000); });
  if (!S.proc || !S.ready) return null;
  const pr = S.proc;
  return new Promise((done) => {
    // no answer in time: answers would be out of step from here on, so this one is ended and the next ask starts a new one
    const q = { done, t: setTimeout(() => { if (S.proc === pr) { try { pr.kill(); } catch {} } }, ms || 4000) };
    S.queue.push(q);
    try { pr.stdin.write(cmd + "\n"); } catch { clearTimeout(q.t); S.queue.pop(); done(null); }
  });
}
function stop() { S.quitting = true; if (S.proc) { try { S.proc.stdin.end(); } catch {} try { S.proc.kill(); } catch {} } }
try { require("electron").app.on("will-quit", stop); } catch {}
module.exports = { ask, start, stop, ready: () => S.ready, available: () => process.platform === "win32" && S.fails <= 5 };
