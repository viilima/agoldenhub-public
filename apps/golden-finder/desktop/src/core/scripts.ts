/* The two scripts run inside an engine's hidden window (as the released app's web/harvest.js and web/post.js). Kept as
 * text here, not as files beside the code, because only out/ ships. String.raw: the regular expressions' backslashes
 * stay as written. */

/**
 * HARVEST: every web address on the results page (links, pictures and their srcset, data-* attributes, and anything
 * that looks like one in the HTML, also inside other addresses' query strings), at most 6000 of 2000 characters each,
 * with the page's address, title and the start of its text. Answers
 * `{ href, title, urls, text, height }`.
 */
export const HARVEST = String.raw`(() => {
  const out = new Set(), add = (u) => {
    if (typeof u !== "string" || out.size > 6000) return;
    u = u.trim(); if (u.startsWith("//")) u = "https:" + u;
    if (!/^https?:\/\//i.test(u) || u.length > 2000) return;
    out.add(u);
    try { const q = new URL(u).searchParams; for (const [, v] of q) { if (/^https?:\/\//i.test(v)) add(v); else if (/^https?%3A/i.test(v)) { try { add(decodeURIComponent(v)); } catch (e) {} } } } catch (e) {}
  };
  try {
    for (const a of document.querySelectorAll("a[href]")) add(a.href);
    for (const i of document.querySelectorAll("img,source,video")) { add(i.currentSrc); add(i.src); add(i.getAttribute("data-src") || ""); const ss = i.getAttribute("srcset"); if (ss) for (const p of ss.split(",")) { try { add(new URL(p.trim().split(/\s+/)[0], location.href).href); } catch (e) {} } }
    for (const e of document.querySelectorAll("*")) for (const at of e.attributes) if (at.name.startsWith("data-") && at.value.includes("http") && at.value.length < 20000) { const m = at.value.replace(/&amp;/g, "&").replace(/\\\//g, "/").replace(/\\u002[fF]/g, "/").replace(/\\u0026/g, "&").match(/https?:\/\/[^\s"'<>\\)]+/g); if (m) m.forEach(add); }
    const html = document.documentElement.outerHTML.slice(0, 6e6).replace(/&quot;|&#34;|&#x22;/g, '"').replace(/&amp;/g, "&").replace(/\\\//g, "/").replace(/\\u002[fF]/g, "/").replace(/\\u003[dD]/g, "=").replace(/\\u0026/g, "&");
    const m = html.match(/https?:\/\/[^\s"'<>\\)]+/g); if (m) m.forEach(add);
  } catch (e) {}
  const txt = (document.body ? document.body.innerText : "").slice(0, 3000);
  return { href: location.href, title: document.title, urls: [...out], text: txt, height: document.documentElement.scrollHeight };
})()`;

/**
 * POST: a function expression; called with `{ action, fields, fileField, name, mime, b64 }` it builds the engine's own
 * upload form (fields whose value is "@b64" get the picture as base64; `fileField` gets it as a file) and submits it.
 */
export const POST = String.raw`(function (P) {
  var f = document.createElement("form"); f.method = "POST"; f.action = P.action; f.enctype = "multipart/form-data"; f.acceptCharset = "utf-8";
  for (var k in P.fields) { var i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = P.fields[k] === "@b64" ? P.b64 : P.fields[k]; f.appendChild(i); }
  if (P.fileField) {
    var bin = atob(P.b64), u = new Uint8Array(bin.length); for (var n = 0; n < bin.length; n++) u[n] = bin.charCodeAt(n);
    var inp = document.createElement("input"); inp.type = "file"; inp.name = P.fileField;
    var dt = new DataTransfer(); dt.items.add(new File([u], P.name, { type: P.mime })); inp.files = dt.files; f.appendChild(inp);
  }
  (document.body || document.documentElement).appendChild(f); f.submit(); return true;
})`;

/** scrolls to the bottom, to wake lists that load more as they come into view */
export const SCROLL = 'window.scrollTo(0, document.documentElement.scrollHeight)';
