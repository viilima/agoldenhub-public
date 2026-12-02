// The way in to this package: page code every aGolden page shares that needs the DOM but draws nothing.
export { read, readJson, remove, write, writeJson } from './storage.js';
export {
	type AndroidHost,
	type DesktopHost,
	type HostBridge,
	type HostBridgeOptions,
	hostBridge
} from './bridge.js';
