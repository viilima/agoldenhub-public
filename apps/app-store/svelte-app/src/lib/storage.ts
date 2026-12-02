// What this device remembers (localStorage). Storage can be missing or full, so nothing here ever throws:
// a failed read gives the fallback, a failed write is ignored.

export function read(key: string, fallback: string | null = null): string | null {
	try {
		return localStorage.getItem(key) ?? fallback;
	} catch {
		return fallback;
	}
}

export function write(key: string, value: string | number): void {
	try {
		localStorage.setItem(key, String(value));
	} catch {}
}

export function remove(key: string): void {
	try {
		localStorage.removeItem(key);
	} catch {}
}

/** the stored value, or null when there is none or it can't be read; what it holds is up to the caller to check */
export function readJson(key: string): unknown {
	try {
		return JSON.parse(read(key) || 'null');
	} catch {
		return null;
	}
}

export function writeJson(key: string, value: unknown): void {
	try {
		write(key, JSON.stringify(value));
	} catch {}
}
