// The saved level (`agoldenspecs:level`): a whole number 0…3 as the released app wrote it; anything else is the default.
import { DEFAULT_LEVEL, type Level, LEVELS } from './presets.js';

export const parseLevel = (v: unknown): Level => LEVELS.find((l) => l === v) ?? DEFAULT_LEVEL;
