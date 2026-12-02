// What the page keeps on this device: one localStorage entry per setting, `agoldenspecs:<name>`, each a JSON value, as
// the released app kept them (so its users keep their level and choices). Read as `unknown`: each feature narrows its
// own value.
import { readJson, writeJson } from '@agoldenhub/page';

export const STORED_PREFIX = 'agoldenspecs:';

/** the saved value of `name` (`undefined` when there is none or it can't be read) */
export const stored = (name: string): unknown => readJson(STORED_PREFIX + name) ?? undefined;

/** saves `value` under `name` */
export function store(name: string, value: unknown): void {
	writeJson(STORED_PREFIX + name, value);
}
