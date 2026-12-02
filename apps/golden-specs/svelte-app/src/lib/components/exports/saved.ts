// What the saved files keep on this device, as the released app wrote it: `agoldenspecs:autoSave` (a JSON boolean, off
// unless it is exactly true) and `agoldenspecs:savedPrint` (a JSON string, the last saved report's fingerprint).
// Anything else is the default.

export const parseAutoSave = (v: unknown): boolean => v === true;

export const parseSavedPrint = (v: unknown): string => (typeof v === 'string' ? v : '');
