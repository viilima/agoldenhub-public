// The sound's code: copy it, load one.
// sound/actions.ts itself: sound/index.js would be a cycle (SoundCard shows CodeField, whose actions these are)
import { change } from '#lib/components/sound/actions.js';
import { making } from '#lib/components/file/data.js';
import { toast } from '#lib/state/index.js';
import { codeRead } from './model.js';
import { texts } from './texts.js';

/** puts the code on the clipboard; false when there is none here (or it was refused): copy it from the field by hand */
export async function copyCode(code: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(code);
		toast.show(texts.copied);
		return true;
	} catch {
		toast.show(texts.copyByHand);
		return false;
	}
}

/** the sound in `text`, exactly (locks don't apply); false when there is none or the file is being made */
export function loadCode(text: string): boolean {
	const params = codeRead(text);
	if (!params) {
		toast.show(texts.notACode);
		return false;
	}
	if (making.busy) return false;
	change(params);
	toast.show(texts.loaded);
	return true;
}
