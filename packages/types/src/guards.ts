// Checks for values that arrive as `unknown` (the other side of a bridge, a file, a network answer).

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** `key` is one of `table`'s own keys (a code looked up in a table of words, say) */
export const isKeyOf = <T extends object>(table: T, key: PropertyKey): key is keyof T =>
	Object.hasOwn(table, key);

/** what an error says (a thrown value is not always an Error) */
export function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** a property of a value that may not be an object: `undefined` when it isn't one or lacks it */
export const prop = (value: unknown, key: string): unknown =>
	isRecord(value) ? value[key] : undefined;

/** the `code` of a thrown value ('ENOENT', 'EBUSY'…), '' when it has none */
export const errorCode = (error: unknown): string => asString(prop(error, 'code'));

/** the `name` of a thrown value ('TimeoutError', 'TypeError'…), '' when it has none */
export const errorName = (error: unknown): string => asString(prop(error, 'name'));

export const asString = (value: unknown, fallback = ''): string =>
	typeof value === 'string' ? value : fallback;

export const asNumber = (value: unknown, fallback = 0): number =>
	typeof value === 'number' && Number.isFinite(value) ? value : fallback;

export const asBoolean = (value: unknown, fallback = false): boolean =>
	typeof value === 'boolean' ? value : fallback;

export const asStrings = (value: unknown): string[] =>
	Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
