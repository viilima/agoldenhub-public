// The file being made: busy or not, how far, and what came of the last one.
export type Outcome =
	| { readonly kind: 'none' }
	| {
			readonly kind: 'done';
			readonly path: string;
			readonly seconds: number;
			readonly bytes: number;
	  }
	| { readonly kind: 'stopped' }
	| { readonly kind: 'failed'; readonly code: string };

class Making {
	busy = $state(false);
	/** 0…1 */
	progress = $state(0);
	/** what is happening ('noise', 'mp3' with its %, 'writing' with its %) */
	phase = $state<{
		readonly name: 'noise' | 'mp3' | 'pack' | 'writing';
		readonly pct?: number;
	} | null>(null);
	outcome = $state<Outcome>({ kind: 'none' });
	/** the host is finishing the file: too late to cancel */
	ending = $state(false);
	/** Cancel was pressed (and the host told) */
	stopAsked = false;
}

export const making = new Making();
