// What every host has (browser, Electron main, Node), declared without pulling in DOM or Node types: this code must
// run in all of them. The two timer functions, and Web Crypto's random source.
declare function setTimeout(callback: () => void, ms?: number): unknown;
declare function clearTimeout(id: unknown): void;
declare const crypto: { getRandomValues<T extends Uint32Array>(array: T): T };
