// What the alarm sound controls in Settings do: sound files the user picked go into the alarm sound list, each kept
// as a data: URL (as the list stores them). The files that could not be added come back with why, for the page to say.
import { readAsDataUrl } from '@agoldenhub/page';
import { alarmSounds, MAX_SOUND_BYTES } from '#lib/components/timesup/index.js';

/** why a picked file was not added: the list is full, the file is over MAX_SOUND_BYTES, or it could not be read */
export type SkipReason = 'full' | 'tooBig' | 'unreadable';

export interface Skipped {
	readonly name: string;
	readonly reason: SkipReason;
}

/** adds the picked files to the end of the list, in the order picked; returns the ones that were not added */
export async function addSounds(files: readonly File[]): Promise<Skipped[]> {
	const skipped: Skipped[] = [];
	for (const file of files) {
		const reason = await addSound(file);
		if (reason) skipped.push({ name: file.name, reason });
	}
	return skipped;
}

async function addSound(file: File): Promise<SkipReason | null> {
	if (alarmSounds.full) return 'full';
	if (file.size > MAX_SOUND_BYTES) return 'tooBig';
	const data = await readAsDataUrl(file);
	if (!data) return 'unreadable';
	return alarmSounds.add(file.name, data) ? null : 'full';
}
