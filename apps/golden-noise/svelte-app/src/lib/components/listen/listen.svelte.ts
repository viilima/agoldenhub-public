// Listen: whether the preview plays, and the one Preview that plays it (engine/preview.ts).
import { Preview } from '#lib/engine/preview.js';

class Listen {
	playing = $state(false);
	preview = new Preview();
}

export const listen = new Listen();
