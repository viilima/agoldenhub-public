// What the host (the Electron preload, or the Android WebView) puts on `window`, and what the page puts there for the
// host to call, in one place: add them as `declare global { interface Window { … } }`. Everything the host injects
// is optional, since a plain browser has none of it.
export {};
