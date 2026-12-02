// The lookup under My speakers: busy or not, and the line under the name field.
class Lookup {
	busy = $state(false);
	message = $state('');
	/** what is typed in the name field */
	name = $state('');
	/** the speaker whose specs are open for editing */
	editing = $state<string | null>(null);
}

export const lookup = new Lookup();
