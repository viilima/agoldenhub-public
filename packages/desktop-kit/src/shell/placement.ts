/* Where the window was: reopening the app puts it back on the same monitor, at the same place and size (and maximized
 * if it was). If that monitor isn't connected any more, the window opens where it normally would. Kept in window.json
 * beside the app's other data; tray.ts reads it before the window opens (prepare()) and attaches it. */
import path from 'node:path';
import { app, screen } from 'electron';
import type { BrowserWindow } from 'electron';
import { isRecord, readJson, serial, writeFileAtomic, writeFileAtomicSync } from '../base/index.js';

const placed = new WeakSet();
const placeFile = (): string => path.join(app.getPath('userData'), 'window.json');
/** window.json as it was read or last written: read before the window opens (prepare()) */
let savedPlace: unknown = null;
/** reads window.json into savedPlace (nothing when it is missing or unreadable) */
export async function readPlacement(): Promise<void> {
	savedPlace = await readJson(placeFile()).catch(() => null);
}
export function placement(w: BrowserWindow): void {
	if (placed.has(w)) return;
	placed.add(w);
	const file = placeFile();
	place(w, savedPlace);
	let t: ReturnType<typeof setTimeout> | undefined;
	// the window's place as it is now, null while it shouldn't be kept (gone, minimized, full screen)
	const now = () => {
		if (w.isDestroyed() || w.isMinimized() || w.isFullScreen()) return null;
		const max = w.isMaximized(),
			b = max ? w.getNormalBounds() : w.getBounds(),
			d = screen.getDisplayMatching(max ? w.getBounds() : b);
		return { b, max, display: String(d.id), db: d.bounds };
	};
	let closed = false;
	const write = serial(async () => {
		const at = closed ? null : now();
		if (!at) return;
		savedPlace = at;
		await writeFileAtomic(file, JSON.stringify(at));
	});
	const later = () => {
		clearTimeout(t);
		t = setTimeout(() => {
			void write();
		}, 500);
	};
	w.on('move', later);
	w.on('resize', later);
	w.on('maximize', later);
	w.on('unmaximize', later);
	w.on('close', () => {
		clearTimeout(t);
		closed = true;
		// synchronous on purpose: closing the window can be the last thing before the app quits, and an async write
		// still on its way then would be lost. Both writes replace the file whole (each its own temporary file), so
		// one still on its way can't leave it half-written
		try {
			const at = now();
			if (!at) return;
			savedPlace = at;
			writeFileAtomicSync(file, JSON.stringify(at));
		} catch {}
	});
}
/** puts the window back where window.json says it was, if that monitor is still there */
function place(w: BrowserWindow, saved: unknown): void {
	try {
		if (w.isDestroyed()) return;
		const b = isRecord(saved) && isRecord(saved.b) ? saved.b : null;
		if (isRecord(saved) && b) {
			const ds = screen.getAllDisplays(),
				db = isRecord(saved.db) ? saved.db : {};
			const d =
				ds.find(
					(x) =>
						String(x.id) === String(saved.display) &&
						(!db.width || (x.bounds.width === db.width && x.bounds.height === db.height))
				) ||
				ds.find(
					(x) =>
						x.bounds.x === db.x &&
						x.bounds.y === db.y &&
						x.bounds.width === db.width &&
						x.bounds.height === db.height
				);
			if (d) {
				const wa = d.workArea,
					[mw, mh] = w.getMinimumSize();
				if (
					typeof b.x !== 'number' ||
					typeof b.y !== 'number' ||
					typeof b.width !== 'number' ||
					typeof b.height !== 'number'
				)
					throw new Error('window.json: bad bounds'); // caught below: the window opens where it normally would
				const width = Math.max(mw || 0, Math.min(b.width, wa.width)),
					height = Math.max(mh || 0, Math.min(b.height, wa.height));
				const x = Math.max(wa.x, Math.min(b.x, wa.x + wa.width - width)),
					y = Math.max(wa.y, Math.min(b.y, wa.y + wa.height - height));
				w.setBounds({ x, y, width, height });
				if (saved.max) {
					if (w.isVisible()) w.maximize();
					else
						w.once('show', () => {
							try {
								w.maximize();
							} catch {}
						});
				}
			}
		}
	} catch {}
}
