// ✨ Explain it's fixed values: the request the released app sent, the key's names. Data only.
import type { Level } from '#lib/components/report/index.js';

/** the app's name, as ask() is told it */
export const APP_NAME = 'agoldenspecs';
export const MODEL = 'claude-sonnet-5-5';
export const MAX_TOKENS = 1500;

/** the level the report is read at for Claude: Detailed */
export const EXPLAIN_LEVEL: Level = 2;
/** the report's text is cut here (characters), as released */
export const TEXT_MAX = 40000;

/** the question around the report's text (English, as released: Claude answers in plain words either way) */
export const QUESTION_BEFORE = "Here is a device's spec report:\n\n";
export const QUESTION_AFTER =
	"\n\nExplain it for its owner in plain words (Markdown, short): 1) what this device is and what it's good at, 2) its weak spots, 3) what to upgrade first if anything (and a rough price in Canadian dollars), 4) anything in the report that looks wrong or worth checking. Keep it under 300 words.";

/** the key's name in the host's vault, and the raw localStorage entry the released page kept it in without one */
export const KEY_NAME = 'agc.key';
