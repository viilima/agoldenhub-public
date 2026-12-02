// ✨ Explain it on screen: nothing yet, a line instead of an answer (no report, no key), Claude reading, its answer
// as blocks to draw, or why there is none.
import type { MdBlock } from '@agoldenhub/page';

export type ExplainStatus =
	| { readonly kind: 'idle' }
	| { readonly kind: 'waitScan' }
	| { readonly kind: 'needKey' }
	| { readonly kind: 'reading' }
	| { readonly kind: 'answer'; readonly blocks: readonly MdBlock[] }
	| { readonly kind: 'failed'; readonly why: string };

class ExplainState {
	status = $state.raw<ExplainStatus>({ kind: 'idle' });

	get busy(): boolean {
		return this.status.kind === 'reading';
	}
}

export const explain = new ExplainState();
