// The Back key (Android's, and the desktop shell's): what is on screen asks for it with onBack, the newest first; the
// page gives goBack to the host as window.agBack.
const handlers: (() => boolean)[] = [];

/**
 * Something that wants the Back key while it is on screen. The newest is asked first; the answer true means it dealt
 * with it. Returns what takes it away again.
 */
export function onBack(handler: () => boolean): () => void {
	handlers.push(handler);
	return () => {
		const index = handlers.lastIndexOf(handler);
		if (index >= 0) handlers.splice(index, 1);
	};
}

/** false: nothing is left to go back from (the phone then leaves the app) */
export function goBack(): boolean {
	for (let index = handlers.length - 1; index >= 0; index--) if (handlers[index]?.()) return true;
	return false;
}
