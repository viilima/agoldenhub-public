// Where the list of alarm sounds lives: IndexedDB "ff-asounds", object store "s", key "list" (sound files are too big
// to keep several in localStorage), as the earlier aGoldenTimer kept it. Nothing here throws: no IndexedDB, or a
// failed read, gives null; a failed write is ignored.

export interface SoundStore {
	/** what is stored, unchecked (parse it with parseSoundList) */
	load(): Promise<unknown>;
	save(list: unknown): Promise<void>;
}

const DB_NAME = 'ff-asounds';
const STORE = 's';
const LIST_KEY = 'list';

function open(): Promise<IDBDatabase | null> {
	return new Promise((resolve) => {
		try {
			const request = indexedDB.open(DB_NAME, 1);
			request.onupgradeneeded = () => {
				request.result.createObjectStore(STORE);
			};
			request.onsuccess = () => {
				resolve(request.result);
			};
			request.onerror = () => {
				resolve(null);
			};
		} catch {
			resolve(null);
		}
	});
}

export const idbSoundStore: SoundStore = {
	async load() {
		const db = await open();
		if (!db) return null;
		return new Promise((resolve) => {
			try {
				const request = db.transaction(STORE).objectStore(STORE).get(LIST_KEY);
				request.onsuccess = () => {
					resolve(request.result);
				};
				request.onerror = () => {
					resolve(null);
				};
			} catch {
				resolve(null);
			}
		});
	},
	async save(list) {
		const db = await open();
		if (!db) return;
		await new Promise<void>((resolve) => {
			try {
				const transaction = db.transaction(STORE, 'readwrite');
				transaction.objectStore(STORE).put(list, LIST_KEY);
				transaction.oncomplete = () => {
					resolve();
				};
				transaction.onerror = () => {
					resolve();
				};
			} catch {
				resolve();
			}
		});
	}
};
