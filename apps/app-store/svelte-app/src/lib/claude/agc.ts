// Claude for the hub ("What's new"), with the key from key.ts, sent from the page with fetch (@agoldenhub/page claude).
import { claude } from '@agoldenhub/page';
import { claudeKey } from './key.js';

export const AGC = claude({ key: claudeKey });
