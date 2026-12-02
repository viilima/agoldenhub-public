// The update line at the top of the window: what the last check said, and a newer version waiting.
class UpdateLine {
	busy = $state(false);
	message = $state('');
	/** the newer version found, or '' */
	latest = $state('');
}

export const updateLine = new UpdateLine();
