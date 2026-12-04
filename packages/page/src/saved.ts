// Reading back what a page saved on this device (localStorage, IndexedDB). A stored value is `unknown`: an older
// version, another app or broken storage may have written it. These valibot schemas turn it into a valid value and
// never fail: each part that makes no sense becomes its default, each list item that makes no sense is dropped.
// Read a value with `v.parse(schema, stored)`; every schema here has a fallback, so it never throws.
import { isRecord } from '@agoldenhub/types';
import * as v from 'valibot';

/** a schema that reads any stored value into a `T` */
export type Saved<T> = v.GenericSchema<unknown, T>;

/** a plain object (not null, not a list), its fields still unchecked; put first in a `v.pipe` */
export const savedRecord: v.GenericSchema<unknown, Record<string, unknown>> = v.custom<
	Record<string, unknown>
>(isRecord);

/**
 * An object whose every field schema has a fallback: a stored object is read field by field, anything else (nothing,
 * a list, text) reads as `{}`, so every field is its default. Fields not in `entries` are left out.
 */
export function savedObject<const E extends v.ObjectEntries>(
	entries: E
): Saved<v.InferOutput<v.ObjectSchema<E, undefined>>> {
	const object = v.object(entries);
	return v.fallback(v.pipe(savedRecord, object), () => v.parse(object, {}));
}

/**
 * Any stored value turned into a `T` by `read`; `missing` (what `read` gives for nothing) is what a field of a
 * `v.object` gets when the stored object lacks it (a function for an object or list, so each read gets its own).
 */
export const savedFrom = <T>(read: (value: unknown) => T, missing: T | (() => T)): Saved<T> =>
	v.fallback(v.pipe(v.unknown(), v.transform(read)), missing);

/** text; anything else `fallback` */
export const savedText = (fallback = ''): Saved<string> => v.fallback(v.string(), fallback);

/** a finite number; anything else `fallback` */
export const savedNumber = (fallback = 0): Saved<number> =>
	v.fallback(v.pipe(v.number(), v.finite()), fallback);

/** a finite number, or text holding one (what an <input> gave); anything else (blank text too) `fallback` */
export const savedNumberText = (fallback = 0): Saved<number> =>
	savedFrom((value) => {
		const number =
			typeof value === 'number'
				? value
				: typeof value === 'string' && value.trim() !== ''
					? Number(value)
					: Number.NaN;
		return Number.isFinite(number) ? number : fallback;
	}, fallback);

/** a boolean; anything else `fallback` */
export const savedBoolean = (fallback = false): Saved<boolean> => v.fallback(v.boolean(), fallback);

/** `true` only when `true` was saved */
export const savedTrue: Saved<boolean> = savedFrom((value) => value === true, false);

/** one of `options`; anything else `fallback` */
export const savedPick = <const T extends string>(options: readonly T[], fallback: T): Saved<T> =>
	savedFrom((value) => options.find((option) => option === value) ?? fallback, fallback);

/** the items of a stored list that `item` reads, in order; those it rejects are dropped; not a list: [] */
export function savedList<T>(item: v.GenericSchema<unknown, T>): Saved<T[]> {
	return v.fallback(
		v.pipe(
			v.array(v.unknown()),
			v.transform((items) =>
				items.flatMap((raw) => {
					const read = v.safeParse(item, raw);
					return read.success ? [read.output] : [];
				})
			)
		),
		() => []
	);
}

/** `savedList`, then only the first item with each `id` */
export function savedListById<T extends { readonly id: string }>(
	item: v.GenericSchema<unknown, T>
): Saved<T[]> {
	return v.pipe(
		savedList(item),
		v.transform((items) => {
			const seen = new Set<string>();
			return items.filter(({ id }) => !seen.has(id) && Boolean(seen.add(id)));
		})
	);
}

/**
 * A new id for a saved item: the time in base 36, then five random base-36 characters (the shape the aGolden apps
 * have always saved, so two made in the same millisecond differ).
 */
export const newId = (now: number, random: () => number = Math.random): string =>
	now.toString(36) +
	Array.from({ length: 5 }, () => Math.floor(random() * 36).toString(36)).join('');
