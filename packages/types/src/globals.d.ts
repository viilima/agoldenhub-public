// The two timer functions every host has (browser, Electron main, Node), without pulling in DOM or Node types: this
// code must run in both.
declare function setTimeout(callback: () => void, ms?: number): unknown;
declare function clearTimeout(id: unknown): void;
