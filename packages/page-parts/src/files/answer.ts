// What the desktop app answers on trayOpt({ __x: 'folder', v }) (@agoldenhub/desktop-kit shell/files-folder.ts),
// narrowed: the folder, whether the user chose it, and what a change moved.
import { asNumber, asString, asStrings, isRecord } from '@agoldenhub/types';

export interface FolderAnswer {
	dir: string;
	custom: boolean;
	moved: number;
	left: number;
	failed: string[];
}

export function folderAnswer(v: unknown): FolderAnswer | null {
	if (!isRecord(v) || typeof v.dir !== 'string' || !v.dir) return null;
	return {
		dir: asString(v.dir),
		custom: v.custom === true,
		moved: asNumber(v.moved, 0),
		left: asNumber(v.left, 0),
		failed: asStrings(v.failed)
	};
}

/** the line after a change: what moved, stayed or couldn't move ('' when nothing happened) */
export function changeLine(
	a: FolderAnswer,
	t: {
		moved: (n: number) => string;
		left: (n: number) => string;
		failed: (names: string) => string;
	}
): string {
	return [
		a.moved ? t.moved(a.moved) : '',
		a.left ? t.left(a.left) : '',
		a.failed.length ? t.failed(a.failed.join(', ')) : ''
	]
		.filter(Boolean)
		.join(' ');
}
