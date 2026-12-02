// Two Settings switches the Timers page reads: show the note boxes (`ff.notes`; hiding them keeps the notes) and group
// the log by day (`ff.groupDay`). Both JSON booleans, off unless saved `true`, as the earlier app kept them.
import { readJson, writeJson } from '@agoldenhub/page';

export const NOTES_KEY = 'ff.notes';
export const GROUP_DAY_KEY = 'ff.groupDay';

class LogPrefs {
	notes = $state(readJson(NOTES_KEY) === true);
	groupDay = $state(readJson(GROUP_DAY_KEY) === true);

	setNotes(on: boolean): void {
		this.notes = on;
		writeJson(NOTES_KEY, on);
	}

	setGroupDay(on: boolean): void {
		this.groupDay = on;
		writeJson(GROUP_DAY_KEY, on);
	}
}

export const logPrefs = new LogPrefs();
